// apps/web/src/app/kids/_data/__tests__/complete-met-before.test.ts
import { describe, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
vi.mock('../profiles', () => ({ loadKidsAccount: vi.fn() }))
vi.mock('../../actions', () => ({ loadKidsProgress: vi.fn() }))
vi.mock('../curriculum-server', () => ({ kidsCurriculumEnabled: vi.fn(), loadKidsCurriculum: vi.fn() }))
vi.mock('../rewards-server', () => ({ kidsRewardsEnabled: vi.fn() }))
vi.mock('../today-book-server', () => ({ loadTodayBookFor: vi.fn() }))
vi.mock('../load-course', () => ({ loadKidsCourse: vi.fn() }))
import { KIDS_COURSES } from '../catalog'
import { activityWords } from '@/components/kids/contracts'
import { wordsMetBefore } from '../complete-view'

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
