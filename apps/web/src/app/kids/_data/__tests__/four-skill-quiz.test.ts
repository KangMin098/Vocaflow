// apps/web/src/app/kids/_data/__tests__/four-skill-quiz.test.ts
// 네 기능 유닛 퀴즈(PLAY_MOTTO_DESIGN §5.1): 계약·서버 채점·섬 1~2 발행 퀴즈 불변·시범 고정 자료.
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { QUIZ_SPEAK_PRACTICE, isQuizReady, quizAssets, type KidsUnitQuiz } from '@/components/kids/contracts'
import { STAIR_NAMES, stairLabel } from '@/lib/play-content/motto'
import { gradeKidsQuiz, isAuthoredQuizQuestion, judgeQuizResponse, quizSkillResults } from '../curriculum'
import { MOTTO_PILOT_QUIZ } from '../motto-pilot-quiz'
import { KIDS_UNIT_QUIZZES, publicKidsQuiz } from '../quiz-catalog'

const pilot = publicKidsQuiz(MOTTO_PILOT_QUIZ)
const safe = new Set(['car', 'bread', 'cake', 'milk', 'bed'])
const answer = (choices: string[]) => MOTTO_PILOT_QUIZ.questions.map((question, index) => ({ questionId: question.id, choiceWord: choices[index] }))

describe('four-skill unit quiz contract', () => {
  it('keeps islands 1–2 listen-only quizzes in the exact old public shape', () => {
    for (const quiz of KIDS_UNIT_QUIZZES) {
      const view = publicKidsQuiz(quiz)
      expect(view.questions.every(question => Object.keys(question).sort().join(',') === 'choices,id,promptAudio')).toBe(true)
      expect(quiz.questions.every(isAuthoredQuizQuestion)).toBe(true)
    }
  })

  it('projects the pilot without answers and covers all four skills', () => {
    expect(JSON.stringify(pilot)).not.toContain('"answer"')
    expect(new Set(pilot.questions.map(question => question.skill))).toEqual(new Set(['listen', 'read', 'speak', 'write']))
    expect(pilot.questions.find(question => question.skill === 'write')?.picture?.imageAlt).not.toMatch(/car/)
    expect(isQuizReady(pilot, safe)).toBe(true)
    expect(MOTTO_PILOT_QUIZ.questions.every(isAuthoredQuizQuestion)).toBe(true)
  })

  it('reuses only assets already on disk', () => {
    for (const asset of quizAssets(pilot)) expect(existsSync(join(process.cwd(), 'public', asset)), asset).toBe(true)
  })

  it('rejects a mixed quiz that does not carry all four skills', () => {
    const twoSkills: KidsUnitQuiz = { ...pilot, questions: pilot.questions.map(question => question.skill === 'speak' || question.skill === 'write' ? { ...pilot.questions[1], id: question.id } : question) }
    expect(isQuizReady(twoSkills, safe)).toBe(false)
    const unsafe = new Set([...safe].filter(word => word !== 'car'))
    expect(isQuizReady(pilot, unsafe)).toBe(false)
  })

  it('rejects authored answers a child could not produce', () => {
    const write = MOTTO_PILOT_QUIZ.questions[3]
    expect(isAuthoredQuizQuestion({ ...write, answer: 'cat' })).toBe(false)
    const speak = MOTTO_PILOT_QUIZ.questions[2]
    expect(isAuthoredQuizQuestion({ ...speak, answer: 'bed' })).toBe(false)
  })
})

describe('four-skill server grading (first response only)', () => {
  it('scores listen/read/write against the server answer and never marks speech wrong', () => {
    expect(gradeKidsQuiz(MOTTO_PILOT_QUIZ.questions, answer(['cake', 'milk', 'car', 'car', 'red bus'])).score).toBe(5)
    expect(gradeKidsQuiz(MOTTO_PILOT_QUIZ.questions, answer(['cake', 'milk', QUIZ_SPEAK_PRACTICE, 'car', 'red bus'])).score).toBe(5)
    expect(gradeKidsQuiz(MOTTO_PILOT_QUIZ.questions, answer(['milk', 'bed', QUIZ_SPEAK_PRACTICE, 'arc', 'bus red'])).score).toBe(1)
  })

  it('rejects forged responses', () => {
    for (const forged of [
      ['cake', 'milk', 'bed', 'car', 'red bus'], // speak must be the target or practice
      ['cake', 'milk', 'car', 'cars', 'red bus'], // write must use every piece once
      ['cake', 'milk', 'car', 'car', 'redbus'],
      ['cake', 'cat', 'car', 'car', 'red bus'],
    ]) expect(() => gradeKidsQuiz(MOTTO_PILOT_QUIZ.questions, answer(forged))).toThrow()
  })

  it('reports per-skill results; speech is confirmed only by the recognizer response', () => {
    const responses = answer(['cake', 'bed', QUIZ_SPEAK_PRACTICE, 'car', 'bus red'])
    expect(quizSkillResults(MOTTO_PILOT_QUIZ.questions, responses)).toEqual({
      listen: { asked: 1, correct: 1, confirmed: 0 }, read: { asked: 1, correct: 0, confirmed: 0 },
      speak: { asked: 1, correct: 1, confirmed: 0 }, write: { asked: 2, correct: 1, confirmed: 0 },
    })
    expect(judgeQuizResponse(MOTTO_PILOT_QUIZ.questions[2], 'car')).toEqual({ valid: true, correct: true, confirmed: true })
  })
})

describe('§12.1 stair names', () => {
  it('names six stairs without touching the old five growth stages', () => {
    expect(Object.values(STAIR_NAMES)).toEqual(['씨앗', '새싹', '줄기', '잎', '꽃', '열매'])
    expect(stairLabel(3)).toBe('3계단 · 줄기')
  })
})
