// apps/web/src/app/kids/_data/__tests__/complete-met-before.test.ts
import { describe, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
vi.mock('../profiles', () => ({ loadKidsAccount: vi.fn() }))
vi.mock('../../actions', () => ({ loadKidsProgress: vi.fn() }))
vi.mock('../curriculum-server', () => ({ kidsCurriculumEnabled: vi.fn(), loadKidsCurriculum: vi.fn() }))
vi.mock('../rewards-server', () => ({ kidsRewardsEnabled: vi.fn() }))
vi.mock('../today-book-server', () => ({ loadTodayBookFor: vi.fn() }))
const loadMany = vi.hoisted(() => vi.fn<[readonly string[]], Promise<unknown[]>>(async () => []))
vi.mock('../load-course', () => ({ loadKidsCourse: vi.fn(), loadKidsCourses: loadMany }))
import { KIDS_COURSES } from '../catalog'
import { activityWords } from '@/components/kids/contracts'
import { loadWordsMetBefore, wordsMetBefore } from '../complete-view'

const wordsOf = (index: number) => new Set(KIDS_COURSES[index].activities.flatMap(activityWords).map(word => word.word.toLowerCase()))

describe('wordsMetBefore', () => {
  it('collects words of earlier completed courses but not the current one', () => {
    const met = wordsMetBefore([KIDS_COURSES[0].id, KIDS_COURSES[1].id], KIDS_COURSES[1].id)
    expect(new Set(met)).toEqual(wordsOf(0))
  })
  it('is empty on the very first course and skips unknown ids', () => {
    expect(wordsMetBefore([KIDS_COURSES[0].id], KIDS_COURSES[0].id)).toEqual([])
    expect(wordsMetBefore(['not-a-course'], KIDS_COURSES[0].id)).toEqual([])
  })
})

describe('loadWordsMetBefore(15차 — 고정 표 밖 코스)', () => {
  it('유닛 5 같은 카탈로그 코스의 낱말도 앞서 만난 낱말로 센다', async () => {
    const roomDay1 = { ...KIDS_COURSES[0], id: 'my-room-day-1' }
    loadMany.mockResolvedValueOnce([roomDay1])
    const met = await loadWordsMetBefore([KIDS_COURSES[0].id, 'my-room-day-1', 'my-room-day-2'], 'my-room-day-2')
    expect(loadMany).toHaveBeenCalledWith(['my-room-day-1'], undefined, undefined)
    expect(new Set(met)).toEqual(wordsOf(0))
  })
  it('카탈로그를 못 읽으면 고정 표만', async () => {
    loadMany.mockRejectedValueOnce(new Error('down'))
    expect(new Set(await loadWordsMetBefore([KIDS_COURSES[0].id, 'x'], 'y'))).toEqual(wordsOf(0))
  })
})
