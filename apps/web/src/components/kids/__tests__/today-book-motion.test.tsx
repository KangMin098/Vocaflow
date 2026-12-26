// apps/web/src/components/kids/__tests__/today-book-motion.test.tsx
// @vitest-environment happy-dom
// 오늘의 책 움직임 잇기(PLAY_MOTION_ENABLED → pick.motion): 책 앞 보는 이야기 · 단계 사이 책장 넘김.
// 확인: motion 이 없으면 둘 다 없음 · 주소가 있을 때만 보는 이야기 → 끝나면 책 · 읽기→질문→마침에서 넘김 · 읽기 기록은 한 번 그대로.
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { TodayBook, TodayBookPick } from '@/lib/play-content/book-reads'

const mocks = vi.hoisted(() => ({ track: vi.fn(), turns: [] as string[], enabled: [] as boolean[] }))
vi.mock('@/lib/analytics/client', () => ({ track: mocks.track }))
vi.mock('@/lib/play-device/art-mode', async importOriginal => ({ ...(await importOriginal<object>()), usePlayArt: () => 'papercut' }))
vi.mock('../useKidsAudio', () => ({ useKidsAudio: () => ({ play: () => Promise.resolve(), stop: () => {}, retry: () => {}, failed: false, playing: false, activeSrc: null, position: () => 0 }) }))
vi.mock('@/lib/play-content/sfx', async importOriginal => ({ ...(await importOriginal<object>()), sfx: vi.fn(), sfxStep: vi.fn() }))
vi.mock('@/lib/play-device/haptics', () => ({ haptic: vi.fn() }))
vi.mock('next/image', () => ({ default: ({ src, alt }: React.ImgHTMLAttributes<HTMLImageElement>) => React.createElement('img', { src, alt: alt ?? '' }) }))
vi.mock('../KidsFigure', () => ({ KidsFigure: () => null }))
vi.mock('../guide/TodayBookReader', () => ({ TodayBookReader: ({ onFinish }: { onFinish: () => void }) => React.createElement('button', { type: 'button', 'aria-label': 'Finish reading', onClick: onFinish }) }))
vi.mock('../papercut/motion/day/useMotionCover', () => ({
  useBookTransition: (enabled: boolean) => {
    mocks.enabled.push(enabled)
    return { reduced: false, layer: enabled ? React.createElement('div', { 'data-test-page-layer': '' }) : null, turn: async (swap: () => void) => { if (enabled) mocks.turns.push('page'); swap() } }
  },
}))
vi.mock('../papercut/motion/day/PlayWatchStory', () => ({
  PlayWatchStory: ({ bookId, base, onEnd }: { bookId: string; base: string | null; onEnd: (r: { watchedFull: boolean; listenedSeconds: number }) => void }) =>
    React.createElement('button', { type: 'button', 'data-test-watch': `${bookId}@${base}`, 'aria-label': 'Watch done', onClick: () => onEnd({ watchedFull: true, listenedSeconds: 12 }) }),
}))
import { PlayTodayBook } from '../PlayTodayBook'
import { GameArtSwitchContext } from '../papercut/game-art/context'
import { WATCH_STORIES } from '@/lib/play-content/watch-story'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
const watchBookId = WATCH_STORIES[0].bookId
const book = (id: string): TodayBook => ({ id, revision: 1, title: 'Run', level: 1, cover: '/kids/media/c.webp', questions: [], pages: [1, 2].map(n => ({ image: `/kids/media/p${n}.webp`, imageAlt: `p${n}`, text: `Run ${n}.`, audio: `/kids/media/a${n}.mp3` })) })
const pickOf = (id: string, motion?: TodayBookPick['motion']): TodayBookPick => ({ book: book(id), coverage: 1, mode: 'together', independentEligible: false, levelShortage: false, ...(motion ? { motion } : {}) })

let root: Root, host: HTMLDivElement
beforeEach(() => { mocks.turns.length = 0; mocks.enabled.length = 0; localStorage.clear(); host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(async () => { await act(async () => root.unmount()); host.remove() })
const flow = () => document.body.querySelector<HTMLElement>('.pt-flow')
const click = async (el: Element | null | undefined) => { if (!el) throw new Error('missing'); await act(async () => { (el as HTMLElement).click() }) }
async function open(pick: TodayBookPick, onRecord = vi.fn(() => Promise.resolve({ saved: true }))) {
  await act(async () => root.render(<GameArtSwitchContext.Provider value={true}><PlayTodayBook childId="c1" pick={pick} onRecord={onRecord as never} /></GameArtSwitchContext.Provider>))
  await click(host.querySelector('button[data-destination="today-book"]'))
  return onRecord
}

describe('PlayTodayBook motion wiring', () => {
  it('without motion there is no watch story and no page layer', async () => {
    await open(pickOf(watchBookId))
    expect(flow()?.querySelector('[data-test-watch]')).toBeNull()
    expect(flow()?.querySelector('[data-test-page-layer]')).toBeNull()
    expect(mocks.enabled.every(v => v === false)).toBe(true)
  })

  it('plays the watch story first when a video base is set, then opens the book', async () => {
    const onRecord = await open(pickOf(watchBookId, { videoBase: 'https://cdn.example.org/play-story-anim/v1' }))
    const watch = flow()!.querySelector('[data-test-watch]')
    expect(watch?.getAttribute('data-test-watch')).toBe(`${watchBookId}@https://cdn.example.org/play-story-anim/v1`)
    expect(flow()!.querySelector('[aria-label="Finish reading"]')).toBeNull()
    await click(watch)
    expect(flow()!.querySelector('[data-test-watch]')).toBeNull()
    expect(flow()!.querySelector('[aria-label="Finish reading"]')).not.toBeNull()
    expect(onRecord).not.toHaveBeenCalled()
    expect(flow()!.querySelector('[data-test-page-layer]')).not.toBeNull()
  })

  it('plays the watch story only the first time the book is opened (M5)', async () => {
    const motion = { videoBase: 'https://cdn.example.org/play-story-anim/v1' }
    await open(pickOf(watchBookId, motion))
    expect(flow()!.querySelector('[data-test-watch]')).not.toBeNull()
    expect(JSON.parse(localStorage.getItem('everyen-play-watch-seen:c1') ?? '{}')).toHaveProperty(WATCH_STORIES[0].storyId)
    await act(async () => root.unmount()); root = createRoot(host); document.body.querySelector('.pt-flow')?.remove()
    await open(pickOf(watchBookId, motion))
    expect(flow()!.querySelector('[data-test-watch]')).toBeNull()
    expect(flow()!.querySelector('[aria-label="Finish reading"]')).not.toBeNull()
  })

  it('skips the watch story when there is no base or no story for the book', async () => {
    await open(pickOf(watchBookId, { videoBase: null }))
    expect(flow()!.querySelector('[data-test-watch]')).toBeNull()
    await act(async () => root.unmount()); root = createRoot(host); document.body.querySelector('.pt-flow')?.remove()
    await open(pickOf('other-book', { videoBase: 'https://cdn.example.org/v1' }))
    expect(flow()!.querySelector('[data-test-watch]')).toBeNull()
  })

  it('turns the page between steps and still records the read once', async () => {
    const onRecord = await open(pickOf('other-book', { videoBase: null }))
    await click(flow()!.querySelector('[aria-label="Finish reading"]'))
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)) })
    expect(onRecord).toHaveBeenCalledTimes(1)
    expect(mocks.turns.length).toBeGreaterThanOrEqual(1)
  })
})
