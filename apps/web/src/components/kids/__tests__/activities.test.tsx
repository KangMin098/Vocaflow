// apps/web/src/components/kids/__tests__/activities.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { KidsActivityView } from '../Activities'
import type { KidsActivity, KidsWord } from '../contracts'

const audio = '/kids/media/test/audio.mp3'
const sun: KidsWord = { word: 'sun', ko: '해', kind: 'shape', value: 'sun', audio }
const moon: KidsWord = { word: 'moon', ko: '달', kind: 'shape', value: 'moon', audio }
const base = { id: 'test', instruction: '들어요', instructionAudio: audio }
let root: Root | null = null
const host = document.createElement('div')
document.body.append(host)
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
function render(node: React.ReactNode) { root = createRoot(host); act(() => root?.render(node)) }
afterEach(() => { act(() => root?.unmount()); root = null; host.innerHTML = ''; vi.restoreAllMocks() })
const screen = {
  queryByRole(role: string, options?: { name: string }) { return role === 'textbox' ? host.querySelector<HTMLInputElement>('input') : role === 'application' ? host.querySelector('[role="application"]') : Array.from(host.querySelectorAll<HTMLButtonElement>('button')).find(button => button.getAttribute('aria-label') === options?.name) ?? null },
  getByRole(role: string, options?: { name: string }) { const element = screen.queryByRole(role, options); if (!element) throw new Error(`Missing ${role} ${options?.name}`); return element },
}
const fireEvent = {
  click(element: Element) { act(() => element.dispatchEvent(new MouseEvent('click', { bubbles: true }))) },
  keyDown(element: Element, key: string) { act(() => element.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))) },
  pointer(element: Element, type: string, clientX: number, clientY: number) { act(() => element.dispatchEvent(new PointerEvent(type, { clientX, clientY, pointerId: 1, isPrimary: true, pointerType: 'pen', bubbles: true }))) },
}

describe('Kids activity evidence', () => {
  it('resumes the server-confirmed book page and keeps its original read identity', async () => {
    const complete = vi.fn(), save = vi.fn().mockResolvedValue(undefined)
    const page = { image: '/kids/media/test/sun.svg', imageAlt: '해', audio, words: [sun], hotspots: [{ wordIndex: 0, x: 50, y: 50 }] }
    render(<KidsActivityView activity={{ ...base, kind: 'book', pages: [page, page, page] }} play={vi.fn()} onComplete={complete} onBookBegin={vi.fn().mockResolvedValue({ readId: 'original-read', pageIndex: 2 })} onBookPage={save} />)
    await act(async () => { await Promise.resolve() })
    expect(host.querySelector('.kids-book-picture')?.getAttribute('data-page')).toBe('2')
    await act(async () => { screen.getByRole('button', { name: '다음 활동' }).dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    expect(save).toHaveBeenCalledWith('original-read', 2)
    expect(complete).toHaveBeenCalledOnce()
  })
  it('saves book pages in order, keeps a stable read id and retries before turning', async () => {
    const complete = vi.fn(), begin = vi.fn().mockResolvedValue(undefined)
    const save = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(undefined)
    const page = { image: '/kids/media/test/sun.svg', imageAlt: '해', audio, words: [sun], hotspots: [{ wordIndex: 0, x: 50, y: 50 }] }
    render(<KidsActivityView activity={{ ...base, kind: 'book', pages: [page, page] }} play={vi.fn()} onComplete={complete} onBookBegin={begin} onBookPage={save} />)
    await act(async () => { screen.getByRole('button', { name: '다음 활동' }).dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    expect(host.querySelector('.kids-book-picture')?.getAttribute('data-page')).toBe('0')
    expect(complete).not.toHaveBeenCalled()
    await act(async () => { screen.getByRole('button', { name: '다음 활동' }).dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    expect(save.mock.calls[1]).toEqual(save.mock.calls[0])
    expect(host.querySelector('.kids-book-picture')?.getAttribute('data-page')).toBe('1')
    fireEvent.click(screen.getByRole('button', { name: '앞 장면' }))
    await act(async () => { screen.getByRole('button', { name: '다음 활동' }).dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    expect(save).toHaveBeenCalledTimes(2)
    await act(async () => { screen.getByRole('button', { name: '다음 활동' }).dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    expect(begin).toHaveBeenCalledTimes(1)
    expect(save.mock.calls[2]).toEqual([save.mock.calls[0][0], 1])
    expect(complete).toHaveBeenCalledTimes(1)
  })
  it('preserves the first incorrect answer after retries and provides a visible hint', () => {
    const complete = vi.fn()
    render(<KidsActivityView activity={{ ...base, kind: 'listen', target: sun, choices: [sun, moon] }} play={vi.fn()} onComplete={complete} />)
    fireEvent.click(screen.getByRole('button', { name: '달' }))
    fireEvent.click(screen.getByRole('button', { name: '달' }))
    expect(screen.getByRole('button', { name: '해' }).className).toContain('kids-hint')
    fireEvent.click(screen.getByRole('button', { name: '해' }))
    fireEvent.click(screen.getByRole('button', { name: '다음 활동' }))
    expect(complete).toHaveBeenCalledWith({ activityId: 'test', kind: 'listen', firstCorrect: false, assisted: true })
  })
  it('replays the same target audio, marks only the attempted card and returns focus to the picture prompt', () => {
    const play = vi.fn(), complete = vi.fn()
    const target = { ...sun, audio: '/kids/media/test/sun.wav' }
    render(<KidsActivityView activity={{ ...base, instructionAudio: '/kids/media/test/listen.wav', kind: 'listen', target, choices: [target, moon] }} play={play} onComplete={complete} />)
    const correct = screen.getByRole('button', { name: '해' })
    const wrong = screen.getByRole('button', { name: '달' })
    expect(host.querySelector('.kids-response-dock')).not.toBeNull()
    expect(screen.queryByRole('button', { name: '다음 활동' })).toBeNull()
    fireEvent.click(wrong)
    expect(play).toHaveBeenLastCalledWith(target.audio)
    expect(wrong.getAttribute('data-choice-state')).toBe('retry')
    expect(correct.getAttribute('data-choice-state')).toBe('idle')
    expect(document.activeElement).toBe(screen.getByRole('button', { name: '낱말 다시 듣기' }))
    expect(Array.from(host.querySelectorAll('button')).every(button => button.textContent === '')).toBe(true)
    expect(complete).not.toHaveBeenCalled()
    fireEvent.click(correct)
    expect(correct.getAttribute('data-choice-state')).toBe('solved')
    expect(wrong.getAttribute('data-choice-state')).toBe('idle')
    fireEvent.click(screen.getByRole('button', { name: '다음 활동' }))
    expect(complete).toHaveBeenCalledWith({ activityId: 'test', kind: 'listen', firstCorrect: false, assisted: false })
  })
  it('keeps the first response even when several choices occur before React renders again', () => {
    const complete = vi.fn()
    render(<KidsActivityView activity={{ ...base, kind: 'listen', target: sun, choices: [sun, moon] }} play={vi.fn()} onComplete={complete} />)
    act(() => {
      screen.getByRole('button', { name: '달' }).dispatchEvent(new MouseEvent('click', { bubbles: true }))
      screen.getByRole('button', { name: '해' }).dispatchEvent(new MouseEvent('click', { bubbles: true }))
      screen.getByRole('button', { name: '달' }).dispatchEvent(new MouseEvent('click', { bubbles: true }))
    })
    fireEvent.click(screen.getByRole('button', { name: '다음 활동' }))
    expect(complete).toHaveBeenCalledWith({ activityId: 'test', kind: 'listen', firstCorrect: false, assisted: false })
  })
  it('keeps intended letter tiles while replaying the target word after an initial-sound retry', () => {
    const play = vi.fn(), complete = vi.fn()
    const target = { ...sun, audio: '/kids/media/test/sun.wav' }
    render(<KidsActivityView activity={{ ...base, kind: 'initial', target, choices: [{ letter: 'S', audio }, { letter: 'M', audio }], answer: 'S' }} play={play} onComplete={complete} />)
    fireEvent.click(screen.getByRole('button', { name: '글자 M' }))
    fireEvent.click(screen.getByRole('button', { name: '글자 M' }))
    expect(play).toHaveBeenLastCalledWith(target.audio)
    const answer = screen.getByRole('button', { name: '글자 S' })
    expect(answer.textContent).toBe('S')
    expect(answer.getAttribute('data-choice-state')).toBe('hint')
    expect(screen.getByRole('button', { name: '글자 M' }).getAttribute('data-choice-state')).toBe('retry')
    fireEvent.click(answer)
    fireEvent.click(screen.getByRole('button', { name: '다음 활동' }))
    expect(complete).toHaveBeenCalledWith({ activityId: 'test', kind: 'initial', firstCorrect: false, assisted: true })
  })
  it('supports keyboard tracing without treating input as mastery', () => {
    const complete = vi.fn()
    render(<KidsActivityView activity={{ ...base, kind: 'trace', letter: 'S', letterAudio: audio }} play={vi.fn()} onComplete={complete} />)
    expect(screen.queryByRole('button', { name: '다음 활동' })).toBeNull()
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(host.querySelector('.kids-trace-guide-start')).not.toBeNull()
    expect(host.querySelector('.kids-trace-guide-arrow')).not.toBeNull()
    expect(host.querySelector('.kids-trace-ink')).toBeNull()
    fireEvent.keyDown(screen.getByRole('application'), 'ArrowUp')
    expect(host.querySelector('.kids-trace-ink')?.getAttribute('d')).toBe('M272,70 L272,60')
    expect(screen.getByRole('application').getAttribute('data-drawn')).toBe('true')
    fireEvent.click(screen.getByRole('button', { name: '다음 활동' }))
    expect(complete).toHaveBeenCalledWith({ activityId: 'test', kind: 'trace', firstCorrect: null, assisted: false })
  })
  it('keeps authored guides after clearing input and does not infer stroke order for unprepared letters', () => {
    render(<KidsActivityView activity={{ ...base, kind: 'trace', letter: 'S', letterAudio: audio }} play={vi.fn()} onComplete={vi.fn()} />)
    fireEvent.keyDown(screen.getByRole('application'), 'ArrowLeft')
    fireEvent.click(screen.getByRole('button', { name: '지우고 다시 그리기' }))
    expect(host.querySelector('.kids-trace-ink')).toBeNull()
    expect(host.querySelector('.kids-trace-guide-road')).not.toBeNull()
    expect(screen.getByRole('application').getAttribute('data-drawn')).toBe('false')
    expect(screen.queryByRole('button', { name: '다음 활동' })).toBeNull()
    act(() => root?.render(<KidsActivityView key="other" activity={{ ...base, kind: 'trace', letter: 'A', letterAudio: audio }} play={vi.fn()} onComplete={vi.fn()} />))
    expect(host.querySelector('.kids-trace-guide')).toBeNull()
    expect(host.querySelector('.kids-trace-letter')?.textContent).toBe('A')
  })
  it('draws pen input in the pad, clamps its boundary and stops on cancellation', () => {
    render(<KidsActivityView activity={{ ...base, kind: 'trace', letter: 'S', letterAudio: audio }} play={vi.fn()} onComplete={vi.fn()} />)
    const pad = screen.getByRole('application')
    Object.assign(pad, { setPointerCapture: vi.fn() })
    vi.spyOn(pad, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 400, height: 300 } as DOMRect)
    fireEvent.pointer(pad, 'pointerdown', 272, 70)
    expect(screen.queryByRole('button', { name: '다음 활동' })).toBeNull()
    fireEvent.pointer(pad, 'pointermove', -20, 400)
    expect(host.querySelector('.kids-trace-ink')?.getAttribute('d')).toBe('M272,70 L5,295')
    fireEvent.pointer(pad, 'pointercancel', 5, 295)
    fireEvent.pointer(pad, 'pointermove', 200, 150)
    expect(host.querySelector('.kids-trace-ink')?.getAttribute('d')).toBe('M272,70 L5,295')
    expect(screen.queryByRole('button', { name: '다음 활동' })).not.toBeNull()
  })
  it('allows repeating aloud without microphone permission or pronunciation scores', () => {
    const complete = vi.fn()
    render(<KidsActivityView activity={{ ...base, kind: 'repeat', target: sun }} play={vi.fn()} onComplete={complete} />)
    fireEvent.click(screen.getByRole('button', { name: '녹음 없이 소리 내어 말했어요' }))
    expect(complete).toHaveBeenCalledWith({ activityId: 'test', kind: 'repeat', firstCorrect: null, assisted: false })
  })
  it('reads individual book words and records only exposure', () => {
    const complete = vi.fn(), play = vi.fn()
    const activity: KidsActivity = { ...base, kind: 'book', pages: [{ image: '/kids/media/test/sun.svg', imageAlt: '해', audio, words: [sun], hotspots: [{ wordIndex: 0, x: 50, y: 50 }] }] }
    render(<KidsActivityView activity={activity} play={play} onComplete={complete} />)
    fireEvent.click(screen.getByRole('button', { name: 'sun 듣기' }))
    expect(play).toHaveBeenCalledWith(audio)
    expect(screen.getByRole('button', { name: 'sun 듣기' }).closest('.kids-book-picture')).not.toBeNull()
    expect(screen.getByRole('button', { name: 'sun 듣기' }).getAttribute('data-active')).toBe('true')
    expect(host.querySelector('.kids-book-frame .kids-book-picture img')).not.toBeNull()
    expect(Array.from(host.querySelectorAll('button')).every(button => button.textContent === '')).toBe(true)
    expect(host.querySelector('.kids-book-words')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '다음 활동' }))
    expect(complete).toHaveBeenCalledWith({ activityId: 'test', kind: 'book', firstCorrect: null, assisted: false })
  })
  it('preserves page and hotspot audio bindings and clears the previous page selection', () => {
    const complete = vi.fn(), play = vi.fn()
    const firstPage = { image: '/kids/media/test/sun.svg', imageAlt: '해', audio: '/kids/media/test/day.wav', words: [{ ...sun, audio: '/kids/media/test/sun.wav' }], hotspots: [{ wordIndex: 0, x: 35, y: 40 }] }
    const secondPage = { image: '/kids/media/test/moon.svg', imageAlt: '달', audio: '/kids/media/test/night.wav', words: [{ ...moon, audio: '/kids/media/test/moon.wav' }], hotspots: [{ wordIndex: 0, x: 65, y: 45 }] }
    render(<KidsActivityView activity={{ ...base, kind: 'book', pages: [firstPage, secondPage] }} play={play} onComplete={complete} />)
    fireEvent.click(screen.getByRole('button', { name: 'sun 듣기' }))
    expect(play).toHaveBeenLastCalledWith(firstPage.words[0].audio)
    expect((screen.getByRole('button', { name: 'sun 듣기' }) as HTMLElement).style.left).toBe('35%')
    fireEvent.click(screen.getByRole('button', { name: '다음 활동' }))
    expect(complete).not.toHaveBeenCalled()
    expect(host.querySelector('.kids-book-picture')?.getAttribute('data-page')).toBe('1')
    expect(screen.getByRole('button', { name: 'moon 듣기' }).getAttribute('data-active')).toBe('false')
    fireEvent.click(screen.getByRole('button', { name: 'moon 듣기' }))
    expect(play).toHaveBeenLastCalledWith(secondPage.words[0].audio)
    fireEvent.click(screen.getByRole('button', { name: '이 장면 읽어 주기' }))
    expect(play).toHaveBeenLastCalledWith(secondPage.audio)
    expect(screen.getByRole('button', { name: 'moon 듣기' }).getAttribute('data-active')).toBe('false')
    fireEvent.click(screen.getByRole('button', { name: '앞 장면' }))
    expect(host.querySelector('.kids-book-picture')?.getAttribute('data-page')).toBe('0')
    expect(screen.getByRole('button', { name: 'sun 듣기' }).getAttribute('data-active')).toBe('false')
    expect(complete).not.toHaveBeenCalled()
  })
})
