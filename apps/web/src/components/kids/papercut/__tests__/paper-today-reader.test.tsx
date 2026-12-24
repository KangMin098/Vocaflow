// apps/web/src/components/kids/papercut/__tests__/paper-today-reader.test.tsx
// @vitest-environment happy-dom
// 오늘의 책 종이 낭독 — 문장별로 이어 읽기 · 읽는 문장에 불 · 문장 눌러 다시 듣기 · 쪽 넘김 · 마지막 「질문으로」 · 쪽을 옮기면 멈추고 늦은 onEnd 무시.
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { RereadBook } from '@/lib/play-content/book-reads'

const sound = vi.hoisted(() => ({
  calls: [] as { src: string; onEnd?: (ok: boolean) => void }[],
  stop: vi.fn(),
}))
vi.mock('../../guide/useBookAudio', () => ({
  useBookAudio: () => ({
    play: (src: string, options?: { onEnd?: (ok: boolean) => void }) => { sound.calls.push({ src, onEnd: options?.onEnd }) },
    stop: sound.stop, readerControls: undefined, playing: false, activeSrc: null, position: () => 0,
  }),
}))
const analytics = vi.hoisted(() => ({ track: vi.fn() }))
vi.mock('@/lib/analytics/client', () => analytics)
const index = vi.hoisted(() => ({ words: {} as Record<string, string> }))
vi.mock('@/lib/play-content/voice', async importOriginal => ({ ...(await importOriginal<object>()), wordClipSrc: (id?: string) => (id && index.words[id]) || null }))
vi.mock('@/lib/play-content/sfx', async importOriginal => ({ ...(await importOriginal<object>()), sfx: vi.fn(), sfxStep: vi.fn() }))
import { PapercutRoot } from '../PapercutRoot'
import { PaperTodayReader } from '../PaperTodayReader'

const clip = (name: string) => ({ url: `/kids/media/test/${name}.mp3`, sha256: 'a'.repeat(64), seconds: 1 })
const book: RereadBook = {
  id: 'book-1', revision: 1, title: 'Big and Small', level: 1, cover: '/kids/media/test/cover.png',
  pages: [
    { image: '/kids/media/test/p1.png', imageAlt: '큰 곰과 작은 쥐', text: 'The bear is big. The mouse is small.', audio: '/kids/media/test/page1.mp3',
      voice: [
        { text: 'The bear is big.', story: clip('s1-story'), clear: clip('s1-clear') },
        { text: 'The mouse is small.', story: null, clear: clip('s2-clear') },
      ] },
    { image: '/kids/media/test/p2.png', imageAlt: '높은 나무', text: 'The tree is tall.', audio: '/kids/media/test/page2.mp3',
      voice: [{ text: 'The tree is tall.', story: clip('s3-story'), clear: clip('s3-clear') }] },
    { image: '/kids/media/test/p3.png', imageAlt: '끝', text: 'Good night.', audio: '/kids/media/test/page3.mp3' },
  ],
}

let root: Root, host: HTMLDivElement
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
beforeEach(() => { index.words = {}; analytics.track.mockClear(); sound.calls.length = 0; sound.stop.mockClear(); host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(async () => { await act(async () => root.unmount()); host.remove() })

const button = (name: string) => {
  const found = [...host.querySelectorAll<HTMLButtonElement>('button')].find(b => b.getAttribute('aria-label') === name)
  if (!found) throw new Error(`Missing button ${name}`)
  return found
}
const press = (el: Element) => act(async () => { el.dispatchEvent(new MouseEvent('click', { bubbles: true })) })
const srcs = () => sound.calls.map(call => call.src.replace('/kids/media/test/', ''))
const end = (index: number, ok = true) => act(() => { sound.calls[index].onEnd?.(ok) })
const litWords = () => [...host.querySelectorAll('.pb-line span[data-lit]')].map(span => span.textContent?.trim())

function renderReader(props: Partial<React.ComponentProps<typeof PaperTodayReader>> = {}) {
  const onPage = vi.fn()
  const onFinish = vi.fn()
  act(() => root.render(<PapercutRoot screen="activity"><PaperTodayReader book={book} childId="child-1" onPage={onPage} onFinish={onFinish} {...props} /></PapercutRoot>))
  return { onPage, onFinish }
}

describe('PaperTodayReader — sentence-by-sentence read-aloud in the paper book', () => {
  it('plays the page sentences in order, story first, chaining on each end, and lights the current sentence', () => {
    const { onPage } = renderReader()
    expect(onPage).toHaveBeenCalledTimes(1)
    expect(onPage).toHaveBeenLastCalledWith(0)
    expect(host.querySelector('.pb-picture')?.getAttribute('alt')).toBe('큰 곰과 작은 쥐')
    expect(host.querySelector('.pc-sr[role="status"]')?.textContent).toBe('3쪽 중 1쪽')
    expect(srcs()).toEqual(['s1-story.mp3'])
    expect(litWords()).toEqual(['The', 'bear', 'is', 'big.'])
    expect(host.querySelector('.pb-scene')?.hasAttribute('data-narrating')).toBe(true)
    end(0)
    // 둘째 문장은 story 가 없어 clear
    expect(srcs()).toEqual(['s1-story.mp3', 's2-clear.mp3'])
    expect(litWords()).toEqual(['The', 'mouse', 'is', 'small.'])
    end(1)
    expect(sound.calls).toHaveLength(2)
    expect(litWords()).toEqual([])
    expect(host.querySelector('.pb-scene')?.hasAttribute('data-narrating')).toBe(false)
  })

  it('stops the chain when a clip fails', () => {
    renderReader()
    end(0, false)
    expect(sound.calls).toHaveLength(1)
    expect(litWords()).toEqual([])
  })

  it('replays just the tapped sentence with its clear clip, and the horn bird replays the page from the first sentence', async () => {
    renderReader()
    end(0)
    end(1)
    await press(button('The bear is big. 다시 듣기'))
    expect(srcs().at(-1)).toBe('s1-clear.mp3')
    expect(litWords()).toEqual(['The', 'bear', 'is', 'big.'])
    end(2)
    expect(sound.calls).toHaveLength(3)
    expect(litWords()).toEqual([])
    await press(button('이 장면 읽어 주기'))
    expect(srcs().at(-1)).toBe('s1-story.mp3')
    end(3)
    expect(srcs().at(-1)).toBe('s2-clear.mp3')
  })

  it('turns pages with the next footprint, calls onPage, stops audio and ignores a stale onEnd', async () => {
    const { onPage } = renderReader()
    expect(button('앞 장면').getAttribute('aria-disabled')).toBe('true')
    const staleEnd = sound.calls[0].onEnd
    const stops = sound.stop.mock.calls.length
    await press(button('다음 쪽'))
    expect(sound.stop.mock.calls.length).toBeGreaterThan(stops)
    expect(onPage).toHaveBeenLastCalledWith(1)
    expect(host.querySelector('.pc-sr[role="status"]')?.textContent).toBe('3쪽 중 2쪽')
    expect(srcs()).toEqual(['s1-story.mp3', 's3-story.mp3'])
    act(() => staleEnd?.(true))
    // 앞 쪽의 늦은 끝 알림이 앞 쪽 둘째 문장을 틀지 않는다
    expect(srcs()).toEqual(['s1-story.mp3', 's3-story.mp3'])
    expect(litWords()).toEqual(['The', 'tree', 'is', 'tall.'])
    await press(button('앞 장면'))
    expect(onPage).toHaveBeenLastCalledWith(0)
    expect(srcs().at(-1)).toBe('s1-story.mp3')
  })

  it('falls back to the page audio when a page has no sentence voice, and the last page goes to the questions', async () => {
    const { onPage, onFinish } = renderReader({ startPage: 2 })
    expect(onPage).toHaveBeenLastCalledWith(2)
    expect(srcs()).toEqual(['page3.mp3'])
    expect(litWords()).toEqual(['Good', 'night.'])
    expect(() => button('다음 쪽')).toThrow()
    const stops = sound.stop.mock.calls.length
    await press(button('질문으로'))
    expect(onFinish).toHaveBeenCalledTimes(1)
    expect(sound.stop.mock.calls.length).toBeGreaterThan(stops)
  })

  it('stops audio on unmount', async () => {
    renderReader()
    const stops = sound.stop.mock.calls.length
    await act(async () => root.unmount())
    expect(sound.stop.mock.calls.length).toBeGreaterThan(stops)
    root = createRoot(host)
  })
})

describe('PaperTodayReader — listen and read: press only the unknown words (contract v14 §35)', () => {
  const lineButtons = () => [...host.querySelectorAll<HTMLButtonElement>('.pb-line button')].map(b => b.getAttribute('aria-label'))

  it('makes only the press words buttons (named 「<word> 들어 보기」), keeps the rest plain text, puts the sentence ear after its sentence and never nests buttons', () => {
    renderReader({ pressWords: ['bear', 'small'] })
    // 글 순서 = Tab 차례: 첫 문장 낱말 단추 → 첫 문장 귀 → 둘째 문장 낱말 단추 → 둘째 문장 귀
    expect(lineButtons()).toEqual(['bear 들어 보기', 'The bear is big. 다시 듣기', 'small 들어 보기', 'The mouse is small. 다시 듣기'])
    expect(host.querySelector('button button')).toBeNull()
    expect(host.querySelector('button.pb-sentence')).toBeNull()
    expect([...host.querySelectorAll('.pb-line span.pb-sentence > span')].map(span => span.textContent?.trim())).toEqual(['The', 'is', 'big.', 'The', 'mouse', 'is'])
    expect(host.querySelector('.pb-press')?.textContent?.trim()).toBe('bear')
    expect(host.querySelector('.pb-press svg[aria-hidden="true"]')).not.toBeNull()
    // 21차: 누를 낱말이 있는 띠는 표시를 달아 넓은 띠·옆으로 올린 발자국·비킨 나팔새 배치를 쓴다(paper-book.css data-press-line)
    expect(host.querySelector('.pb-line')?.hasAttribute('data-press-line')).toBe(true)
  })

  it('without pressWords a sentence stays one button (unchanged)', () => {
    renderReader()
    expect(lineButtons()).toEqual(['The bear is big. 다시 듣기', 'The mouse is small. 다시 듣기'])
    expect(host.querySelector('.pb-press')).toBeNull()
    expect(host.querySelector('.pb-line')?.hasAttribute('data-press-line')).toBe(false)
  })

  it('no word clip → that sentence clear clip, lighting just the pressed word; a word clip word/<w>@<bookId> wins when it exists', async () => {
    renderReader({ pressWords: ['bear', 'small'] })
    end(0); end(1)
    await press(button('small 들어 보기'))
    expect(srcs().at(-1)).toBe('s2-clear.mp3')
    expect(host.querySelector('.pb-press[data-lit]')?.textContent?.trim()).toBe('small.')
    expect(litWords()).toEqual([])
    expect(analytics.track).toHaveBeenLastCalledWith({ name: 'kids_action', props: { action: 'read_aloud_replay', activity: 'listen-read' } })
    end(2)
    expect(host.querySelector('.pb-press[data-lit]')).toBeNull()
    index.words = { 'word/bear@book-1': '/kids/media/test/word-bear.mp3' }
    await press(button('bear 들어 보기'))
    expect(srcs().at(-1)).toBe('word-bear.mp3')
  })

  it('pressing a word during the read-through stops the earlier sound and ignores its late end', async () => {
    renderReader({ pressWords: ['bear', 'small'] })
    expect(srcs()).toEqual(['s1-story.mp3'])
    const late = sound.calls[0].onEnd
    const stops = sound.stop.mock.calls.length
    await press(button('small 들어 보기'))
    expect(sound.stop.mock.calls.length).toBeGreaterThan(stops)
    expect(srcs()).toEqual(['s1-story.mp3', 's2-clear.mp3'])
    act(() => late?.(true))
    // 앞 이어 읽기의 늦은 끝 알림이 둘째 문장 story 를 잇지 않는다
    expect(srcs()).toEqual(['s1-story.mp3', 's2-clear.mp3'])
  })

  it('the sentence ear replays the sentence clear clip', async () => {
    renderReader({ pressWords: ['bear'] })
    end(0); end(1)
    await press(button('The bear is big. 다시 듣기'))
    expect(srcs().at(-1)).toBe('s1-clear.mp3')
    expect(litWords()).toEqual(['The', 'is', 'big.'])
  })
})
