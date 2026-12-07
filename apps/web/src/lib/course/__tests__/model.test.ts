// apps/web/src/lib/course/__tests__/model.test.ts
import { describe, expect, it, vi } from 'vitest'
import { courseBudget, courseTodayPriority, nextCoursePosition, parseCourse, type CourseDefinition, type CourseOutcome } from '../model'

const course: CourseDefinition = { id: 'reading-2', series: 'reading', volume_step: 2, title: 'Reading', units: [
  { id: 'u1', goal: '글의 구조를 짚어요', wordTags: [], structureTags: ['cause'], steps: [
    { id: 's1', activity: 'syntax', materialId: '11111111-1111-1111-1111-111111111111', itemIds: ['22222222-2222-2222-2222-222222222222'], minutes: 10 },
    { id: 's2', activity: 'check', materialId: '11111111-1111-1111-1111-111111111111', itemIds: ['33333333-3333-3333-3333-333333333333'], minutes: 10 },
  ] },
] }
const outcome = (patch: Partial<CourseOutcome> = {}): CourseOutcome => ({ attempt_id: 'a', course_id: course.id, unit_id: 'u1', step_id: 's1', activity: 'syntax', status: 'paused', elapsed_ms: 10,
  resume: { index: 0, itemId: '22222222-2222-2222-2222-222222222222' }, evidence: [], revision: 0, updated_at: '2026-12-01T00:00:00Z', ...patch })

describe('course navigation', () => {
  it('keeps the exact paused position even after an absence', () => {
    expect(nextCoursePosition(course, [outcome()])?.outcome?.resume.itemId).toBe(course.units[0].steps[0].itemIds[0])
  })
  it('moves one step after completion, and never uses unrelated course evidence', () => {
    expect(nextCoursePosition(course, [outcome({ status: 'completed' })])?.step.id).toBe('s2')
    expect(nextCoursePosition(course, [outcome({ status: 'completed', course_id: 'other' })])?.step.id).toBe('s1')
  })
  it('shows the same next step tomorrow and after a week away without accumulating work', () => {
    const completed = outcome({ status: 'completed', updated_at: '2026-12-07T03:00:00Z' })
    vi.useFakeTimers()
    try {
      for (const day of ['2026-12-07T04:00:00Z', '2026-12-08T04:00:00Z', '2026-12-15T04:00:00Z']) {
        vi.setSystemTime(new Date(day))
        expect(nextCoursePosition(course, [completed])?.step.id).toBe('s2')
        expect(courseTodayPriority([], new Date(day), true)).toBe('course')
      }
    } finally { vi.useRealTimers() }
  })
  it('preserves a skipped gap without labelling it completed', () => {
    const skipped = outcome({ status: 'skipped' })
    expect(nextCoursePosition(course, [skipped])?.step.id).toBe('s2')
    expect(skipped.status).toBe('skipped')
  })
  it('lets a learner scheduled plan win in KST and treats an unread plan as unknown', () => {
    const sundayUTC = new Date('2026-12-06T15:01:00Z')
    expect(courseTodayPriority([[1]], sundayUTC, true)).toBe('plan')
    expect(courseTodayPriority([[7]], sundayUTC, true)).toBe('course')
    expect(courseTodayPriority([], sundayUTC, false)).toBe('unavailable')
  })
  it('uses the three explicit budget choices', () => {
    expect(courseBudget(20)).toMatchObject({ maxActivities: 3, suggestBook: false })
    expect(courseBudget(40)).toMatchObject({ maxActivities: null, suggestBook: true, suggestSyntaxSupport: false })
    expect(courseBudget(60).suggestSyntaxSupport).toBe(true)
  })
  it('rejects malformed metadata and duplicate positions', () => {
    expect(parseCourse(course)).toEqual(course)
    expect(parseCourse({ ...course, units: [...course.units, ...course.units] })).toBeNull()
    expect(parseCourse({ ...course, units: [{ ...course.units[0], steps: [{ ...course.units[0].steps[0], materialId: 'invented' }] }] })).toBeNull()
  })
})
