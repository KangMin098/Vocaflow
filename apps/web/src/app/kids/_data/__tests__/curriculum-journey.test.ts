// apps/web/src/app/kids/_data/__tests__/curriculum-journey.test.ts
import { describe, expect, it, vi } from 'vitest'
import { KIDS_COURSES, KIDS_UNITS } from '../catalog'
import { gradeKidsQuiz, projectCurriculum, type CurriculumProgress, type CurriculumQuizReceipt, type QuizAnswer } from '../curriculum'
import { KIDS_UNIT_QUIZZES } from '../quiz-catalog'

vi.mock('server-only', () => ({}))

// Simulate a fresh server read, not component state or a live database write.
const reload = <T,>(value: T): T => JSON.parse(JSON.stringify(value))
const day = 24 * 60 * 60 * 1000
const firstDay = Date.parse('2026-12-07T03:00:00Z')
const answered = (unitIndex: number, score: number): QuizAnswer[] => KIDS_UNIT_QUIZZES[unitIndex].questions.map((question, index) => ({
  questionId: question.id,
  choiceWord: index < score ? question.answer : question.choices.find(choice => choice.word !== question.answer)!.word,
}))

describe('everyEn Play complete authored curriculum', () => {
  it.each(['independent', 'supported retries'] as const)('reconstructs all 100 activity cursors and four unit checks: %s', mode => {
    const progress: CurriculumProgress[] = []
    const receipts: CurriculumQuizReceipt[] = []
    let now = new Date(firstDay)
    const read = () => projectCurriculum(KIDS_UNITS, reload(progress), reload(receipts), now)
    const originalScores: number[] = []

    for (const [ordinal, course] of KIDS_COURSES.entries()) {
      const unitIndex = Math.floor(ordinal / 5)
      expect(read()).toMatchObject({ status: 'course', courseId: course.id, activityIndex: 0, dayInUnit: ordinal % 5 + 1 })
      const row: CurriculumProgress = { course_id: course.id, revision: course.revision, ordinal, activity_index: 0, completed_at: null }
      progress.push(row)
      for (let cursor = 0; cursor < course.activities.length; cursor++) {
        row.activity_index = cursor
        expect(read()).toMatchObject({ status: 'course', courseId: course.id, activityIndex: cursor })
        // A long absence at every cursor must neither skip an activity nor accrue days.
        const afterAbsence = projectCurriculum(KIDS_UNITS, reload(progress), reload(receipts), new Date(now.getTime() + 21 * day))
        expect(afterAbsence).toEqual(read())
        expect(afterAbsence.completedCourseIds).toHaveLength(ordinal)
      }
      row.activity_index = 5
      row.completed_at = now.toISOString()

      if (ordinal % 5 === 4) {
        const quiz = KIDS_UNIT_QUIZZES[unitIndex]
        expect(read()).toMatchObject({ status: 'quiz', unitId: quiz.unitId, quizAttemptNo: 1 })
        const scores = mode === 'independent' ? [4] : [3, 2, 4]
        for (const [attemptIndex, score] of scores.entries()) {
          expect(read()).toMatchObject({ status: 'quiz', quizAttemptNo: attemptIndex + 1 })
          const graded = gradeKidsQuiz(quiz.questions, answered(unitIndex, score))
          const receipt: CurriculumQuizReceipt = {
            id: `${quiz.id}-${attemptIndex + 1}`, unit_id: quiz.unitId, revision: quiz.revision,
            attempt_no: attemptIndex + 1, ...graded, assisted: attemptIndex > 0,
            submitted_at: now.toISOString(), support_answers: [], support_completed_at: null,
          }
          receipts.push(receipt)
          originalScores.push(score)
          if (score < 4) {
            for (let cursor = 0; cursor < 5; cursor++) {
              expect(read()).toMatchObject({ status: 'support', supportIndex: cursor, lastQuiz: { score, assisted: attemptIndex > 0 } })
              receipt.support_answers.push(answered(unitIndex, 5)[cursor])
            }
            receipt.support_completed_at = now.toISOString()
            expect(read()).toMatchObject({ status: 'quiz', quizAttemptNo: attemptIndex + 2 })
            expect(receipt.score).toBe(score)
          }
        }
      }

      if (ordinal < 19) {
        expect(read()).toMatchObject({ status: 'done_today', courseId: course.id, activityIndex: 5 })
        // Completing a unit quiz does not grant another course before KST midnight.
        const date = now.toISOString().slice(0, 10)
        expect(projectCurriculum(KIDS_UNITS, progress, receipts, new Date(`${date}T14:59:59.999Z`)).status).toBe('done_today')
        expect(projectCurriculum(KIDS_UNITS, progress, receipts, new Date(`${date}T15:00:00.000Z`))).toMatchObject({ status: 'course', courseId: KIDS_COURSES[ordinal + 1].id, activityIndex: 0 })
        now = new Date(now.getTime() + (ordinal % 3 === 0 ? 8 : 1) * day)
      }
    }
    expect(read()).toMatchObject({ status: 'complete', activityIndex: 5, completedCourseIds: KIDS_COURSES.map(course => course.id) })
    expect(receipts.map(receipt => receipt.score)).toEqual(originalScores)
    expect(receipts.filter(receipt => !receipt.assisted)).toHaveLength(4)
    expect(progress).toHaveLength(20)
    expect(projectCurriculum(KIDS_UNITS, reload(progress), reload(receipts), new Date('2030-01-01T00:00:00Z'))).toEqual(read())
  })
})

describe.each(KIDS_UNIT_QUIZZES)('authored server grading: $id', quiz => {
  it('grades every three-choice combination without changing raw answers or authored keys', () => {
    const original = reload(quiz)
    let combinations: QuizAnswer[][] = [[]]
    for (const question of quiz.questions) {
      expect(question.choices).toHaveLength(3)
      combinations = combinations.flatMap(prefix => question.choices.map(choice => [...prefix, { questionId: question.id, choiceWord: choice.word }]))
    }
    const distribution = [0, 0, 0, 0, 0, 0]
    for (const answers of combinations) {
      const snapshot = reload(answers)
      const expected = answers.reduce((score, answer, index) => score + Number(answer.choiceWord === quiz.questions[index].answer), 0)
      const graded = gradeKidsQuiz(quiz.questions, answers)
      expect(graded).toEqual({ answers: snapshot, score: expected })
      expect(answers).toEqual(snapshot)
      distribution[graded.score]++
    }
    expect(combinations).toHaveLength(243)
    expect(distribution).toEqual([32, 80, 80, 40, 10, 1])
    expect(quiz).toEqual(original)
  })

  it('rejects a different unit, repeated IDs and client-supplied grading fields', () => {
    const unitIndex = KIDS_UNIT_QUIZZES.indexOf(quiz)
    const valid = answered(unitIndex, 5)
    const invalid = [
      answered((unitIndex + 1) % 4, 5),
      valid.map(() => valid[0]),
      valid.map(answer => ({ ...answer, score: 5 })),
      valid.map(answer => ({ ...answer, assisted: false })),
      valid.map(answer => ({ ...answer, choiceWord: '__unknown__' })),
    ]
    for (const input of invalid) expect(() => gradeKidsQuiz(quiz.questions, input)).toThrow()
  })
})
