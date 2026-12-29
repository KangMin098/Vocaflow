// apps/web/src/components/kids/__tests__/today-book-listen-read.test.tsx
// @vitest-environment happy-dom
// 20차 들으며 읽기 화면(계약 판 14 §33~35): 섬 4+ solo 리본(오늘의 책 입구 종이·옛 · 한 권 더 표지) · listen_read 는 글이 보이는 이어 듣기로
// 열고 모르는 낱말만 단추 · 책 이름(meetNames)은 책 앞 만나기에서 · 분석 활동 listen-read 가 닫힌 열거를 통과.
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { TodayBook, TodayBookPick } from '@/lib/play-content/book-reads'
import { kidsPropsValid } from '@/lib/analytics/events'

const mocks = vi.hoisted(() => ({ track: vi.fn(), art: 'classic' as 'classic' | 'papercut', book: [] as string[] }))
vi.mock('@/lib/analytics/client', () => ({ track: mocks.track }))
vi.mock('@/lib/play-device/art-mode', async importOriginal => ({ ...(await importOriginal<object>()), usePlayArt: () => mocks.art }))
vi.mock('../guide/useBookAudio', () => ({
  useBookAudio: () => ({
    play: (src: string) => { mocks.book.push(src) },
    stop: () => {}, readerControls: undefined, playing: false, activeSrc: null, position: () => 0,
  }),
}))
vi.mock('../useKidsAudio', () => ({ useKidsAudio: () => ({ play: () => Promise.resolve(), stop: () => {}, retry: () => {}, failed: false, playing: false, activeSrc: null, position: () => 0 }) }))
vi.mock('../useVoiceRecorder', () => ({ useVoiceRecorder: () => ({ status: 'idle', unavailableReason: null, recording: null, start: vi.fn(), stopRecording: vi.fn(), cancel: vi.fn() }) }))
vi.mock('../activities/SpeakCheck', () => ({ SpeakCheck: () => null }))
vi.mock('@/lib/play-content/sfx', async importOriginal => ({ ...(await importOriginal<object>()), sfx: vi.fn(), sfxStep: vi.fn() }))
vi.mock('next/image', () => ({ default: ({ src, alt }: React.ImgHTMLAttributes<HTMLImageElement>) => React.createElement('img', { src, alt: alt ?? '' }) }))
vi.mock('../KidsFigure', () => ({ KidsFigure: () => null }))
import { PlayTodayBook } from '../PlayTodayBook'
import { PlayMoreBooks } from '../PlayMoreBooks'
import { GameArtSwitchContext } from '../papercut/game-art/context'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
const clip = (name: string) => ({ url: `/kids/media/test/${name}.mp3`, sha256: 'a'.repeat(64), seconds: 1 })
const book: TodayBook = {
  id: 'fox-book', revision: 1, title: 'Fox Hides', level: 4, cover: '/kids/media/test/cover.png', questions: [], names: ['Pip'], clearComplete: true,
  pages: [{ image: '/kids/media/test/p1.png', imageAlt: '숨은 여우', text: 'Pip saw the fox. The fox hid.', audio: '/kids/media/test/page1.mp3',
    voice: [
      { text: 'Pip saw the fox.', story: clip('s1-story'), clear: clip('s1-clear') },
      { text: 'The fox hid.', story: clip('s2-story'), clear: clip('s2-clear') },
    ] }],
}
const solo: TodayBookPick = { book, coverage: 0.99, mode: 'alone', reading: 'solo', independentEligible: true, levelShortage: false }
const listenRead: TodayBookPick = { book, coverage: 0.96, mode: 'together', reading: 'listen_read', independentEligible: false, levelShortage: false, pressWords: ['fox', 'hide'] }
const island3: TodayBookPick = { book: { ...book, level: 3 }, coverage: 0.99, mode: 'together', independentEligible: false, levelShortage: false }

let root: Root, host: HTMLDivElement
beforeEach(() => { mocks.track.mockClear(); mocks.book.length = 0; mocks.art = 'classic'; localStorage.clear(); host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(async () => { await act(async () => root.unmount()); host.remove() })

const entry = () => host.querySelector<HTMLButtonElement>('button[data-destination="today-book"]')!
async function render(node: React.ReactNode) {
  await act(async () => root.render(mocks.art === 'papercut' ? <GameArtSwitchContext.Provider value={true}>{node}</GameArtSwitchContext.Provider> : node))
}
async function click(button: Element | null | undefined) {
  if (!button) throw new Error('단추 없음')
  await act(async () => { button.dispatchEvent(new MouseEvent('click', { bubbles: true })) })
}

describe.each(['papercut', 'classic'] as const)('오늘의 책 입구 리본 (%s)', art => {
  it('solo: one ribbon line — book sign + 「Read by myself」 in English, no numbers, and the accessible name ends with 「 · 혼자 읽을 수 있어요」', async () => {
    mocks.art = art
    await render(<PlayTodayBook pick={solo} />)
    expect(entry().getAttribute('aria-label')).toBe('오늘의 책 Fox Hides 읽기 · 혼자 읽을 수 있어요')
    const ribbons = host.querySelectorAll('[data-solo-ribbon]')
    expect(ribbons).toHaveLength(1)
    const ribbon = ribbons[0]
    expect(ribbon.getAttribute('aria-hidden')).toBe('true')
    expect(ribbon.classList.contains('break-keep')).toBe(true)
    expect(ribbon.querySelector('[lang="en"]')?.textContent).toBe('Read by myself')
    expect(ribbon.querySelector('svg')).not.toBeNull()
    expect(ribbon.textContent).not.toMatch(/\d/)
  })

  it('listen_read and island 1~3 picks have no ribbon and keep the old name', async () => {
    mocks.art = art
    await render(<PlayTodayBook pick={listenRead} />)
    expect(host.querySelector('[data-solo-ribbon]')).toBeNull()
    expect(entry().getAttribute('aria-label')).toBe('오늘의 책 Fox Hides 읽기')
    await render(<PlayTodayBook key="i3" pick={island3} />)
    expect(host.querySelector('[data-solo-ribbon]')).toBeNull()
  })
})

describe('listen_read 가 열리는 곳', () => {
  it('paper: opens the paper book (text shown, read-through starts), press words are buttons, and the entrance counts as listen-read', async () => {
    mocks.art = 'papercut'
    await render(<PlayTodayBook pick={listenRead} />)
    await click(entry())
    expect(mocks.track).toHaveBeenCalledWith({ name: 'kids_action', props: { action: 'read_aloud_open', activity: 'listen-read' } })
    const flow = document.body.querySelector('.pt-flow')!
    expect(flow.querySelector('.pb-scene')).not.toBeNull()
    expect(flow.querySelector('.pt-classic-reader')).toBeNull()
    expect(flow.getAttribute('data-mode')).toBe('together')
    expect(flow.querySelector('.pb-line')?.textContent).toContain('Pip saw the fox.')
    expect(mocks.book[0]).toBe('/kids/media/test/s1-story.mp3')
    // hide 의 겉꼴 hid 는 원형이 달라(lemmaOf 는 -ed 를 풀지 않는다) 단추가 아니다 — fox 만
    expect([...flow.querySelectorAll('.pb-line button')].map(b => b.getAttribute('aria-label')))
      .toEqual(['fox 들어 보기', 'Pip saw the fox. 다시 듣기', 'fox 들어 보기', 'The fox hid. 다시 듣기'])
    await click(flow.querySelector('button[aria-label="오늘의 책 닫기"]'))
  })

  it('classic: the guide reader starts in listen mode with the text visible and press-word buttons', async () => {
    await render(<PlayTodayBook pick={listenRead} />)
    await click(entry())
    const reader = host.querySelector('.guide-reader')!
    expect(reader.getAttribute('data-mode')).toBe('listen')
    expect([...reader.querySelectorAll('button.guide-reader-press')].map(b => b.getAttribute('aria-label'))).toEqual(['fox 들어 보기', 'fox 들어 보기'])
    expect(reader.querySelectorAll('button.guide-reader-sentence-ear')).toHaveLength(2)
    expect(host.querySelector('section.kids-today-book')?.getAttribute('data-mode')).toBe('together')
  })

  it('solo still opens the classic reading tools (not the read-aloud book) and counts as read-alone', async () => {
    mocks.art = 'papercut'
    await render(<PlayTodayBook pick={solo} />)
    await click(entry())
    expect(mocks.track).toHaveBeenCalledWith({ name: 'kids_action', props: { action: 'read_aloud_open', activity: 'read-alone' } })
    expect(document.body.querySelector('.pt-flow .pt-classic-reader')).not.toBeNull()
    await click(document.body.querySelector('.pt-flow button[aria-label="오늘의 책 닫기"]'))
  })
})

describe('책 이름 미리 만나기(meetNames)', () => {
  it.each(['papercut', 'classic'] as const)('%s: names come first in English, no scoring or recording, and a keyboard-reachable way on to the book', async art => {
    mocks.art = art
    await render(<PlayTodayBook pick={{ ...listenRead, meetNames: ['Pip'] }} />)
    await click(entry())
    const scope = art === 'papercut' ? document.body.querySelector('.pt-flow')! : host
    const names = scope.querySelector('section[aria-label="책에 나오는 이름"]')!
    expect(names).not.toBeNull()
    expect(names.querySelector('[lang="en"]')?.textContent).toContain('Pip')
    expect(names.querySelector('[role="group"]')).toBeNull()
    expect(mocks.book).toEqual([])
    const go = names.querySelector<HTMLButtonElement>('button')!
    // 키보드: 기본 단추(type=button · 막히지 않음 · tabindex 를 빼지 않음)
    expect(go.getAttribute('type')).toBe('button')
    expect(go.disabled).toBe(false)
    expect(go.hasAttribute('tabindex')).toBe(false)
    await click(go)
    expect(scope.querySelector('section[aria-label="책에 나오는 이름"]')).toBeNull()
    expect(art === 'papercut' ? scope.querySelector('.pb-scene') : scope.querySelector('.guide-reader')).not.toBeNull()
    if (art === 'papercut') await click(scope.querySelector('button[aria-label="오늘의 책 닫기"]'))
  })

  // R3(계약 판 14 §33): 섬 1~3 읽어 주기·같이 읽기에서도 이름은 아는 낱말로 셌으므로 책 앞에서 이름을 먼저 만난다 — 채점·녹음 없음.
  const aloudIsland1: TodayBookPick = { book: { ...book, level: 1, pictureLed: true }, coverage: 0.8, mode: 'aloud', aloudFit: 1, independentEligible: false, levelShortage: false, meetNames: ['Pip'] }
  it.each([
    ['papercut', 'island 1 aloud', aloudIsland1],
    ['classic', 'island 1 aloud', aloudIsland1],
    ['papercut', 'island 3 together', { ...island3, meetNames: ['Pip'] }],
    ['classic', 'island 3 together', { ...island3, meetNames: ['Pip'] }],
  ] as Array<['papercut' | 'classic', string, TodayBookPick]>)('%s · %s: names meeting first (English only on screen), then the book', async (art, _label, pick) => {
    mocks.art = art
    await render(<PlayTodayBook pick={pick} />)
    await click(entry())
    const scope = art === 'papercut' ? document.body.querySelector('.pt-flow')! : host
    const names = scope.querySelector('section[aria-label="책에 나오는 이름"]')!
    expect(names).not.toBeNull()
    expect(names.querySelector('[lang="en"]')?.textContent).toContain('Pip')
    // 아이에게 보이는 글(화면 읽기 전용 글을 뺀 것)에는 한글이 없다
    const visible = names.cloneNode(true) as HTMLElement
    visible.querySelectorAll('.kids-sr').forEach(node => node.remove())
    expect(visible.textContent ?? '').not.toMatch(/[가-힣]/)
    expect(mocks.book).toEqual([])
    await click(names.querySelector('button'))
    expect(scope.querySelector('section[aria-label="책에 나오는 이름"]')).toBeNull()
    if (art === 'papercut') await click(scope.querySelector('button[aria-label="오늘의 책 닫기"]'))
  })

  it('no meetNames → straight to the book', async () => {
    await render(<PlayTodayBook pick={listenRead} />)
    await click(entry())
    expect(host.querySelector('section[aria-label="책에 나오는 이름"]')).toBeNull()
    expect(host.querySelector('.guide-reader')).not.toBeNull()
  })
})

describe('한 권 더 표지 리본', () => {
  const other: TodayBookPick = { ...island3, book: { ...book, id: 'other', title: 'Other Book' } }
  it.each([true, false])('paper=%s: only the solo cover wears the ribbon and its name gets 「 · 혼자 읽을 수 있어요」', async paper => {
    const load = () => Promise.resolve({ picks: [solo, other], remainingSeconds: null })
    await render(<PlayMoreBooks paper={paper} load={load} bookmarkId={null} onPick={vi.fn()} />)
    const covers = [...host.querySelectorAll<HTMLElement>('[data-more-book]')]
    expect(covers.map(cover => cover.getAttribute('aria-label'))).toEqual(['Fox Hides 읽기 · 혼자 읽을 수 있어요', 'Other Book 읽기'])
    expect(covers.map(cover => !!cover.querySelector('[data-solo-ribbon]'))).toEqual([true, false])
    expect(covers[0].querySelector('[data-solo-ribbon]')?.textContent).toBe('Read by myself')
  })
})

describe('분석 닫힌 열거', () => {
  it('listen-read passes kids_action for the entrance and the word press; an unknown activity does not', () => {
    expect(kidsPropsValid('kids_action', { action: 'read_aloud_open', activity: 'listen-read' })).toBe(true)
    expect(kidsPropsValid('kids_action', { action: 'read_aloud_replay', activity: 'listen-read' })).toBe(true)
    expect(kidsPropsValid('kids_action', { action: 'read_aloud_open', activity: 'listen_read' })).toBe(false)
  })
})
