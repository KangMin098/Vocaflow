// apps/web/src/app/kids/_data/__tests__/curriculum.test.ts
import { describe, expect, it } from 'vitest'
import { KIDS_UNITS } from '../catalog'
import { gradeKidsQuiz, kstDate, projectCurriculum, type CurriculumProgress, type CurriculumQuizReceipt } from '../curriculum'

const courses = KIDS_UNITS.flatMap(unit => unit.courseIds)
const now = new Date('2026-12-07T06:00:00Z')
function completed(count: number): CurriculumProgress[] {
  return courses.slice(0, count).map((course_id, ordinal) => ({ course_id, ordinal, revision: '1', activity_index: 5, completed_at: new Date(Date.UTC(2026, 10, ordinal + 1)).toISOString() }))
}
function quiz(unit = 0, score = 4, overrides: Partial<CurriculumQuizReceipt> = {}): CurriculumQuizReceipt {
  return { id: `receipt-${unit}`, unit_id: KIDS_UNITS[unit].id, revision: '1', attempt_no: 1, answers: [], score, assisted: false, submitted_at: '2026-12-01T00:00:00Z', support_answers: [], support_completed_at: null, ...overrides }
}

describe('Kids curriculum receipt projection', () => {
  it('starts the preserved original course regardless of elapsed days', () => {
    expect(projectCurriculum(KIDS_UNITS, [], [], now)).toMatchObject({ status: 'course', courseId: 'sun-moon-v0-01', dayInUnit: 1, activityIndex: 0 })
    expect(projectCurriculum(KIDS_UNITS, [], [], new Date('2027-12-07T00:00:00Z')).courseId).toBe('sun-moon-v0-01')
  })
  it('resumes the same activity after a long absence without backlog', () => {
    const progress = [...completed(1), { course_id: courses[1], ordinal: 1, revision: '1', activity_index: 3, completed_at: null }]
    expect(projectCurriculum(KIDS_UNITS, progress, [], now)).toMatchObject({ status: 'course', dayInUnit: 2, activityIndex: 3 })
  })
  it('uses KST midnight, keeping a completed day closed until then', () => {
    const progress = completed(1)
    progress[0].completed_at = '2026-12-07T14:59:00Z'
    expect(kstDate('2026-12-07T14:59:59Z')).toBe('2026-12-07')
    expect(kstDate('2026-12-07T15:00:00Z')).toBe('2026-12-08')
    expect(projectCurriculum(KIDS_UNITS, progress, [], new Date('2026-12-07T14:59:59Z')).status).toBe('done_today')
    expect(projectCurriculum(KIDS_UNITS, progress, [], new Date('2026-12-07T15:00:00Z'))).toMatchObject({ status: 'course', courseId: courses[1] })
  })
  it('opens the five-response quiz after day five, even that same day', () => {
    const progress = completed(5); progress[4].completed_at = now.toISOString()
    expect(projectCurriculum(KIDS_UNITS, progress, [], now)).toMatchObject({ status: 'quiz', quizAttemptNo: 1 })
  })
  it('requires support after 3/5 and makes retry explicitly assisted', () => {
    const first = quiz(0, 3)
    expect(projectCurriculum(KIDS_UNITS, completed(5), [first], now)).toMatchObject({ status: 'support', lastQuiz: { assisted: false } })
    first.support_completed_at = '2026-12-06T00:00:00Z'
    expect(projectCurriculum(KIDS_UNITS, completed(5), [first], now)).toMatchObject({ status: 'quiz', quizAttemptNo: 2 })
    const retry = quiz(0, 4, { attempt_no: 2, assisted: true })
    expect(projectCurriculum(KIDS_UNITS, completed(5), [first, retry], now)).toMatchObject({ status: 'course', courseId: courses[5] })
    expect(first.score).toBe(3); expect(first.assisted).toBe(false)
  })
  it('does not unlock a second daily course on quiz pass', () => {
    const progress = completed(5); progress[4].completed_at = now.toISOString()
    expect(projectCurriculum(KIDS_UNITS, progress, [quiz()], now)).toMatchObject({ status: 'done_today', courseId: courses[4] })
  })
  it('requires all four quiz passes to finish twenty days', () => {
    expect(projectCurriculum(KIDS_UNITS, completed(20), [quiz(0), quiz(1), quiz(2)], now)).toMatchObject({ status: 'quiz', unitId: KIDS_UNITS[3].id })
    expect(projectCurriculum(KIDS_UNITS, completed(20), [quiz(0), quiz(1), quiz(2), quiz(3)], now).status).toBe('complete')
  })
  it('rejects missing, forged or independent retry evidence', () => {
    expect(() => projectCurriculum(KIDS_UNITS, completed(6), [], now)).toThrow('before quiz')
    expect(() => projectCurriculum(KIDS_UNITS, [], [quiz()], now)).toThrow('before courses')
    expect(() => projectCurriculum(KIDS_UNITS, completed(5), [quiz(0, 3), quiz(0, 4, { attempt_no: 2, assisted: false })], now)).toThrow('sequence')
    expect(() => projectCurriculum(KIDS_UNITS, [{ ...completed(1)[0], ordinal: 2 }], [], now)).toThrow('receipt')
  })
})

describe('server quiz grading', () => {
  const questions = Array.from({ length: 5 }, (_, i) => ({ id: `q${i}`, answer: 'sun', choices: [{ word: 'sun' }, { word: 'moon' }] }))
  const answers = questions.map(q => ({ questionId: q.id, choiceWord: 'sun' }))
  it('grades only authored keys and preserves raw answers', () => {
    expect(gradeKidsQuiz(questions, answers)).toEqual({ score: 5, answers })
    expect(gradeKidsQuiz(questions, answers.map((answer, index) => ({ ...answer, choiceWord: index < 2 ? 'moon' : 'sun' }))).score).toBe(3)
  })
  it('rejects missing, reordered, unknown and caller-graded responses', () => {
    for (const input of [answers.slice(1), [...answers].reverse(), answers.map(a => ({ ...a, choiceWord: 'cat' })), answers.map(a => ({ ...a, correct: true }))]) expect(() => gradeKidsQuiz(questions, input)).toThrow()
  })
})
