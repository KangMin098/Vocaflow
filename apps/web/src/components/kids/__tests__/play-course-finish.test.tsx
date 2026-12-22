// apps/web/src/components/kids/__tests__/play-course-finish.test.tsx
// @vitest-environment happy-dom
// 방법 정렬 8차: 코스 화면 안의 완료에도 오늘의 책 자리(읽어 주기 책 → 그림 산책 → 비움)가 붙는다.
import { act, isValidElement, type ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PLAY_COMMAND_NAMES, type PlayCommands } from '@/lib/play-port/contract'

const seen = vi.hoisted(() => ({ complete: [] as Record<string, unknown>[], player: null as null | Record<string, unknown>, load: vi.fn() }))
vi.mock('../KidsApp', () => ({
  KidsCoursePlayer: (props: Record<string, unknown>) => { seen.player = props; return null },
  KidsComplete: (props: Record<string, unknown>) => { seen.complete.push(props); return null },
  KidsCompletionRoute: () => null,
  KidsHome: () => null,
}))
vi.mock('../KidsUnitQuiz', () => ({ KidsUnitQuiz: () => null, KidsQuizSupport: () => null }))
vi.mock('../PlayTodayBook', () => ({ PlayTodayBook: () => null }))
vi.mock('../PlayPictureWalk', () => ({ PlayPictureWalk: () => null }))
vi.mock('@/app/kids/_data/today-book-actions', () => ({ loadCourseFinishBook: seen.load, checkTodayBookAnswer: vi.fn(), loadMoreBooks: vi.fn(), recordTodayBookRead: vi.fn() }))
import { PlayCourseView } from '../PlayCourseView'
import { PlayPictureWalk } from '../PlayPictureWalk'
import { PlayTodayBook } from '../PlayTodayBook'

const port = Object.fromEntries(PLAY_COMMAND_NAMES.map(name => [name, () => Promise.resolve()])) as unknown as PlayCommands
const course = { id: 'c1', revision: '2' } as never
const walk = { id: 'w1', title: "Dog's Day" }
const lastSlot = () => seen.complete.at(-1)?.todayBook as ReactElement | undefined

async function renderComplete(result: unknown) {
  seen.load.mockReset().mockResolvedValue(result)
  const host = document.createElement('div'); const root = createRoot(host)
  await act(async () => root.render(<PlayCourseView port={port} data={{ view: 'complete', key: 'k', childId: 'child-a', course, rewardsEnabled: false }} />))
  return root
}

describe('코스 화면 안의 완료 — 오늘의 책 자리(8차)', () => {
  beforeEach(() => { seen.complete = []; seen.player = null })

  it('읽어 주기 책이 없으면 그림 산책을 붙인다', async () => {
    const root = await renderComplete({ todayBook: null, pictureWalks: [walk], metBefore: [] })
    expect(seen.load).toHaveBeenCalledWith('child-a', 'c1')
    const slot = lastSlot()
    expect(isValidElement(slot) && slot.type).toBe(PlayPictureWalk)
    act(() => root.unmount())
  })

  it('읽어 주기 책이 있으면 그 책이 먼저다', async () => {
    const root = await renderComplete({ todayBook: { id: 'b1' }, pictureWalks: [walk], metBefore: ['sun'] })
    const slot = lastSlot()
    expect(isValidElement(slot) && slot.type).toBe(PlayTodayBook)
    expect(seen.complete.at(-1)?.metBefore).toEqual(['sun'])
    act(() => root.unmount())
  })

  it('둘 다 없을 때만 비운다', async () => {
    const root = await renderComplete({ todayBook: null, pictureWalks: [], metBefore: [] })
    expect(seen.complete.length).toBeGreaterThan(0)
    expect(lastSlot()).toBeUndefined()
    act(() => root.unmount())
  })

  it('받기에 실패해도 완료 화면은 연다(책 자리 없이)', async () => {
    seen.load.mockReset().mockRejectedValue(new Error('offline'))
    const host = document.createElement('div'); const root = createRoot(host)
    await act(async () => root.render(<PlayCourseView port={port} data={{ view: 'complete', key: 'k', childId: 'child-a', course, rewardsEnabled: false }} />))
    expect(seen.complete.length).toBeGreaterThan(0)
    expect(lastSlot()).toBeUndefined()
    act(() => root.unmount())
  })

  it('코스를 막 마친 플레이어도 같은 완료를 쓴다', async () => {
    seen.load.mockReset().mockResolvedValue({ todayBook: null, pictureWalks: [walk], metBefore: [] })
    const host = document.createElement('div'); const root = createRoot(host)
    act(() => root.render(<PlayCourseView port={port} data={{ view: 'player', key: 'k', childId: 'child-a', course, rewardsEnabled: false, initialProgress: 0 }} />))
    const render = seen.player!.renderComplete as () => ReactElement
    await act(async () => root.render(render()))
    expect(isValidElement(lastSlot()) && lastSlot()!.type).toBe(PlayPictureWalk)
    act(() => root.unmount())
  })
})
