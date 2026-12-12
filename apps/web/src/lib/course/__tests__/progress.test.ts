// apps/web/src/lib/course/__tests__/progress.test.ts
import { describe, expect, it } from 'vitest'
import { projectCourseProgress, type CourseSupportEvidence } from '../progress'
import type { CourseOutcome, CourseSnapshot } from '../model'

const snapshot = (): CourseSnapshot => ({ viewerId: 'owner', available: true, enrollment: { course_id: 'course', active: true, budget_minutes: 20 }, outcomes: [], courses: [{ id: 'course', title: 'Course', series: 'reading', volume_step: 2, units: ['u1', 'u2'].map(id => ({ id, goal: id, wordTags: ['word'], structureTags: ['relation'], steps: [{ id: 'read', activity: 'read', materialId: `article-${id}`, itemIds: [`read-${id}`], minutes: 5 }, { id: 'check', activity: 'syntax', materialId: `article-${id}`, itemIds: [`check-${id}`], minutes: 5 }] })) }] })
function outcome(unit: string, step: string, status: CourseOutcome['status']): CourseOutcome {
  return { attempt_id: `${unit}-${step}`, course_id: 'course', unit_id: unit, step_id: step, activity: step === 'read' ? 'read' : 'syntax', status, elapsed_ms: 0, resume: { index: 0, itemId: `${step}-${unit}` }, evidence: [], revision: 1, updated_at: '2026-12-07T00:00:00Z' }
}
const support = (unitId: string, parentRecordId: string): CourseSupportEvidence => ({ unitId, available: true, support: { state: 'ready', courseId: 'course', unitId, parentRecordId, contentHash: 'hash', sentence: 'Sentence.', stage: 'practice-vocabulary', causes: ['structure'], receipts: [{ stage: 'vocabulary', answer: { choice: 0 }, correct: false, recordId: `probe-${unitId}` }, { stage: 'structure', answer: { choice: 1 }, correct: true, recordId: `structure-${unitId}` }], exercise: null, mini: null, transferItem: null } })

describe('shared course navigation and evidence projection', () => {
  it('keeps unavailable, free learning, and withdrawn/ineligible enrollment distinct', () => {
    const data = snapshot(); data.available = false
    expect(projectCourseProgress(data).available).toBe(false)
    data.available = true; data.enrollment = null
    expect(projectCourseProgress(data)).toMatchObject({ available: true, course: null })
    data.enrollment = { course_id: 'withdrawn', active: true, budget_minutes: 20 }
    expect(projectCourseProgress(data).available).toBe(false)
  })
  it('counts only completed steps, not skipped, and next position follows existing canon', () => {
    const data = snapshot(); data.outcomes = [outcome('u1', 'read', 'completed'), outcome('u1', 'check', 'skipped'), outcome('u2', 'read', 'paused')]
    const result = projectCourseProgress(data).course!
    expect(result).toMatchObject({ totalSteps: 4, completedSteps: 1, skippedSteps: 1, completionPercent: 25, completedUnits: 0, next: { unitId: 'u2', stepId: 'read' } })
    expect(result.units[0].status).toBe('in_progress')
    expect(result.units[1].steps[0]).toMatchObject({ status: 'paused', isNext: true })
  })
  it('marks fully completed units and all-skipped units separately', () => {
    const data = snapshot(); data.outcomes = [outcome('u1', 'read', 'completed'), outcome('u1', 'check', 'completed'), outcome('u2', 'read', 'skipped'), outcome('u2', 'check', 'skipped')]
    const result = projectCourseProgress(data).course!
    expect(result).toMatchObject({ completedSteps: 2, skippedSteps: 2, completedUnits: 1, next: null })
    expect(result.units.map(unit => unit.status)).toEqual(['completed', 'skipped'])
  })
  it('reopened skipped step returns to the next path and never implies mastery', () => {
    const data = snapshot(); data.outcomes = [outcome('u1', 'read', 'paused')]
    const result = projectCourseProgress(data).course!
    expect(result.next?.stepId).toBe('read'); expect(result.completionPercent).toBe(0)
    expect(JSON.stringify(result)).not.toMatch(/mastery|mastered/)
  })
  it('completion without check evidence stays unanswered, not correct', () => {
    const data = snapshot(); data.outcomes = [outcome('u1', 'check', 'completed')]
    expect(projectCourseProgress(data).course!.units[0].check).toMatchObject({ state: 'unanswered', correct: 0, total: 1, receipts: [] })
  })
  it('uses actual check receipts even before a paused checkpoint is completed', () => {
    const data = snapshot(), row = outcome('u1', 'check', 'paused'); row.evidence = [{ itemId: 'check-u1', recordId: 'receipt' }]; data.outcomes = [row]
    const result = projectCourseProgress(data, [{ unitId: 'u1', itemId: 'check-u1', recordId: 'receipt', correct: false }])
    expect(result.course!.units[0].check).toMatchObject({ state: 'recorded', correct: 0, total: 1 })
    expect(result.course!.causes).toEqual([])
  })
  it('marks missing referenced evidence unavailable rather than converting it to wrong', () => {
    const data = snapshot(), row = outcome('u1', 'check', 'completed'); row.evidence = [{ itemId: 'check-u1', recordId: 'missing' }]; data.outcomes = [row]
    const result = projectCourseProgress(data)
    expect(result.evidenceAvailable).toBe(false)
    expect(result.course!.units[0].check.state).toBe('unavailable')
    expect(result.course!.completedSteps).toBe(1)
  })
  it('derives possible repeated cause only from wrong assisted probes in distinct units', () => {
    const data = snapshot(); data.outcomes = ['u1', 'u2'].map(unit => ({ ...outcome(unit, 'check', 'paused'), evidence: [{ itemId: `check-${unit}`, recordId: `parent-${unit}` }] }))
    const checks = ['u1', 'u2'].map(unitId => ({ unitId, itemId: `check-${unitId}`, recordId: `parent-${unitId}`, correct: false }))
    const result = projectCourseProgress(data, checks, [support('u1', 'parent-u1'), support('u2', 'parent-u2')]).course!
    expect(result.causes).toEqual([{ cause: 'vocabulary', count: 2, repeated: true, unitIds: ['u1', 'u2'], evidence: [{ unitId: 'u1', parentRecordId: 'parent-u1', recordId: 'probe-u1' }, { unitId: 'u2', parentRecordId: 'parent-u2', recordId: 'probe-u2' }] }])
    const single = projectCourseProgress(data, checks, [support('u1', 'parent-u1')]).course!.causes[0]
    expect(single).toMatchObject({ count: 1, repeated: false })
  })
  it('rejects duplicate/misbound outcomes and fabricated evidence or support parent', () => {
    const data = snapshot(); data.outcomes = [outcome('u1', 'read', 'completed'), outcome('u1', 'read', 'completed')]
    expect(() => projectCourseProgress(data)).toThrow('progress')
    data.outcomes = []
    expect(() => projectCourseProgress(data, [{ unitId: 'u1', itemId: 'check-u1', recordId: 'fake', correct: true }])).toThrow('Unbound')
    expect(() => projectCourseProgress(data, [], [support('u1', 'fake')])).toThrow('parent')
  })
  it('support unavailable does not erase completed navigation or invent a cause', () => {
    const data = snapshot(); data.outcomes = [outcome('u1', 'read', 'completed')]
    const result = projectCourseProgress(data, [], [{ unitId: 'u1', available: false, support: null }])
    expect(result).toMatchObject({ available: true, evidenceAvailable: false, course: { completedSteps: 1, causes: [] } })
  })
})
