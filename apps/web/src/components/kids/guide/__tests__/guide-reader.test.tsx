// apps/web/src/components/kids/guide/__tests__/guide-reader.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GuideBookReader } from '../GuideBookReader'
import type { GuideBook } from '../guide-types'

vi.mock('../../useVoiceRecorder', () => ({ useVoiceRecorder: () => ({ status: 'idle', recording: null, start: vi.fn(), stopRecording: vi.fn(), cancel: vi.fn() }) }))
vi.mock('../../activities/SpeakCheck', () => ({ SpeakCheck: () => null }))

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
const book = (audio: string | null): GuideBook => ({
  id: 'b', title: 'How Many?', revision: 2, level: 1, devOnly: true, guide: null, narrationMissing: audio === null, meet: [], names: [],
  pages: [
    { image: '/p1.jpg', imageAlt: 'p1', text: 'One fish. Two fish.', audio: audio && `${audio}-1` },
    { image: '/p2.jpg', imageAlt: 'p2', text: 'How many fish?', audio: audio && `${audio}-2` },
  ],
})
let host: HTMLDivElement, root: Root
beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(() => { act(() => root.unmount()); host.remove() })
const button = (label: string) => host.querySelector<HTMLButtonElement>(`button[aria-label^="${label}"]`)!

describe('GuideBookReader', () => {
  it('keeps picture-only pages visible during text practice and restores the text on return', async () => {
    const story = book('/voice')
    story.pages[1].text = ''
    const play = vi.fn(), stop = vi.fn()
    await act(async () => root.render(<GuideBookReader book={story} island={1} play={play} stop={stop} onFinish={vi.fn()} />))
    const click = async (label: string) => act(async () => button(label).click())
    const art = () => host.querySelector('.guide-reader-picture')
    const text = () => host.querySelector('.guide-reader-text')
    const before = [play.mock.calls.length, stop.mock.calls.length]
    await click('그림 가리기')
    expect(art()).toBeNull()
    expect(text()?.textContent).toContain('fish')
    await click('글 가리기')
    expect(art()).toBeTruthy()
    expect(text()).toBeNull()
    await click('그림 가리기')
    expect([play.mock.calls.length, stop.mock.calls.length]).toEqual(before)
    await click('다음 쪽')
    expect(art()?.getAttribute('alt')).toBe('p2')
    expect(button('그림 가리기')).toBeNull()
    await click('앞 쪽')
    expect(art()).toBeNull()
    expect(text()).toBeTruthy()
    await click('그림 가리기')
    expect(art()).toBeTruthy()
  })
  it('saves focus, type, spacing and night mode separately for each child', async () => {
    const mount = async (childId: string) => act(async () => root.render(<GuideBookReader key={childId} book={book(null)}
      controls={{ childId, setSpeed: vi.fn(), togglePause: vi.fn(), paused: false }} island={5} play={vi.fn()} stop={vi.fn()} onFinish={vi.fn()} />))
    await mount('reader-one')
    for (const label of ['읽기 설정', '글자 크기 140', '낱말 간격', '한 문장에 집중', '어두운 바탕', '읽기 설정']) {
      await act(async () => button(label).click())
    }
    expect(host.querySelectorAll('.guide-reader-sentence')).toHaveLength(1)
    await act(async () => button('다음 문장').click())
    expect(host.querySelector('.guide-reader-text')!.textContent).toContain('Two')
    await mount('reader-two')
    expect(host.querySelectorAll('.guide-reader-sentence')).toHaveLength(2)
    expect(host.querySelector('[data-night]')).toBeNull()
    await mount('reader-one')
    expect(host.querySelector('[data-night][data-spaced][data-focus]')).toBeTruthy()
    await act(async () => button('읽기 설정').click())
    expect(button('글자 크기 140').getAttribute('aria-pressed')).toBe('true')
    localStorage.removeItem('everyen-play-reader:v1:reader-one')
  })
  it('migrates wide spacing, validates independent gaps and resets only spacing', async () => {
    const key = 'everyen-play-reader:v1:gaps'
    const mount = (id: number) => act(async () => root.render(<GuideBookReader key={id} book={book(null)}
      controls={{ childId: 'gaps', setSpeed: vi.fn(), togglePause: vi.fn(), paused: false }} island={5} play={vi.fn()} stop={vi.fn()} onFinish={vi.fn()} />))
    const click = async (label: string) => act(async () => button(label).click())
    const gaps = () => Array.from(host.querySelectorAll<HTMLInputElement>('.reader-space input'), input => input.value)
    localStorage.setItem(key, JSON.stringify({ spaced: true, lines: 82, words: -6, letters: '12', size: 1.2 }))
    await mount(1)
    await click('읽기 설정')
    await click('글자와 낱말')
    expect(gaps()).toEqual(['4', '36', '0'])
    await click('간격 초기화')
    expect(gaps()).toEqual(['0', '0', '0'])
    expect(JSON.parse(localStorage.getItem(key)!)).toMatchObject({ size: 1.2, words: 0, letters: 0, lines: 0 })
    localStorage.setItem(key, JSON.stringify({ words: 48, letters: 2, lines: 60 }))
    await mount(2)
    await click('읽기 설정')
    await click('글자와 낱말')
    expect(gaps()).toEqual(['2', '48', '60'])
    await click('읽기 설정으로')
    await click('낱말 간격')
    expect(JSON.parse(localStorage.getItem(key)!)).toMatchObject({ words: 0, letters: 0, lines: 60 })
    localStorage.removeItem(key)
  })
  it('migrates night mode, remembers font and paper, and rejects unknown saved values', async () => {
    const key = 'everyen-play-reader:v1:paper-test'
    const mount = (n: number) => act(async () => root.render(<GuideBookReader key={n} book={book(null)}
      controls={{ childId: 'paper-test', setSpeed: vi.fn(), togglePause: vi.fn(), paused: false }} island={5} play={vi.fn()} stop={vi.fn()} onFinish={vi.fn()} />))
    localStorage.setItem(key, JSON.stringify({ night: true, font: 'constructor' }))
    await mount(1)
    expect(host.querySelector('[data-paper="night"][data-typeface="rounded"]')).toBeTruthy()
    for (const label of ['읽기 설정', '민트색 바탕', '명조 글꼴', '설정 닫기']) await act(async () => button(label).click())
    await mount(2)
    expect(host.querySelector('[data-paper="mint"][data-typeface="serif"]')).toBeTruthy()
    localStorage.setItem(key, JSON.stringify({ paper: 'toString', font: 'unknown' }))
    await mount(3)
    expect(host.querySelector('[data-paper="white"][data-typeface="rounded"]')).toBeTruthy()
    localStorage.removeItem(key)
  })
  it('without narration: listen and echo are unavailable and device speech is never used', async () => {
    const speak = vi.fn()
    ;(globalThis as { speechSynthesis?: unknown }).speechSynthesis = { speak, cancel: vi.fn() }
    const play = vi.fn()
    await act(async () => root.render(<GuideBookReader book={book(null)} island={1} play={play} stop={vi.fn()} onFinish={vi.fn()} />))
    expect(button('듣기').disabled).toBe(true)
    expect(button('따라 읽기').disabled).toBe(true)
    expect(host.querySelector('[role=radio][aria-checked=true]')?.getAttribute('aria-label')).toContain('같이 읽기')
    await act(async () => button('One').click())
    expect(play).not.toHaveBeenCalled()
    expect(speak).not.toHaveBeenCalled()
    expect(host.querySelector('.guide-reader')?.getAttribute('data-single-voice')).toBe('true')
  })

  it('island 1 starts in listen mode and slow passes rate 0.8', async () => {
    const play = vi.fn()
    await act(async () => root.render(<GuideBookReader book={book('/a')} island={1} play={play} stop={vi.fn()} onFinish={vi.fn()} />))
    expect(host.querySelector('[role=radio][aria-checked=true]')?.getAttribute('aria-label')).toContain('듣기')
    expect(play).toHaveBeenCalledWith('/a-1', expect.objectContaining({ onEnd: expect.any(Function) }))
    await act(async () => button('느리게').click())
    await act(async () => button('이 쪽 다시 듣기').click())
    expect(play).toHaveBeenLastCalledWith('/a-1', expect.objectContaining({ rate: 0.8 }))
  })

  it('alone mode marks a tapped word as help; finish fires after the last page', async () => {
    const onFinish = vi.fn(), onHelp = vi.fn(), onPage = vi.fn()
    await act(async () => root.render(<GuideBookReader book={book('/a')} island={5} play={vi.fn()} stop={vi.fn()} onFinish={onFinish} onHelp={onHelp} onPage={onPage} />))
    expect(host.querySelector('[role=radio][aria-checked=true]')?.getAttribute('aria-label')).toContain('혼자 읽기')
    await act(async () => button('Two').click())
    expect(onHelp).toHaveBeenCalledWith(0, 'Two')
    await act(async () => button('다음 쪽').click())
    expect(onPage).toHaveBeenLastCalledWith(1)
    await act(async () => button('다 읽었어요').click())
    expect(onFinish).toHaveBeenCalledTimes(1)
  })

  it('picture walk hides the text, plays nothing and records the walk mode', async () => {
    const play = vi.fn(), onMode = vi.fn()
    await act(async () => root.render(<GuideBookReader book={book('/a')} island={5} play={play} stop={vi.fn()} onFinish={vi.fn()} onMode={onMode} />))
    play.mockClear()
    await act(async () => button('그림 산책').click())
    expect(host.querySelector('.guide-reader-text')).toBeNull()
    expect(host.querySelector('.guide-reader-walk')?.getAttribute('aria-label')).toContain('그림에서 무엇이 보여')
    await act(async () => button('다음 쪽').click())
    expect(play).not.toHaveBeenCalled()
    expect(onMode).toHaveBeenLastCalledWith('walk')
  })

  it('shared reading: a long island-1 book rests once at each part boundary', async () => {
    const long = (n: number) => Array.from({ length: n }, () => 'word').join(' ') + '.'
    const big: GuideBook = { ...book(null), pages: [0, 1, 2].map(i => ({ image: `/p${i}.jpg`, imageAlt: `p${i}`, text: long(100), audio: null })) }
    await act(async () => root.render(<GuideBookReader book={big} island={1} play={vi.fn()} stop={vi.fn()} onFinish={vi.fn()} />))
    expect(host.querySelector('.guide-reader')?.getAttribute('data-parts')).toBe('3')
    await act(async () => button('다음 쪽').click())
    expect(host.textContent).toContain('3부분 중 1부분을 읽었어')
    await act(async () => [...host.querySelectorAll('button')].find(b => b.getAttribute('aria-label') === '이어 읽기')!.click())
    expect(host.querySelector('.guide-reader-rest')).toBeNull()
  })
})
