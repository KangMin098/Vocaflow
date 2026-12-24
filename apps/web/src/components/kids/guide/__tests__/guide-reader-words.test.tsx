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
const analytics = vi.hoisted(() => ({ track: vi.fn() }))
vi.mock('@/lib/analytics/client', () => analytics)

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

describe('들으며 읽기 — 누를 낱말(계약 판 14 §35 · 20차)', () => {
  const c = (url: string) => ({ url, sha256: 'a'.repeat(64), seconds: 1 })
  const listenBook: GuideBook = { id: 'lr-1', title: 'Pip and the Fox', revision: 1, level: 4, devOnly: false, guide: null, narrationMissing: false, meet: [], names: [], twoVoice: true, clearMissing: false,
    pages: [{ image: '/p1.jpg', imageAlt: 'p1', text: 'The fox ran. The fox hid.', audio: null, voice: [
      { text: 'The fox ran.', story: c('/s1-story'), clear: c('/s1-clear') },
      { text: 'The fox hid.', story: c('/s2-story'), clear: c('/s2-clear') },
    ] }] }
  const reader = async (play = vi.fn(), over: { pressWords?: string[]; todayMode?: 'listen' | 'together' | 'alone' } = {}) => {
    const { GuideBookReader } = await import('../GuideBookReader')
    await act(async () => root.render(<GuideBookReader book={listenBook} island={4} play={play} stop={vi.fn()} onFinish={vi.fn()} todayMode={over.todayMode ?? 'listen'} pressWords={over.pressWords ?? ['fox', 'hid']} />))
    return play
  }
  const text = () => host.querySelector('.guide-reader-text, .guide-reader')!

  it('only the press words are buttons, named 「<word> 들어 보기」, each sentence ends with its own ear button, no button inside a button, tab order = reading order', async () => {
    await reader()
    const press = [...host.querySelectorAll<HTMLButtonElement>('button.guide-reader-press')]
    expect(press.map(b => b.getAttribute('aria-label'))).toEqual(['fox 들어 보기', 'fox 들어 보기', 'hid 들어 보기'])
    expect(host.querySelector('button button')).toBeNull()
    expect(host.querySelector('button.reader-prose')).toBeNull()
    const order = [...text().querySelectorAll<HTMLButtonElement>('button.guide-reader-press, button.guide-reader-sentence-ear')].map(b => b.getAttribute('aria-label'))
    expect(order).toEqual(['fox 들어 보기', 'The fox ran. 다시 듣기', 'fox 들어 보기', 'hid 들어 보기', 'The fox hid. 다시 듣기'])
    // 누르지 않는 낱말은 글(span) 그대로
    const plain = [...host.querySelectorAll('.reader-prose-press > span')].map(span => span.textContent)
    expect(plain).toEqual(['The', 'ran.', 'The'])
  })

  it('no word clip → the sentence clear clip, lighting just that word; with a clip → the word clip', async () => {
    const play = await reader()
    play.mockClear()
    await act(async () => host.querySelectorAll<HTMLButtonElement>('button.guide-reader-press')[2].click())
    expect(play).toHaveBeenLastCalledWith('/s2-clear', expect.any(Object))
    expect([...host.querySelectorAll('[data-word-lit]')].map(el => el.textContent)).toEqual(['hid.'])
    expect(analytics.track).toHaveBeenLastCalledWith({ name: 'kids_action', props: { action: 'read_aloud_replay', activity: 'listen-read' } })
    index.words = { 'word/fox@lr-1': '/w/fox@lr-1.wav' }
    await act(async () => host.querySelector<HTMLButtonElement>('button.guide-reader-press')!.click())
    expect(play).toHaveBeenLastCalledWith('/w/fox@lr-1.wav', expect.any(Object))
  })

  it('pressing a word during the read-through cuts the earlier sound (its late end does not chain)', async () => {
    const play = await reader()
    expect(play.mock.calls[0][0]).toBe('/s1-story')
    const late = play.mock.calls[0][1].onEnd
    await act(async () => host.querySelectorAll<HTMLButtonElement>('button.guide-reader-press')[2].click())
    const calls = play.mock.calls.length
    await act(async () => late(true))
    expect(play.mock.calls.length).toBe(calls)
    expect(play.mock.calls.at(-1)?.[0]).toBe('/s2-clear')
  })

  it('the sentence ear replays that sentence clear clip', async () => {
    const play = await reader()
    await act(async () => host.querySelector<HTMLButtonElement>('button[aria-label="The fox hid. 다시 듣기"]')!.click())
    expect(play).toHaveBeenLastCalledWith('/s2-clear', expect.any(Object))
  })

  it('without pressWords the sentence stays one button (unchanged), and the solo reading branch keeps a button per word (Q8)', async () => {
    const { GuideBookReader } = await import('../GuideBookReader')
    await act(async () => root.render(<GuideBookReader book={listenBook} island={4} play={vi.fn()} stop={vi.fn()} onFinish={vi.fn()} todayMode="together" />))
    expect(host.querySelectorAll('button.reader-prose')).toHaveLength(2)
    expect(host.querySelector('button.guide-reader-press')).toBeNull()
    act(() => root.unmount())
    root = createRoot(host)
    await reader(vi.fn(), { todayMode: 'alone' })
    expect(host.querySelector('button.guide-reader-press')).toBeNull()
    expect(host.querySelectorAll('button.guide-reader-word')).toHaveLength(6)
  })
})
