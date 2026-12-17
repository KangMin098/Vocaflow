// apps/web/src/components/kids/guide/__tests__/guide-reader-two-voice.test.tsx
// @vitest-environment happy-dom
// S1 두 벌 연결(계약 판 2 §10): 처음 듣기 = story(없으면 clear) 문장 차례 · 눌러 다시 듣기·따라 읽기 = clear 만 · 한 벌 표시 없음.
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GuideBookReader } from '../GuideBookReader'
import type { GuideBook } from '../guide-types'

vi.mock('../../useVoiceRecorder', () => ({ useVoiceRecorder: () => ({ status: 'idle', recording: null, start: vi.fn(), stopRecording: vi.fn(), cancel: vi.fn() }) }))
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
beforeEach(() => { vi.useFakeTimers(); host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(() => { act(() => root.unmount()); host.remove(); vi.useRealTimers() })
const btn = (label: string) => host.querySelector<HTMLButtonElement>(`button[aria-label^="${label}"]`)!

describe('두 벌 낭독', () => {
  it('first listen plays story per sentence (clear when story is missing), lights the sentence, no single-voice mark', async () => {
    const play = vi.fn()
    await act(async () => root.render(<GuideBookReader book={book()} island={1} play={play} stop={vi.fn()} onFinish={vi.fn()} />))
    expect(host.querySelector('.guide-reader')?.getAttribute('data-single-voice')).toBeNull()
    expect(play).toHaveBeenLastCalledWith('https://x/s1', undefined)
    expect(host.querySelectorAll('.guide-reader-sentence')[0].hasAttribute('data-lit')).toBe(true)
    await act(async () => { vi.advanceTimersByTime(3600) })
    expect(play).toHaveBeenLastCalledWith('https://x/c2', undefined)
    expect(host.querySelectorAll('.guide-reader-sentence')[1].hasAttribute('data-lit')).toBe(true)
  })
  it('tapping a word replays that sentence in the clear voice only', async () => {
    const play = vi.fn()
    await act(async () => root.render(<GuideBookReader book={book()} island={3} play={play} stop={vi.fn()} onFinish={vi.fn()} />))
    play.mockClear()
    await act(async () => btn('bird').click())
    expect(play).toHaveBeenCalledWith('https://x/c1', undefined)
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

