// apps/web/src/app/kids/_data/__tests__/catalog.test.ts
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { activityWords, courseAssets, isCourseReady, isQuizReady, quizAssets } from '@/components/kids/contracts'
import { KIDS_COURSES, KIDS_UNITS } from '../catalog'
import { CONTENT_WORDS } from '../content-words'
import { KIDS_UNIT_QUIZZES, publicKidsQuiz } from '../quiz-catalog'

vi.mock('server-only', () => ({}))

describe('published Kids content', () => {
  it('ships reviewed source words, all five activities and nonempty prerecorded media', () => {
    const manifest = JSON.parse(readFileSync(join(process.cwd(), '../../scripts/kids/sun-moon/media.json'), 'utf8'))
    const safeWords = new Set<string>(manifest.wordReviews.filter((word: { kid_safe: boolean }) => word.kid_safe).map((word: { word: string }) => word.word))
    expect(KIDS_COURSES.length).toBeGreaterThan(0)
    // Existing released course has its own approved manifest. New authored courses still
    // require live dictionary approval and media generation; this is not publication proof.
    for (const course of KIDS_COURSES.filter(course => course.id === 'sun-moon-v0-01')) {
      expect(isCourseReady(course, safeWords)).toBe(true)
      for (const asset of courseAssets(course)) {
        const file = join(process.cwd(), 'public', asset)
        expect(existsSync(file), asset).toBe(true)
        const bytes = readFileSync(file)
        expect(bytes.length).toBeGreaterThan(1000)
        if (asset.endsWith('.wav')) {
          expect(bytes.subarray(0, 4).toString()).toBe('RIFF')
          expect(bytes.subarray(8, 12).toString()).toBe('WAVE')
          expect(manifest.clips.some((clip: { id: string; text: string }) => asset.endsWith(`/${clip.id}.wav`) && clip.text.length > 0)).toBe(true)
        }
      }
    }
  })

  it('preserves the first course identity, five activity IDs and its released media', () => {
    expect(KIDS_COURSES[0].id).toBe('sun-moon-v0-01')
    expect(KIDS_COURSES[0].revision).toBe('1')
    expect(KIDS_COURSES[0].activities.map(activity => activity.id)).toEqual(['listen-sun', 'trace-s', 'initial-s', 'repeat-sun', 'book-sky'])
    expect(courseAssets(KIDS_COURSES[0]).every(asset => asset.startsWith('/kids/media/sun-moon/'))).toBe(true)
  })

  it('authors exactly four five-day units with at least ten actual words each and 33 overall', () => {
    expect(KIDS_UNITS).toHaveLength(4)
    expect(KIDS_COURSES).toHaveLength(20)
    expect(new Set(KIDS_COURSES.map(course => course.id)).size).toBe(20)
    expect(Object.keys(CONTENT_WORDS)).toHaveLength(33)
    const allWords = new Set<string>()
    for (const unit of KIDS_UNITS) {
      expect(unit.courseIds).toHaveLength(5)
      const courses = KIDS_COURSES.filter(course => course.unitId === unit.id)
      expect(courses.map(course => course.id)).toEqual(unit.courseIds)
      expect(courses.map(course => course.dayInUnit)).toEqual([1, 2, 3, 4, 5])
      const actualWords = new Set(courses.flatMap(course => course.activities.flatMap(activityWords).map(word => word.word)))
      expect(actualWords.size).toBeGreaterThanOrEqual(10)
      expect([...actualWords].sort()).toEqual([...unit.wordIds].sort())
      actualWords.forEach(word => allWords.add(word))
    }
    expect([...allWords].sort()).toEqual(Object.keys(CONTENT_WORDS).sort())
  })

  it('keeps five distinct listening targets, first-letter targets and traces within every unit', () => {
    for (const unit of KIDS_UNITS) {
      const courses = KIDS_COURSES.filter(course => course.unitId === unit.id)
      const targets = courses.map(course => course.activities.find(activity => activity.kind === 'listen')!)
      const initials = courses.map(course => course.activities.find(activity => activity.kind === 'initial')!)
      const traces = courses.map(course => course.activities.find(activity => activity.kind === 'trace')!)
      expect(new Set(targets.map(activity => activity.kind === 'listen' && activity.target.word)).size).toBe(5)
      expect(new Set(initials.map(activity => activity.kind === 'initial' && activity.answer)).size).toBe(5)
      expect(new Set(traces.map(activity => activity.kind === 'trace' && activity.letter)).size).toBe(5)
      expect(new Set(targets.map(activity => activity.kind === 'listen' && activity.choices.map(word => word.word).sort().join('/'))).size).toBe(5)
    }
  })

  it('validates all authored structures with an explicit test-only approved set and rejects missing approval', () => {
    const testOnlyApproved = new Set(Object.keys(CONTENT_WORDS))
    for (const course of KIDS_COURSES) {
      expect(isCourseReady(course, testOnlyApproved), course.id).toBe(true)
      expect(course.activities.map(activity => activity.kind)).toEqual(['listen', 'trace', 'initial', 'repeat', 'book'])
      const word = activityWords(course.activities[0])[0].word
      expect(isCourseReady(course, new Set([...testOnlyApproved].filter(candidate => candidate !== word)))).toBe(false)
    }
    for (const course of KIDS_COURSES.slice(1)) expect(isCourseReady(course, new Set(['sun', 'moon']))).toBe(false)
  })

  it('pairs exact word artwork with five book pages rather than relying on generated scene counts', () => {
    for (const course of KIDS_COURSES.slice(1)) {
      const book = course.activities.find(activity => activity.kind === 'book')!
      if (book.kind !== 'book') throw new Error('Missing book')
      expect(book.pages).toHaveLength(5)
      for (const page of book.pages) {
        expect(page.wordArt).toBe(true)
        expect(page.words).toHaveLength(2)
        expect(page.hotspots).toEqual([{ wordIndex: 0, x: 25, y: 50 }, { wordIndex: 1, x: 75, y: 50 }])
      }
    }
  })

  it('authors five server-answered checks per unit with distinct voice/art and strips answers publicly', () => {
    const testOnlyApproved = new Set(Object.keys(CONTENT_WORDS))
    expect(KIDS_UNIT_QUIZZES).toHaveLength(4)
    for (const quiz of KIDS_UNIT_QUIZZES) {
      const unit = KIDS_UNITS.find(candidate => candidate.id === quiz.unitId)!
      expect(quiz.id).toBe(unit.quizId)
      expect(quiz.questions).toHaveLength(5)
      expect(isQuizReady(quiz, testOnlyApproved)).toBe(true)
      for (const [questionIndex, question] of quiz.questions.entries()) {
        expect(question.choices.filter(choice => choice.word === question.answer)).toHaveLength(1)
        expect(question.promptAudio).toBe(`/kids/media/curriculum/quiz-${quiz.unitId}-check-${questionIndex + 1}.wav`)
        for (const choice of question.choices) {
          expect(unit.wordIds).toContain(choice.word)
          expect(choice.audio).not.toContain('/quiz-')
          if (choice.picture) expect(choice.picture.src).toContain('/quiz-objects.webp')
        }
      }
      expect(publicKidsQuiz(quiz).questions.every(question => !('answer' in question))).toBe(true)
      expect(quizAssets(quiz)).toContain(`/kids/media/curriculum/quiz-${quiz.unitId}-check-1.wav`)
    }
  })
})
