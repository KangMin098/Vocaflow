// apps/web/src/components/kids/__tests__/play-motion-day.test.tsx
// @vitest-environment happy-dom
// 움직임 공장 부품을 하루 흐름에 놓기(PLAY_MOTION_ENABLED). 그림 그리는 부품(PixiJS)은 같은 손잡이를 가진 가짜로 바꾼다.
// - 꺼짐: 움직임 층이 하나도 없고 활동은 지금처럼 바로 바뀐다
// - 켜짐: 자리마다 맞는 전환 · 덮인 뒤(onCovered) 화면이 바뀐다 · 움직임 줄이기를 넘긴다 · 초점이 새 화면 첫 조작으로
// - 보는 이야기: 주소가 없으면 없다 · 누를 것 없음(N8) · 보호자/키보드 건너뛰기 · 들은 시간만(R15)
// - 한 번 더: 1-11 뒤에만 권한다 · 마친 화면을 막지 않는다(M7) · 첫 시도만 기기에(N5)
// - 아이 화면에 보이는 한국어 없음
import React, { act } from 'react'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { KidsAttempt, KidsCourse } from '../contracts'

const mocks = vi.hoisted(() => ({ play: vi.fn(), stop: vi.fn(), retry: vi.fn(), track: vi.fn(), runs: [] as { cover: string; kind?: string; reduced: boolean; before: boolean }[], gateDone: null as null | ((answers: unknown[]) => void) }))
vi.mock('../useKidsAudio', () => ({ useKidsAudio: () => ({ play: mocks.play, stop: mocks.stop, retry: mocks.retry, failed: false, playing: false, activeSrc: null, position: () => 0 }) }))
vi.mock('@/lib/analytics/client', () => ({ track: mocks.track }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }), usePathname: () => '/kids' }))
vi.mock('next/image', () => ({ default: ({ src, alt, className }: React.ImgHTMLAttributes<HTMLImageElement>) => React.createElement('img', { src, alt: alt ?? '', className }) }))
vi.mock('next/link', () => ({ default: ({ children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props}>{children}</a> }))
// 활동 하나를 「마침」 단추 하나로 — 코스 플레이어의 넘어가기만 본다
vi.mock('../Activities', () => ({ KidsActivityView: (props: { activity: { id: string; kind: KidsAttempt['kind'] }; onComplete: (a: KidsAttempt) => void }) => <button type="button" data-testid="finish-activity" onClick={() => props.onComplete({ activityId: props.activity.id, kind: props.activity.kind, firstCorrect: true, assisted: false })}>done</button> }))
// 그림 부품: 같은 손잡이(run) — 덮였을 때의 화면을 적어 두고 onCovered 를 부른다
function fakeCover(cover: string) {
  return React.forwardRef<unknown, { reduced?: boolean }>(function Fake({ reduced = false }, ref) {
    React.useImperativeHandle(ref, () => ({
      used: () => [],
      async run(a: unknown, b?: () => Promise<void> | void) {
        const onCovered = (typeof a === 'function' ? a : b) as () => Promise<void> | void
        mocks.runs.push({ cover, kind: typeof a === 'string' ? a : undefined, reduced, before: !!document.querySelector('[data-testid="finish-activity"]') })
        await onCovered()
      },
    }), [reduced])
    return <div data-fake-cover={cover} data-reduced={String(reduced)} />
  })
}
vi.mock('@/components/kids/papercut/motion/machine/MachineMoment', () => ({ GearTransition: fakeCover('gears') }))
vi.mock('@/components/kids/papercut/motion/castle/PaperMoment', () => ({ PaperTransition: fakeCover('doors') }))
vi.mock('@/components/kids/papercut/motion/stage/StageMoments', () => ({ WorldTransition: fakeCover('page') }))
// 낱말 뜻 장면은 제 시험(motion/day/__tests__/word-scenes.test.tsx)이 본다 — 여기서는 띄울 것이 없는 날로 둔다
vi.mock('@/components/kids/papercut/motion/day/useWordScenes', () => ({ useWordScenes: () => ({ show: async () => undefined, clear: () => undefined, layer: null }) }))
vi.mock('@/components/kids/papercut/motion/castle/GateBridge', () => ({ GateBridge: ({ onDone }: { onDone: (a: unknown[]) => void }) => { mocks.gateDone = onDone; return <div data-fake-gate="" /> } }))
vi.mock('../PlayCompleteView', () => ({ PlayCourseFinish: () => <main data-testid="course-finish"><button type="button">Today’s book</button></main>, prefetchCourseFinish: vi.fn() }))

import { KidsCoursePlayer } from '../KidsApp'
import { PlayCourseView } from '../PlayCourseView'
import { PlayAssessmentView } from '../PlayExpansionHub'
import type { PlayAssessment, PlayExpansionState } from '@/app/kids/_data/expansion'
import { useBookTransition, useMotionCover } from '../papercut/motion/day/useMotionCover'
import { PlayWatchStory } from '../papercut/motion/day/PlayWatchStory'
import { WATCH_STORIES } from '@/lib/play-content/watch-story'
import type { MotionPlace } from '@/lib/play-content/motion-places'
import type { PlayCommands } from '@/lib/play-port/contract'

const repo = path.resolve(__dirname, '../../../../../..')
const bundle = JSON.parse(readFileSync(path.join(repo, 'scripts/kids/expansion/island-one.bundle.json'), 'utf8')) as { courses: KidsCourse[]; quizzes: PlayAssessment['quiz'][] }
const course = bundle.courses[0]
const HANGUL = /[가-힣ㄱ-ㆎ]/
function visibleKorean(root: Element): string[] {
  const out: string[] = []
  const visit = (node: Node) => {
    if (node.nodeType === 3) { const parent = node.parentElement; if (parent && !parent.closest('.kids-sr, .pc-sr, .sr-only, [hidden], script, style') && HANGUL.test((node as Text).data)) out.push((node as Text).data) }
    if (node.nodeType === 1) { const el = node as Element; for (const attr of ['placeholder', 'title']) { const v = el.getAttribute(attr); if (v && HANGUL.test(v)) out.push(v) } }
    node.childNodes.forEach(visit)
  }
  visit(root)
  return out
}

let host: HTMLDivElement, root: Root
let reduce = false
beforeEach(() => {
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
  mocks.runs.length = 0; mocks.gateDone = null; reduce = false
  localStorage.clear()
  window.matchMedia = ((query: string) => ({ matches: reduce && query.includes('reduce'), media: query, addEventListener: () => undefined, removeEventListener: () => undefined, addListener: () => undefined, removeListener: () => undefined, onchange: null, dispatchEvent: () => false })) as unknown as typeof window.matchMedia
})
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.restoreAllMocks() })
const render = async (node: React.ReactNode) => { await act(async () => root.render(node)) }
async function click(el: Element | null | undefined) { if (!el) throw new Error('missing element'); await act(async () => { (el as HTMLElement).click() }) }
async function finishActivity() {
  await click(host.querySelector('[data-testid="kids-activity-invitation"] button'))
  ;(document.activeElement as HTMLElement | null)?.blur?.()
  await click(host.querySelector('[data-testid="finish-activity"]'))
}

describe('코스 플레이어 — 활동 사이 톱니문', () => {
  it('꺼짐(motion 없음): 움직임 층이 없고 바로 다음 활동으로', async () => {
    const save = vi.fn(async () => undefined)
    await render(<KidsCoursePlayer course={course} initialProgress={0} onProgress={save} />)
    expect(host.querySelector('[data-play-motion], [data-fake-cover]')).toBeNull()
    await finishActivity()
    expect(save).toHaveBeenCalledWith(1, expect.objectContaining({ kind: course.activities[0].kind }))
    expect(mocks.runs).toEqual([])
    expect(host.querySelector('[data-testid="kids-activity-invitation"]')).not.toBeNull()
    expect(host.querySelector('[data-play-motion], [data-fake-cover]')).toBeNull()
  })

  it('켜짐과 꺼짐의 차이는 움직임 층 하나뿐 — 꺼짐의 화면은 글자 하나까지 그 층을 뺀 것과 같다', async () => {
    const ids = (html: string) => html.replace(/:r[0-9a-z]+:/g, ':id:')
    await render(<KidsCoursePlayer course={course} initialProgress={0} />)
    const off = ids(host.innerHTML)
    await render(<KidsCoursePlayer key="on" course={course} initialProgress={0} motion={{ gate: true }} />)
    const layer = host.querySelector('[data-play-motion]')
    expect(layer).not.toBeNull()
    layer!.remove()
    expect(ids(host.innerHTML)).toBe(off)
  })

  it('켜짐: 톱니문이 덮은 뒤에 화면이 바뀌고, 초점이 새 화면의 첫 조작으로 간다', async () => {
    await render(<KidsCoursePlayer course={course} initialProgress={0} onProgress={async () => undefined} motion={{ gate: false }} />)
    expect(host.querySelector('[data-play-motion="activity"][data-cover="gears"] [data-fake-cover="gears"]')).not.toBeNull()
    await finishActivity()
    expect(mocks.runs).toEqual([{ cover: 'gears', kind: undefined, reduced: false, before: true }])
    expect(host.querySelector('[data-testid="finish-activity"]')).toBeNull()
    const start = host.querySelector('[data-testid="kids-activity-invitation"] button')
    expect(start).not.toBeNull()
    expect(document.activeElement).toBe(start)
  })

  it('켜짐: 마지막 활동 뒤(마친 화면)는 활동 사이가 아니라 전환 없이', async () => {
    await render(<KidsCoursePlayer course={course} initialProgress={course.activities.length - 1} onProgress={async () => undefined} motion={{ gate: false }} renderComplete={() => <main data-testid="done-screen" />} />)
    await finishActivity()
    expect(mocks.runs).toEqual([])
  })

  it('저장이 실패하면 전환 없이 그 자리에 남는다', async () => {
    await render(<KidsCoursePlayer course={course} initialProgress={0} onProgress={async () => { throw new Error('save') }} motion={{ gate: false }} />)
    await finishActivity()
    expect(mocks.runs).toEqual([])
    expect(host.querySelector('[data-testid="finish-activity"]')).not.toBeNull()
  })

  it('움직임 줄이기를 넘긴다', async () => {
    reduce = true
    await render(<KidsCoursePlayer course={course} initialProgress={0} onProgress={async () => undefined} motion={{ gate: false }} />)
    expect(host.querySelector('[data-fake-cover="gears"]')?.getAttribute('data-reduced')).toBe('true')
    await finishActivity()
    expect(mocks.runs[0]?.reduced).toBe(true)
  })
})

function CoverProbe({ place, on, onSwap }: { place: MotionPlace; on: boolean; onSwap: () => void }) {
  const { cover, layer } = useMotionCover(place, on)
  return <div><button type="button" data-testid="go" onClick={() => void cover(onSwap)}>go</button>{layer}</div>
}
function BookProbe({ on, onTurn }: { on: boolean; onTurn: () => void }) {
  const book = useBookTransition(on)
  return <div><button type="button" data-testid="turn" onClick={() => void book.turn(onTurn)}>turn</button>{book.layer}</div>
}

describe('자리마다 전환 하나', () => {
  it.each([['activity', 'gears', undefined], ['level', 'doors', 'doors'], ['book', 'page', 'page']] as const)('%s → %s', async (place, cover, kind) => {
    const swap = vi.fn()
    await render(<CoverProbe place={place} on onSwap={swap} />)
    expect(host.querySelectorAll('[data-fake-cover]')).toHaveLength(1)
    await click(host.querySelector('[data-testid="go"]'))
    expect(mocks.runs).toEqual([{ cover, kind, reduced: false, before: false }])
    expect(swap).toHaveBeenCalledTimes(1)
  })
  it('꺼져 있으면 층 없이 바로 바꾼다', async () => {
    const swap = vi.fn()
    await render(<CoverProbe place="level" on={false} onSwap={swap} />)
    expect(host.querySelector('[data-play-motion]')).toBeNull()
    await click(host.querySelector('[data-testid="go"]'))
    expect(swap).toHaveBeenCalledTimes(1)
    expect(mocks.runs).toEqual([])
  })
  it('책 넘김 손잡이(useBookTransition): 켜짐 = 책장 넘김, 꺼짐 = 바로', async () => {
    const turn = vi.fn()
    await render(<BookProbe on onTurn={turn} />)
    await click(host.querySelector('[data-testid="turn"]'))
    expect(mocks.runs).toEqual([{ cover: 'page', kind: 'page', reduced: false, before: false }])
    await render(<BookProbe key="off" on={false} onTurn={turn} />)
    expect(host.querySelector('[data-play-motion]')).toBeNull()
    await click(host.querySelector('[data-testid="turn"]'))
    expect(turn).toHaveBeenCalledTimes(2)
    expect(mocks.runs).toHaveLength(1)
  })
})

const port = { saveProgress: vi.fn(async () => undefined), beginBookRead: vi.fn(), recordBookPage: vi.fn(), beginCourse: vi.fn() } as unknown as PlayCommands
const completeData = (motion?: { gate: boolean }) => ({ view: 'complete' as const, key: 'k', childId: 'c1', course, rewardsEnabled: false, ...(motion ? { motion } : {}) })

describe('한 번 더 — 성문 다리', () => {
  it('motion 이 없거나 1-11 을 마치기 전이면 권하지 않는다', async () => {
    await render(<PlayCourseView data={completeData()} port={port} />)
    expect(host.querySelector('[data-gate-offer]')).toBeNull()
    await render(<PlayCourseView data={completeData({ gate: false })} port={port} />)
    expect(host.querySelector('[data-gate-offer]')).toBeNull()
    expect(host.querySelector('[data-testid="course-finish"]')).not.toBeNull()
  })
  it('1-11 뒤에는 마친 화면 위에 단추 하나 — 마친 화면과 책은 그대로(M7) · 첫 시도만 기기에(N5) · 언제든 닫힌다', async () => {
    await render(<PlayCourseView data={completeData({ gate: true })} port={port} />)
    expect(host.querySelector('[data-testid="course-finish"] button')).not.toBeNull()
    await click(host.querySelector('[data-gate-offer]'))
    expect(host.querySelector('[data-gate-sheet] [data-fake-gate]')).not.toBeNull()
    expect(host.querySelector('[data-testid="course-finish"]')).not.toBeNull()
    expect(visibleKorean(host)).toEqual([])
    await act(async () => { mocks.gateDone?.([{ ask: 'up', kind: 'height', picked: 'down', right: false, firstTry: true, heardFull: true, hinted: false }, { ask: 'up', kind: 'height', picked: 'up', right: true, firstTry: false, heardFull: true, hinted: false }]) })
    const saved = JSON.parse(localStorage.getItem('everyen-play-gate:c1') ?? '[]') as { firstTries: unknown[] }[]
    expect(saved).toHaveLength(1)
    expect(saved[0].firstTries).toEqual([{ ask: 'up', kind: 'height', picked: 'down', right: false, heardFull: true }])
    await click(host.querySelector('.pg-close'))
    expect(host.querySelector('[data-gate-sheet]')).toBeNull()
    expect(host.querySelector('[data-testid="course-finish"]')).not.toBeNull()
  })
  it('코스 플레이어에도 motion 을 넘기고, 꺼져 있으면 넘기지 않는다', async () => {
    await render(<PlayCourseView data={{ view: 'player', key: 'k', childId: 'c1', course, rewardsEnabled: false, initialProgress: 0 }} port={port} />)
    expect(host.querySelector('[data-play-motion]')).toBeNull()
    await render(<PlayCourseView data={{ view: 'player', key: 'k2', childId: 'c1', course, rewardsEnabled: false, initialProgress: 0, motion: { gate: false } }} port={port} />)
    expect(host.querySelector('[data-play-motion="activity"]')).not.toBeNull()
  })
})

const horse = WATCH_STORIES.find(s => s.storyId === 'unit-fit-big-small')!
function stubVideo() {
  const play = vi.fn(() => Promise.resolve())
  Object.defineProperty(HTMLMediaElement.prototype, 'play', { configurable: true, value: play })
  Object.defineProperty(HTMLMediaElement.prototype, 'pause', { configurable: true, value: vi.fn() })
  return play
}
function setPlayed(video: HTMLVideoElement, ranges: [number, number][]) {
  Object.defineProperty(video, 'played', { configurable: true, value: { length: ranges.length, start: (i: number) => ranges[i][0], end: (i: number) => ranges[i][1] } })
}

describe('보는 이야기', () => {
  it('영상 주소가 없으면 아무것도 그리지 않고 0초로 돌려준다', async () => {
    const onEnd = vi.fn()
    await render(<PlayWatchStory bookId={horse.bookId} base={undefined} childId="c1" onEnd={onEnd} />)
    expect(host.innerHTML).toBe('')
    expect(onEnd).toHaveBeenCalledWith({ watchedFull: false, listenedSeconds: 0 })
    await render(<PlayWatchStory key="none" bookId="not-a-story" base="https://cdn.example/v1" childId="c1" onEnd={onEnd} />)
    expect(host.innerHTML).toBe('')
  })
  it('트는 동안 누를 것이 없고(N8), 끝까지 보면 들은 시간만 기기에 남긴다(R15)', async () => {
    const play = stubVideo()
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    const onEnd = vi.fn()
    await render(<PlayWatchStory bookId={horse.bookId} base="https://cdn.example/v1" childId="c1" onEnd={onEnd} now={() => new Date('2026-12-25T03:00:00Z')} />)
    const video = host.querySelector('video')!
    expect(video.getAttribute('src')).toBe('https://cdn.example/v1/a-horse-and-a-mouse-2d-v1.mp4')
    expect(play).toHaveBeenCalled()
    expect(video.hasAttribute('controls')).toBe(false)
    expect(host.querySelectorAll('button')).toHaveLength(1) // 보호자 길게 누르기 하나뿐
    expect(visibleKorean(host)).toEqual([])
    await click(video); await click(host.querySelector('.pw-story'))
    expect(onEnd).not.toHaveBeenCalled()
    setPlayed(video, [[0, horse.durationMs / 1000]])
    await act(async () => { video.dispatchEvent(new Event('ended')) })
    const heard = Math.floor(horse.sentences.reduce((ms, s) => ms + s.speechEndMs - s.speechStartMs, 0) / 1000)
    expect(onEnd).toHaveBeenCalledWith({ watchedFull: true, listenedSeconds: heard })
    expect(Object.keys(localStorage)).toEqual(['everyen-play-watch:c1'])
    expect(JSON.parse(localStorage.getItem('everyen-play-watch:c1')!)).toEqual({ '2026-12-25': { 'unit-fit-big-small': heard } })
    expect(fetchSpy).not.toHaveBeenCalled()
  })
  it('보호자·키보드는 Enter(길게 누르기 단추) 또는 Esc 로 건너뛴다 — 본 만큼만 센다', async () => {
    stubVideo()
    const onEnd = vi.fn()
    await render(<PlayWatchStory bookId={horse.bookId} base="/media/story" childId="c1" onEnd={onEnd} />)
    setPlayed(host.querySelector('video')!, [[0, 0.5]])
    const skip = host.querySelector<HTMLButtonElement>('button[aria-label="Skip the story"]')!
    await act(async () => { skip.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })) })
    expect(onEnd).toHaveBeenCalledWith({ watchedFull: false, listenedSeconds: 0 })
    onEnd.mockClear()
    await render(<PlayWatchStory key="esc" bookId={horse.bookId} base="/media/story" childId="c1" onEnd={onEnd} />)
    await act(async () => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })) })
    expect(onEnd).toHaveBeenCalledTimes(1)
  })
  it('자동 재생이 막히면 갇히지 않고 책으로 넘어간다', async () => {
    Object.defineProperty(HTMLMediaElement.prototype, 'play', { configurable: true, value: vi.fn(() => Promise.reject(new Error('NotAllowedError'))) })
    const onEnd = vi.fn()
    await render(<PlayWatchStory bookId={horse.bookId} base="/media/story" childId="c1" onEnd={onEnd} />)
    expect(onEnd).toHaveBeenCalledWith({ watchedFull: false, listenedSeconds: 0 })
  })
})

describe('레벨 사이 — 문짝', () => {
  const assessment: PlayAssessment = { id: 'a1', kind: 'promotion', levelId: 'L1', quiz: bundle.quizzes[0] }
  const state = (score: number): PlayExpansionState => ({ available: true, favorites: [], praise: [], adjustments: [], assessments: [{ id: 'r1', kind: 'promotion', levelId: 'L1', quizRevision: 'x', score, answers: [], submittedAt: '2026-12-25T00:00:00Z' }] })
  async function answerAll() {
    await click(host.querySelector('button[aria-label="평가 소리 듣기 시작"]'))
    for (let i = 0; i < 5; i++) {
      await click(host.querySelector('.kids-choices button'))
      await click(host.querySelector('.kids-next'))
    }
  }
  beforeEach(() => {
    if (!HTMLDialogElement.prototype.showModal) Object.defineProperty(HTMLDialogElement.prototype, 'showModal', { configurable: true, value() { this.setAttribute('open', '') } })
  })
  it('켜짐: 레벨 소리 찾기를 통과하면 문짝이 덮은 뒤에 결과로', async () => {
    await render(<PlayAssessmentView childId="c1" assessment={assessment} onSubmit={async () => state(5)} onClose={() => undefined} play={() => undefined} stop={() => undefined} refreshAfterSubmit={false} motion />)
    expect(host.querySelector('[data-play-motion="level"][data-cover="doors"]')).not.toBeNull()
    await answerAll()
    expect(mocks.runs).toEqual([{ cover: 'doors', kind: 'doors', reduced: false, before: false }])
    expect(host.querySelector('button[aria-label="소리 여행 홈으로"]')).not.toBeNull()
  })
  it('켜짐이어도 통과하지 못했으면(레벨 그대로) 문짝 없이', async () => {
    await render(<PlayAssessmentView childId="c1" assessment={assessment} onSubmit={async () => state(2)} onClose={() => undefined} play={() => undefined} stop={() => undefined} refreshAfterSubmit={false} motion />)
    await answerAll()
    expect(mocks.runs).toEqual([])
    expect(host.querySelector('button[aria-label="소리 여행 홈으로"]')).not.toBeNull()
  })
  it('꺼짐: 층이 없고 지금처럼 바로 결과로', async () => {
    await render(<PlayAssessmentView childId="c1" assessment={assessment} onSubmit={async () => state(5)} onClose={() => undefined} play={() => undefined} stop={() => undefined} refreshAfterSubmit={false} />)
    expect(host.querySelector('[data-play-motion]')).toBeNull()
    await answerAll()
    expect(mocks.runs).toEqual([])
    expect(host.querySelector('button[aria-label="소리 여행 홈으로"]')).not.toBeNull()
  })
})
