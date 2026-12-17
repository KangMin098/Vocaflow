// apps/web/src/components/kids/guide/__tests__/guide-reader-words.test.tsx
// @vitest-environment happy-dom
// 「낱말마다 짚어 읽기」: 낱말 클립이 색인에 없으면 버튼이 없고, 있으면 보이며 차례로 틀고, 소리 오류에도 멈추지 않는다.
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { GuideBook } from '../guide-types'

const index = vi.hoisted(() => ({ words: {} as Record<string, string> }))
vi.mock('@/lib/play-content/voice', async importOriginal => ({ ...(await importOriginal<object>()), wordClipSrc: (id?: string) => (id && index.words[id]) || null }))
vi.mock('../../useVoiceRecorder', () => ({ useVoiceRecorder: () => ({ status: 'idle', recording: null, start: vi.fn(), stopRecording: vi.fn(), cancel: vi.fn() }) }))
vi.mock('../../activities/SpeakCheck', () => ({ SpeakCheck: () => null }))

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
const book: GuideBook = { id: 'b', title: 'Fish', revision: 1, level: 1, devOnly: true, guide: null, narrationMissing: false, meet: [], names: [],
  pages: [{ image: '/p1.jpg', imageAlt: 'p1', text: 'One fish.', audio: '/a-1' }] }
let host: HTMLDivElement, root: Root
beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host); index.words = {} })
afterEach(() => { act(() => root.unmount()); host.remove(); vi.useRealTimers() })
const walk = () => host.querySelector<HTMLButtonElement>('button[aria-label="낱말마다 짚어 읽기"]')

describe('낱말마다 짚어 읽기', () => {
  it('no word clips in the index → no button', async () => {
    const { GuideBookReader } = await import('../GuideBookReader')
    await act(async () => root.render(<GuideBookReader book={book} island={3} play={vi.fn()} stop={vi.fn()} onFinish={vi.fn()} />))
    expect(walk()).toBeNull()
  })
  it('with clips → button appears, plays words in order and moves on even when audio state never changes', async () => {
    vi.useFakeTimers()
    index.words = { 'word/one': '/w/one.wav', 'word/fish': '/w/fish.wav' }
    const { GuideBookReader } = await import('../GuideBookReader')
    const play = vi.fn()
    await act(async () => root.render(<GuideBookReader book={book} island={3} play={play} stop={vi.fn()} onFinish={vi.fn()} />))
    expect(walk()).not.toBeNull()
    play.mockClear()
    await act(async () => walk()!.click())
    expect(play).toHaveBeenLastCalledWith('/w/one.wav', expect.any(Object))
    await act(async () => { play.mock.calls[0][1].onEnd(false) })
    expect(play).toHaveBeenLastCalledWith('/w/fish.wav', expect.any(Object))
    await act(async () => { play.mock.calls[1][1].onEnd(true) })
    expect(walk()!.getAttribute('aria-pressed')).toBe('false')
  })
})

describe('섬 1~3 읽기 화면 한국어 글', () => {
  it('island 1: no visible Hangul in the reader (labels stay in aria)', async () => {
    const { GuideBookReader } = await import('../GuideBookReader')
    await act(async () => root.render(<GuideBookReader book={book} island={1} play={vi.fn()} stop={vi.fn()} onFinish={vi.fn()} />))
    const visible = [...host.querySelectorAll('*')].filter(el => !el.closest('.kids-sr,[aria-hidden="true"]') && el.childNodes.length).flatMap(el => [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent ?? '')).join('')
    expect(visible).not.toMatch(/[가-힣]/)
  })
})

describe('섬 1~3 우편 카드', () => {
  it('pipKo 가 비면(섬 1~3) 버튼·완료 표시에 글자 없이 aria 만', async () => {
    const { PlayGuideMailCard } = await import('../PlayGuideMailCard')
    const done = vi.fn()
    await act(async () => root.render(<PlayGuideMailCard title="Fish" en="Count the fish at home." pipKo="" done={false} onDidIt={done} />))
    const visible = [...host.querySelectorAll('*')].flatMap(el => [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent ?? '')).join('')
    expect(visible).not.toMatch(/[가-힣]/)
    await act(async () => host.querySelector<HTMLButtonElement>('button[aria-label="해 봤어요"]')!.click())
    expect(done).toHaveBeenCalledOnce()
    expect(host.querySelector('[aria-label="한 일"]')).not.toBeNull()
  })
})
