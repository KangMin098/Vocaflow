// apps/web/src/components/kids/guide/__tests__/guide-reader-two-voice.test.tsx
// @vitest-environment happy-dom
// S1 두 벌 연결(계약 판 2 §10): 처음 듣기 = story(없으면 clear) 문장 차례 · 눌러 다시 듣기·따라 읽기 = clear 만 · 한 벌 표시 없음.
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GuideBookReader } from '../GuideBookReader'
import { useVoiceRecorder } from '../../useVoiceRecorder'
import type { GuideBook } from '../guide-types'

vi.mock('../../useVoiceRecorder', () => ({ useVoiceRecorder: vi.fn() }))
vi.mock('../../activities/SpeakCheck', () => ({ SpeakCheck: () => null }))
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const c = (url: string, seconds = 2) => ({ url, sha256: 'a'.repeat(64), seconds })
const book = (over: Partial<GuideBook> = {}, voice = [
  { text: 'How do you sleep, bird?', story: c('https://x/s1'), clear: c('https://x/c1') },
  { text: 'I fly in my sleep.', story: null, clear: c('https://x/c2') },
]): GuideBook => ({
  id: 'b', title: 'Sleep', revision: 1, level: 1, devOnly: true, guide: null, narrationMissing: false, meet: [], names: [], twoVoice: true, clearMissing: false,
  pages: [{ image: '/p1.jpg', imageAlt: 'p1', text: 'How do you sleep, bird? I fly in my sleep.', audio: null, voice }],
  ...over,
})
let host: HTMLDivElement, root: Root
beforeEach(() => {
  vi.mocked(useVoiceRecorder).mockReturnValue({ status: 'idle', unavailableReason: null, recording: null, start: vi.fn(), stopRecording: vi.fn(), cancel: vi.fn() })
  vi.useFakeTimers(); host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(() => { act(() => root.unmount()); host.remove(); vi.useRealTimers() })
const btn = (label: string) => host.querySelector<HTMLButtonElement>(`button[aria-label^="${label}"]`)!

describe('두 벌 낭독', () => {
  it('resumes the interrupted story across pages and removes the position only after the last clip ends', async () => {
    const b = book(), play = vi.fn(), finish = vi.fn()
    b.pages.push({ ...b.pages[0], image: '/p2.jpg' })
    const key = JSON.stringify(['everyen-play-listen:v1', 'resume', 'b', 1])
    const render = (id: number, reread: boolean, revision = 1) => act(async () => root.render(
      <GuideBookReader key={id} book={{ ...b, revision }} island={1} reread={reread}
        controls={{ childId: 'resume', paused: false, setSpeed: vi.fn(), togglePause: vi.fn() }}
        play={play} stop={vi.fn()} onFinish={finish} />))
    const click = (label: string) => act(async () => btn(label).click())
    const end = (ok = true) => act(async () => { play.mock.calls.at(-1)![1].onEnd(ok) })
    await render(1, false)
    await click('여기서 끝까지')
    await end()
    await end()
    await end()
    await end(false)
    expect(JSON.parse(localStorage.getItem(key)!)).toEqual({ page: 1, sentence: 1 })
    expect(btn('듣던 곳부터')).toBeNull()
    await render(2, true, 2)
    expect(btn('듣던 곳부터')).toBeNull()
    play.mockClear()
    await render(3, true)
    expect(play).not.toHaveBeenCalled()
    await click('듣던 곳부터 끝까지 듣기, 2쪽 2번째')
    expect(play.mock.calls.map(c => c[0])).toEqual(['https://x/c2'])
    expect(localStorage.getItem(key)).toBeTruthy()
    await end()
    expect(localStorage.getItem(key)).toBeNull()
    expect(btn('듣던 곳부터')).toBeNull()
    expect(finish).not.toHaveBeenCalled()
    localStorage.setItem(key, '{"page":1,"sentence":9}')
    await render(4, true)
    expect(btn('듣던 곳부터')).toBeNull()
    localStorage.removeItem(key)
  })
  it('opens the saved scene at its exact clear clip without recording or finishing', async () => {
    const b = book(), play = vi.fn(), finish = vi.fn(), onPage = vi.fn()
    b.pages.push({ ...b.pages[0], image: '/second.jpg', voice: b.pages[0].voice!.map(v => ({ ...v, clear: c('https://x/other') })) })
    const controls = { childId: 'scene', paused: false, setSpeed: vi.fn(), togglePause: vi.fn() }
    localStorage.setItem(JSON.stringify(['everyen-play-lines:v1', 'scene', 'b', 1]), '["1-1"]')
    const render = (reread: boolean) => act(async () => root.render(<GuideBookReader key={String(reread)} book={b}
      island={1} reread={reread} controls={controls} play={play} stop={vi.fn()} onFinish={finish} onPage={onPage} />))
    const click = (label: string) => act(async () => btn(label).click())
    await render(false)
    await click('문장 표시와')
    expect(btn('표시한 문장만').disabled).toBe(true)
    await render(true)
    await click('문장 표시와')
    await click('표시한 문장만')
    play.mockClear()
    await click('2쪽 2번째 문장 그림과')
    expect(onPage).toHaveBeenLastCalledWith(1)
    expect(host.querySelector('.guide-reader-picture')?.getAttribute('src')).toBe('/second.jpg')
    expect(host.querySelector('[data-selected]')?.textContent?.trim()).toBe('I fly in my sleep.')
    expect(play).toHaveBeenCalledTimes(1)
    expect(play.mock.calls[0][0]).toBe('https://x/other')
    await act(async () => { play.mock.calls[0][1].onEnd(true) })
    expect(host.querySelector('.reader-speak-turn')).toBeTruthy()
    expect(vi.mocked(useVoiceRecorder).mock.results.at(-1)?.value.start).not.toHaveBeenCalled()
    expect(finish).not.toHaveBeenCalled()
  })
  it('keeps only sentence indices per child and edition, and stops saved audio on failure or close', async () => {
    const play = vi.fn(), finish = vi.fn()
    const render = (childId: string, revision: number) => act(async () => {
      root.render(<GuideBookReader key={childId + revision} book={book({ revision })} island={1}
        controls={{ childId, paused: false, setSpeed: vi.fn(), togglePause: vi.fn() }}
        play={play} stop={vi.fn()} onFinish={finish} />)
    })
    const click = (label: string) => act(async () => btn(label).click())
    await render('marks', 1)
    await click('문장 표시와')
    await click('1쪽 2번째 문장 표시')
    await click('1쪽 1번째 문장 표시')
    expect(JSON.parse(localStorage.getItem(JSON.stringify(['everyen-play-lines:v1', 'marks', 'b', 1]))!)).toEqual(['0-1', '0-0'])
    for (const child of ['other', 'marks']) {
      await render(child, child === 'other' ? 1 : 2)
      await click('문장 표시와')
      expect(btn('표시한 문장만').disabled).toBe(true)
    }
    await render('marks', 1)
    await click('문장 표시와')
    await click('표시한 문장만')
    play.mockClear()
    await click('표시한 문장 이어')
    expect(play.mock.calls[0][0]).toBe('https://x/c1')
    await act(async () => { play.mock.calls[0][1].onEnd(false) })
    expect(host.querySelector('.reader-highlights [role=alert]')).toBeTruthy()
    await click('표시한 문장 이어')
    await click('문장 목록 닫기')
    await act(async () => { play.mock.calls[1][1].onEnd(true) })
    expect(play).toHaveBeenCalledTimes(2)
    expect(finish).not.toHaveBeenCalled()
  })
  it('repeats only the chosen clear clips in reading order and cancels on a new selection', async () => {
    const play = vi.fn(), finish = vi.fn(), b = book()
    b.pages[0].text += ' Good night.'
    b.pages[0].voice!.push({ text: 'Good night.', story: null, clear: c('https://x/c3') })
    await act(async () => root.render(<GuideBookReader book={b} island={1} play={play} stop={vi.fn()} onFinish={finish} />))
    await act(async () => btn('구간 되풀이').click())
    const pick = (i: number) => act(async () => host.querySelectorAll<HTMLButtonElement>('.reader-range button')[i].click())
    await pick(2)
    await pick(1)
    expect(host.querySelectorAll('.reader-range [aria-pressed=true]')).toHaveLength(2)
    play.mockClear()
    await act(async () => btn('선택 구간 3회').click())
    for (let i = 0; i < 6; i++) await act(async () => { play.mock.calls.at(-1)![1].onEnd(true) })
    expect(play.mock.calls.map(call => call[0])).toEqual(Array(3).fill(['https://x/c2', 'https://x/c3']).flat())
    expect(finish).not.toHaveBeenCalled()
    await pick(0)
    await act(async () => btn('선택 구간 2회').click())
    expect(play.mock.calls.at(-1)?.[0]).toBe('https://x/c1')
    const late = play.mock.calls.at(-1)![1].onEnd
    await pick(2)
    await act(async () => { late(true) })
    expect(play).toHaveBeenCalledTimes(7)
    await act(async () => btn('따라 읽기').click())
    expect(host.querySelector('.reader-range')).toBeNull()
  })
  it('does not bridge missing clear audio with story or skip a missing middle sentence', async () => {
    const b = book({ clearMissing: true }), play = vi.fn()
    b.pages[0].text += ' Good night.'
    b.pages[0].voice![1] = { text: 'I fly in my sleep.', story: c('https://x/story'), clear: null }
    b.pages[0].voice!.push({ text: 'Good night.', story: null, clear: c('https://x/c3') })
    await act(async () => root.render(<GuideBookReader book={b} island={3} play={play} stop={vi.fn()} onFinish={vi.fn()} />))
    await act(async () => btn('문장 표시와').click())
    expect(btn('1쪽 2번째 문장 듣기')).toBeNull()
    await act(async () => btn('문장 목록 닫기').click())
    await act(async () => btn('구간 되풀이').click())
    const choices = host.querySelectorAll<HTMLButtonElement>('.reader-range button')
    expect(choices[1].disabled).toBe(true)
    await act(async () => choices[0].click())
    await act(async () => choices[2].click())
    expect(btn('선택 구간 1회').disabled).toBe(true)
    expect(btn('선택 구간 3회').disabled).toBe(true)
    expect(btn('선택 구간 듣고')).toBeNull()
  })
  it('stops comparison on interruption and never slows the child recording', async () => {
    const play = vi.fn()
    const cancel = vi.fn()
    const controls = { childId: 'compare-test', paused: false, setSpeed: vi.fn(), togglePause: vi.fn() }
    const b = book()
    const render = () => root.render(<GuideBookReader book={b} island={1} controls={controls} play={play} stop={vi.fn()} onFinish={vi.fn()} />)
    await act(async () => render())
    await act(async () => btn('따라 읽기').click())
    vi.mocked(useVoiceRecorder).mockReturnValue({ status: 'ready', unavailableReason: null, recording: 'blob:take', start: vi.fn(), stopRecording: vi.fn(), cancel })
    await act(async () => render())
    expect(btn('이 쪽 문장마다').disabled).toBe(true)
    await act(async () => btn('느리게').click())
    await act(async () => btn('책 소리 다음').click())
    const [model, first] = play.mock.calls.at(-1)!
    expect(model).toBe('https://x/c1')
    expect(first.rate).toBeLessThan(1)
    await act(async () => btn('재생 멈추기').click())
    await act(async () => first.onEnd(true))
    expect(play.mock.calls.at(-1)?.[0]).toBe(model)
    await act(async () => btn('책 소리 다음').click())
    await act(async () => play.mock.calls.at(-1)![1].onEnd(false))
    expect(play.mock.calls.at(-1)?.[0]).toBe(model)
    await act(async () => btn('책 소리 다음').click())
    await act(async () => play.mock.calls.at(-1)![1].onEnd(true))
    expect(play.mock.calls.at(-1)?.[0]).toBe('blob:take')
    expect(host.querySelector('.reader-rate')).toBeNull()
    expect(play.mock.calls.at(-1)?.[1].rate).toBe(1)
    await act(async () => btn('느리게').click())
    expect(controls.setSpeed).not.toHaveBeenCalled()
    await act(async () => btn('내 녹음 지우기').click())
    expect(cancel).toHaveBeenCalledOnce()
    localStorage.removeItem('everyen-play-reader:v1:compare-test')
  })
  it('never joins a partial page when a sentence has neither voice', async () => {
    const play = vi.fn()
    const b = book()
    b.pages[0].voice![1] = { text: 'I fly in my sleep.', story: null, clear: null }
    await act(async () => root.render(<GuideBookReader book={b} island={1} play={play} stop={vi.fn()} onFinish={vi.fn()} />))
    await act(async () => btn('이 쪽 다시 듣기').click())
    expect(play).not.toHaveBeenCalled()
    expect(host.querySelector('[role="status"]')?.textContent).toContain('재생하지 못했어요')
  })
  it.each([[0.55, 0.55], [1.45, 1.45], [0.54, 1], [1.55, 1], [0, 1]])('restores the saved speed %s only on supported steps', async (speed, expected) => {
    const play = vi.fn()
    const controls = { childId: 'fine-speed', paused: false, setSpeed: vi.fn(), togglePause: vi.fn() }
    const key = 'everyen-play-reader:v1:fine-speed'
    localStorage.setItem(key, JSON.stringify({ speed }))
    await act(async () => root.render(<GuideBookReader controls={controls} book={book()} island={1} play={play} stop={vi.fn()} onFinish={vi.fn()} />))
    expect(play.mock.calls[0][1].rate).toBe(expected)
    await act(async () => btn('읽기 설정').click())
    expect(host.querySelector<HTMLInputElement>('input[type=range]')?.valueAsNumber).toBe(expected)
    localStorage.removeItem(key)
  })
  it('follows narration, applies speed during playback and holds the last sentence', async () => {
    const play = vi.fn()
    const controls = { childId: 'speed-test', paused: false, setSpeed: vi.fn(), togglePause: vi.fn() }
    await act(async () => root.render(<GuideBookReader book={book()} controls={controls} island={1} play={play} stop={vi.fn()} onFinish={vi.fn()} />))
    await act(async () => btn('읽기 설정').click())
    await act(async () => btn('한 문장에 집중').click())
    await act(async () => btn('낭독 속도 1.2').click())
    expect(controls.setSpeed).toHaveBeenCalledWith(1.2)
    expect(host.querySelector('.guide-reader-text')!.textContent).not.toContain('fly')
    await act(async () => { play.mock.calls[0][1].onEnd(true) })
    expect(play.mock.calls[1][1].rate).toBe(1.2)
    await act(async () => btn('읽기 설정').click())
    await act(async () => btn('낭독 속도 1.2배, 기본').click())
    expect(play.mock.calls[1][1].rate).toBe(1)
    expect(host.querySelector('.guide-reader-text')!.textContent).toContain('fly')
    await act(async () => { play.mock.calls[1][1].onEnd(true) })
    expect(host.querySelector('.guide-reader-text')!.textContent).toContain('fly')
    await act(async () => btn('이전 문장').click())
    expect(host.querySelector('.guide-reader-text')!.textContent).toContain('bird')
    localStorage.removeItem('everyen-play-reader:v1:speed-test')
  })
  it('keeps the last narrated line when switching to echo, then resets on the next page', async () => {
    const play = vi.fn(), b = book()
    b.pages.push({ ...b.pages[0] })
    await act(async () => root.render(<GuideBookReader book={b} island={1} play={play} stop={vi.fn()} onFinish={vi.fn()} />))
    await act(async () => play.mock.calls[0][1].onEnd(true))
    await act(async () => btn('따라 읽기').click())
    expect(btn('문장 2').getAttribute('aria-pressed')).toBe('true')
    await act(async () => btn('한 문장').click())
    expect(play.mock.calls.at(-1)?.[0]).toBe('https://x/c2')
    await act(async () => btn('다음 쪽').click())
    expect(btn('문장 1').getAttribute('aria-pressed')).toBe('true')
  })
  it('echoes each clear clip only after the previous speech turn, without recording or submitting', async () => {
    const play = vi.fn(), finish = vi.fn()
    await act(async () => root.render(<GuideBookReader book={book()} island={1} play={play} stop={vi.fn()} onFinish={finish} />))
    await act(async () => btn('따라 읽기').click())
    play.mockClear()
    await act(async () => btn('이 쪽 문장마다').click())
    for (let i = 0; i < 2; i++) {
      expect(play.mock.calls[i][0]).toBe(`https://x/c${i + 1}`)
      await act(async () => { vi.advanceTimersByTime(60000) })
      expect(btn('한 문장').dataset.echo).toBe('listen')
      await act(async () => play.mock.calls[i][1].onEnd(true))
      await act(async () => { vi.advanceTimersByTime(2599) })
      expect(btn('한 문장').dataset.echo).toBe('speak')
      expect(play).toHaveBeenCalledTimes(i + 1)
      await act(async () => { vi.advanceTimersByTime(1) })
    }
    expect(btn('한 문장').dataset.echo).toBe('done')
    expect(btn('이 쪽 문장마다').getAttribute('aria-pressed')).toBe('false')
    expect(vi.mocked(useVoiceRecorder).mock.results[0].value.start).not.toHaveBeenCalled()
    expect(finish).not.toHaveBeenCalled()
    expect(play).toHaveBeenCalledTimes(2)
  })
  it('cancels the rest of page echo on stop, failure or manual selection', async () => {
    const play = vi.fn()
    await act(async () => root.render(<GuideBookReader book={book()} island={1} play={play} stop={vi.fn()} onFinish={vi.fn()} />))
    await act(async () => btn('따라 읽기').click())
    for (const action of ['재생 멈추기', '문장 2', 'failure']) {
      play.mockClear()
      await act(async () => btn('이 쪽 문장마다').click())
      await act(async () => play.mock.calls[0][1].onEnd(action !== 'failure'))
      if (action !== 'failure') await act(async () => btn(action).click())
      await act(async () => { vi.runAllTimers() })
      expect(play).toHaveBeenCalledTimes(1)
      expect(btn('한 문장').dataset.echo).toBe('idle')
    }
  })
  it('waits for the selected clear sentence to end before inviting speech', async () => {
    const play = vi.fn()
    await act(async () => root.render(<GuideBookReader book={book()} island={1} play={play} stop={vi.fn()} onFinish={vi.fn()} />))
    await act(async () => btn('따라 읽기').click())
    await act(async () => btn('문장 2').click())
    await act(async () => btn('한 문장').click())
    expect(play.mock.calls.at(-1)?.[0]).toBe('https://x/c2')
    await act(async () => { vi.advanceTimersByTime(30000) })
    expect(btn('한 문장').dataset.echo).toBe('listen')
    await act(async () => { play.mock.calls.at(-1)![1].onEnd(true) })
    expect(btn('한 문장').dataset.echo).toBe('speak')
    await act(async () => btn('문장 1').click())
    await act(async () => { vi.runAllTimers() })
    expect(btn('한 문장').dataset.echo).toBe('idle')
  })

  it('echoes a multi-sentence paragraph with speaking turns and stops before the next paragraph', async () => {
    const b = book(), play = vi.fn(), finish = vi.fn()
    b.pages[0].text += '\n\nGood night.'
    b.pages[0].voice!.push({ text: 'Good night.', story: null, clear: c('https://x/c3') })
    await act(async () => root.render(<GuideBookReader book={b} island={1} play={play} stop={vi.fn()} onFinish={finish} />))
    const click = (label: string) => act(async () => btn(label).click())
    await click('따라 읽기')
    play.mockClear()
    await click('1번째 문단 듣고')
    for (let i = 0; i < 2; ++i) {
      expect(play).toHaveBeenCalledTimes(i + 1)
      expect(play.mock.calls[i][0]).toBe('https://x/c' + (i + 1))
      await act(async () => { play.mock.calls[i][1].onEnd(true) })
      expect(btn('한 문장').dataset.echo).toBe('speak')
      expect(host.querySelector('.reader-paragraph[data-active]')?.textContent).toContain('I fly')
      await act(async () => { vi.advanceTimersByTime(5000) })
    }
    expect(btn('한 문장').dataset.echo).toBe('done')
    expect(play).toHaveBeenCalledTimes(2)
    expect(finish).not.toHaveBeenCalled()
    await click('1번째 문단 듣고')
    await act(async () => { play.mock.calls[2][1].onEnd(true) })
    await click('재생 멈추기')
    await act(async () => { vi.advanceTimersByTime(10000) })
    expect(play).toHaveBeenCalledTimes(3)
  })

  it('stops at a paragraph boundary and ignores a superseded callback', async () => {
    const play = vi.fn(), b = book()
    b.pages[0].text = 'How do you sleep, bird?\n\nI fly in my sleep.'
    await act(async () => root.render(<GuideBookReader book={b} island={1} play={play} stop={vi.fn()} onFinish={vi.fn()} />))
    await act(async () => btn('1번째 문단').click())
    await act(async () => { play.mock.calls[0][1].onEnd(true); play.mock.calls[1][1].onEnd(true) })
    expect(play.mock.calls.map(call => call[0])).toEqual(['https://x/s1', 'https://x/s1'])
    await act(async () => btn('fly').click())
    await act(async () => btn('2번째 문단').click())
    expect(play.mock.calls.at(-1)?.[0]).toBe('https://x/c2')
  })

  it('keeps paragraph boundaries visible without audio and never skips gaps inside one block', async () => {
    const play = vi.fn(), b = book()
    b.pages[0].text += '\n\nGood night.'
    b.pages[0].voice![1].clear = null
    b.pages[0].voice!.push({ text: 'Good night.', story: null, clear: c('https://x/c3') })
    await act(async () => root.render(<GuideBookReader book={b} island={3} play={play} stop={vi.fn()} onFinish={vi.fn()} />))
    expect(btn('1번째 문단').disabled).toBe(true)
    await act(async () => btn('2번째 문단').click())
    expect(play.mock.calls.at(-1)?.[0]).toBe('https://x/c3')
    expect(host.querySelector('.reader-paragraph[data-active]')?.textContent).toContain('Good night.')
    const silent = { ...b, twoVoice: false, pages: [{ ...b.pages[0], voice: undefined }] }
    await act(async () => root.render(<GuideBookReader key="silent" book={silent} island={5} play={play} stop={vi.fn()} onFinish={vi.fn()} />))
    expect(host.querySelectorAll('.reader-paragraph')).toHaveLength(2)
    expect(btn('1번째 문단')).toBeNull()
  })

  it('continues across pages but never submits completion or advances on a failed clip', async () => {
    const play = vi.fn(), finish = vi.fn(), b = book()
    b.pages = [...b.pages, { image: '/two.jpg', imageAlt: 'two', text: 'Done.', audio: '/last' }]
    await act(async () => root.render(<GuideBookReader book={b} island={1} play={play} stop={vi.fn()} onFinish={finish} />))
    await act(async () => btn('여기서').click())
    await act(async () => { play.mock.calls.at(-1)![1].onEnd(false) })
    expect(btn('다음 쪽')).toBeTruthy()
    await act(async () => btn('여기서').click())
    for (let i = 0; i < 2; i++) await act(async () => { play.mock.calls.at(-1)![1].onEnd(true) })
    expect(play.mock.calls.at(-1)?.[0]).toBe('/last')
    await act(async () => { play.mock.calls.at(-1)![1].onEnd(true) })
    expect(btn('다 읽었어요')).toBeTruthy()
    expect(finish).not.toHaveBeenCalled()
  })
  it('first listen plays story per sentence (clear when story is missing), lights the sentence, no single-voice mark', async () => {
    const play = vi.fn()
    await act(async () => root.render(<GuideBookReader book={book()} island={1} play={play} stop={vi.fn()} onFinish={vi.fn()} />))
    expect(host.querySelector('.guide-reader')?.getAttribute('data-single-voice')).toBeNull()
    expect(play).toHaveBeenLastCalledWith('https://x/s1', expect.any(Object))
    expect(host.querySelectorAll('.guide-reader-sentence')[0].hasAttribute('data-lit')).toBe(true)
    await act(async () => { vi.advanceTimersByTime(36000) })
    expect(play).toHaveBeenCalledTimes(1)
    await act(async () => { play.mock.calls[0][1].onEnd(true) })
    expect(play).toHaveBeenLastCalledWith('https://x/c2', expect.any(Object))
    expect(host.querySelectorAll('.guide-reader-sentence')[1].hasAttribute('data-lit')).toBe(true)
  })
  it('tapping a word replays that sentence in the clear voice only', async () => {
    const play = vi.fn()
    await act(async () => root.render(<GuideBookReader book={book()} island={3} play={play} stop={vi.fn()} onFinish={vi.fn()} />))
    play.mockClear()
    await act(async () => btn('bird').click())
    expect(play).toHaveBeenCalledWith('https://x/c1', expect.objectContaining({ rate: 1 }))
    expect(play).not.toHaveBeenCalledWith('https://x/s1', expect.anything())
  })
  it('a sentence without clear makes no sound on tap (story is never a stand-in)', async () => {
    const play = vi.fn()
    const b = book({ clearMissing: true }, [{ text: 'How do you sleep, bird?', story: c('https://x/s1'), clear: null as never }, { text: 'I fly in my sleep.', story: c('https://x/s2'), clear: c('https://x/c2') }])
    await act(async () => root.render(<GuideBookReader book={b} island={3} play={play} stop={vi.fn()} onFinish={vi.fn()} />))
    play.mockClear()
    await act(async () => btn('bird').click())
    expect(play).not.toHaveBeenCalled()
  })
  it('clear missing: island 1~2 cannot open listen, echo is closed on every island', async () => {
    const b = book({ clearMissing: true })
    await act(async () => root.render(<GuideBookReader book={b} island={1} play={vi.fn()} stop={vi.fn()} onFinish={vi.fn()} />))
    expect(host.querySelector<HTMLButtonElement>('[role=radio][aria-label^="듣기"]')!.disabled).toBe(true)
    expect(host.querySelector<HTMLButtonElement>('[role=radio][aria-label^="따라 읽기"]')!.disabled).toBe(true)
  })
  it('clear missing: island 1~2 closes together too and starts in a mode that still works', async () => {
    await act(async () => root.render(<GuideBookReader book={book({ clearMissing: true })} island={1} play={vi.fn()} stop={vi.fn()} onFinish={vi.fn()} />))
    expect(host.querySelector<HTMLButtonElement>('[role=radio][aria-label^="같이 읽기"]')!.disabled).toBe(true)
    expect(host.querySelector('[role=radio][aria-checked="true"]')!.hasAttribute('disabled')).toBe(false)
  })
  it('tapping a word lights that sentence while its clear plays', async () => {
    const play = vi.fn()
    await act(async () => root.render(<GuideBookReader book={book()} island={3} play={play} stop={vi.fn()} onFinish={vi.fn()} playingAudio={null} />))
    await act(async () => btn('fly').click())
    await act(async () => root.render(<GuideBookReader book={book()} island={3} play={play} stop={vi.fn()} onFinish={vi.fn()} playingAudio="https://x/c2" />))
    expect(host.querySelectorAll('.guide-reader-sentence')[1].hasAttribute('data-lit')).toBe(true)
    expect(host.querySelectorAll('.guide-reader-sentence')[0].hasAttribute('data-lit')).toBe(false)
  })
})

