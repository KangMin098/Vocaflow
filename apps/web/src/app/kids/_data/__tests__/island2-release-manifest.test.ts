// apps/web/src/app/kids/_data/__tests__/island2-release-manifest.test.ts
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { activityWords, isCourseReady, isQuizReady, type KidsCourse, type KidsUnitQuiz } from '@/components/kids/contracts'

type Word = { word: string }
type Letter = { letter: string }
type Activity = {
  id: string; kind: string; answer?: string; letter?: string; index?: number
  target?: Word; choices?: (Word | Letter)[]; sequence?: Word[]; tiles?: Letter[]
  words?: Word[]; shown?: number[]; pair?: Word[]; rule?: string
}
type Manifest = {
  units: { id: string; courseIds: string[]; quizId: string }[]
  courses: { id: string; unitId: string; dayInUnit: number; activities: Activity[] }[]
  quizzes: { id: string; unitId: string; questions: { answer: string; choices: Word[] }[] }[]
}
const bytes = readFileSync(resolve(process.cwd(), '../../scripts/play/bundle/dev-channel/letter-island-release.manifest.json'))
const manifest = JSON.parse(bytes.toString('utf8')) as Manifest
const units = manifest.units.filter(unit => unit.id.startsWith('i2-'))
const courses = manifest.courses.filter(course => course.id.startsWith('i2-'))
const activities = courses.flatMap(course => course.activities)
const norm = (value: string | undefined) => (value ?? '').trim().toLowerCase()
const choicesOf = (activity: Activity) => (activity.choices ?? []).map(choice => norm('word' in choice ? choice.word : choice.letter))

describe('island 2 candidate manifest', () => {
  it('checks the exact candidate and the 30 unit course and quiz references', () => {
    expect(createHash('sha256').update(bytes).digest('hex')).toBe('5d39eacb9503dd96d4e13325a93234eca52e0fffa89e70a823ad9e28f561e815')
    expect(units).toHaveLength(30)
    expect(courses).toHaveLength(150)
    expect(activities).toHaveLength(900)
    expect(new Set(activities.map(activity => activity.id)).size).toBe(900)
    for (const unit of units) {
      expect(unit.courseIds).toHaveLength(5)
      unit.courseIds.forEach((id, index) => {
        const matches = courses.filter(course => course.id === id)
        expect(matches, id).toHaveLength(1)
        expect(matches[0]).toMatchObject({ unitId: unit.id, dayInUnit: index + 1 })
        expect(matches[0].activities, id).toHaveLength(6)
      })
      const quizzes = manifest.quizzes.filter(quiz => quiz.id === unit.quizId)
      expect(quizzes, unit.id).toHaveLength(1)
      expect(quizzes[0].unitId).toBe(unit.id)
      expect(quizzes[0].questions, unit.id).toHaveLength(5)
      for (const question of quizzes[0].questions) {
        const options = question.choices.map(choice => norm(choice.word))
        expect(new Set(options).size).toBe(options.length)
        expect(options.filter(option => option === norm(question.answer))).toHaveLength(1)
      }
    }
  })

  it('checks selection answers, spelling and sequence choices', () => {
    for (const activity of activities) {
      const options = choicesOf(activity)
      expect(new Set(options).size, activity.id).toBe(options.length)
      if (['listen', 'listen-find', 'word-find', 'read-pick'].includes(activity.kind)) {
        expect(options.filter(option => option === norm(activity.target?.word)), activity.id).toHaveLength(1)
      }
      if (['initial', 'final', 'case-match', 'missing-letter', 'rhyme-match', 'odd-one-out'].includes(activity.kind)) {
        expect(options.filter(option => option === norm(activity.answer)), activity.id).toHaveLength(1)
      }
      const word = norm(activity.target?.word)
      if (activity.kind === 'initial') expect(norm(activity.answer), activity.id).toBe(word[0])
      if (activity.kind === 'final') expect(norm(activity.answer), activity.id).toBe(word.at(-1))
      if (activity.kind === 'case-match') expect(norm(activity.answer), activity.id).toBe(norm(activity.letter))
      if (activity.kind === 'missing-letter') expect(norm(activity.answer), activity.id).toBe(word[activity.index!])
      if (activity.kind === 'letter-tiles') {
        expect((activity.tiles ?? []).map(tile => norm(tile.letter)).sort().join(''), activity.id).toBe([...word].sort().join(''))
      }
      if (activity.sequence) {
        const sequence = activity.sequence.map(item => norm(item.word))
        expect(new Set(sequence).size, activity.id).toBe(sequence.length)
        for (const item of sequence) expect(options.filter(option => option === item), activity.id).toHaveLength(1)
      }
      if (activity.kind === 'sound-compare') expect(activity.pair, activity.id).toHaveLength(2)
      if (activity.kind === 'read-match') {
        const words = (activity.words ?? []).map(item => norm(item.word))
        expect(new Set(words).size, activity.id).toBe(words.length)
        expect([...(activity.shown ?? [])].sort((a, b) => a - b), activity.id).toEqual(words.map((_, index) => index))
      }
    }
  })

  it('checks the initial and short-vowel rhyme tasks in this candidate', () => {
    for (const activity of activities) {
      if (activity.kind === 'rhyme-match') {
        const ending = norm(activity.target?.word).slice(-2)
        expect(choicesOf(activity).filter(option => option.endsWith(ending)), activity.id).toEqual([norm(activity.answer)])
      }
      if (activity.kind === 'odd-one-out') {
        const options = choicesOf(activity)
        const key = (option: string) => activity.rule === 'initial' ? option[0] : option.slice(-2)
        const unique = options.filter(option => options.filter(other => key(other) === key(option)).length === 1)
        expect(unique, activity.id).toEqual([norm(activity.answer)])
      }
    }
  })

  it('passes the application course and quiz readiness contracts', () => {
    const candidateCourses = courses as unknown as KidsCourse[]
    const candidateQuizzes = manifest.quizzes.filter(quiz => quiz.unitId.startsWith('i2-')) as unknown as KidsUnitQuiz[]
    const safeWords = new Set(candidateCourses.flatMap(course => course.activities.flatMap(activityWords).map(word => word.word)))
    for (const quiz of candidateQuizzes) for (const question of quiz.questions) for (const word of question.choices) safeWords.add(word.word)
    for (const course of candidateCourses) expect(isCourseReady(course, safeWords), course.id).toBe(true)
    for (const quiz of candidateQuizzes) expect(isQuizReady(quiz, safeWords), quiz.id).toBe(true)
  })
})
