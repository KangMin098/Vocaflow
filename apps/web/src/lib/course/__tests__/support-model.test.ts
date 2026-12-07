// apps/web/src/lib/course/__tests__/support-model.test.ts
import { describe, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
import { nextSupportStage, supportCauses, supportStages, type SupportReceipt } from '../support-model'
import { getSupportLesson } from '../support-lessons'

const receipt = (stage: SupportReceipt['stage'], correct: boolean): SupportReceipt => ({ stage, correct, answer: { choice: 0 }, recordId: stage })

describe('unit support routes only observed difficulties', () => {
  it('starts with two short probes and does not infer a cause without an answer', () => {
    expect(nextSupportStage([])).toBe('vocabulary')
    expect(supportCauses([])).toEqual([])
    expect(nextSupportStage([receipt('vocabulary', true)])).toBe('structure')
  })
  it('adds only vocabulary practice when structure is answered correctly', () => {
    const answers = [receipt('vocabulary', false), receipt('structure', true)]
    expect(supportStages(answers)).toEqual(['vocabulary', 'structure', 'practice-vocabulary', 'transfer'])
    expect(nextSupportStage(answers)).toBe('practice-vocabulary')
  })
  it('adds the grammar mini only when the structure probe is wrong', () => {
    const answers = [receipt('vocabulary', true), receipt('structure', false)]
    expect(supportCauses(answers)).toEqual(['structure'])
    expect(nextSupportStage(answers)).toBe('practice-structure')
  })
  it('keeps both observations when both need practice, without requiring a passing score', () => {
    const answers = [receipt('vocabulary', false), receipt('structure', false), receipt('practice-vocabulary', false)]
    expect(nextSupportStage(answers)).toBe('practice-structure')
    answers.push(receipt('practice-structure', false))
    expect(nextSupportStage(answers)).toBe('transfer')
    answers.push(receipt('transfer', false))
    expect(nextSupportStage(answers)).toBe('complete')
  })
  it('does not prescribe word/grammar practice when both probes succeed', () => {
    const answers = [receipt('vocabulary', true), receipt('structure', true)]
    expect(supportStages(answers)).toEqual(['vocabulary', 'structure', 'transfer'])
    expect(nextSupportStage(answers)).toBe('transfer')
  })
})

describe('reviewed unit support authoring', () => {
  for (const [course, unit] of [
    ['reading-2-study-method-v1', 'study-method'],
    ['reading-4-ecological-succession-v1', 'ecological-succession'],
    ['reading-5-controlled-failure-v1', 'controlled-failure'],
  ]) it(`binds ${course} to prepared choices, source and a different transfer article`, () => {
    const lesson = getSupportLesson(course, unit)!
    expect(lesson).not.toBeNull()
    expect(lesson.transfer.articleId).not.toBe(lesson.sourceArticleId)
    expect(lesson.transfer.itemId).not.toBe(lesson.checkItemId)
    for (const exercise of [...Object.values(lesson.probes), ...Object.values(lesson.practices)]) {
      expect(exercise.choices).toHaveLength(2)
      expect(exercise.answer).toBeGreaterThanOrEqual(0)
      expect(exercise.answer).toBeLessThan(exercise.choices.length)
      expect(exercise.sentence).toContain(exercise.focus)
      expect(exercise.explanation.length).toBeGreaterThan(20)
    }
    expect(lesson.mini.parts).toHaveLength(3)
  })
  it('does not offer unprepared support for another course or unit', () => {
    expect(getSupportLesson('reading-2-study-method-v1', 'unknown')).toBeNull()
    expect(getSupportLesson('unknown', 'study-method')).toBeNull()
  })
})
