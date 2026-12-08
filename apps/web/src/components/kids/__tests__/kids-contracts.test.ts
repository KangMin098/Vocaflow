// apps/web/src/components/kids/__tests__/kids-contracts.test.ts
import { describe, expect, it, vi } from 'vitest'
import { courseAssets, isCourseReady, isKidsAsset, isKidsWordReady, isQuizReady, type KidsCourse, type KidsUnitQuiz, type KidsWord } from '../contracts'
import { loadKidsCourse, loadKidsUnitQuiz, selectSafeCourse, selectSafeQuiz } from '@/app/kids/_data/load-course'
import { createClient } from '@/lib/supabase/server'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/server', () => ({ createClient: vi.fn() }))
// This contract test owns its reviewed catalog, regardless of the local DB rollout flag.
vi.mock('@/app/kids/_data/bundle-server', async () => {
  const { KIDS_COURSES, KIDS_UNITS } = await import('@/app/kids/_data/catalog')
  const { KIDS_UNIT_QUIZZES } = await import('@/app/kids/_data/quiz-catalog')
  return { loadPlayCatalog: vi.fn().mockResolvedValue({ courses: KIDS_COURSES, units: KIDS_UNITS, quizzes: KIDS_UNIT_QUIZZES, islands: [] }) }
})

const audio = '/kids/media/test/audio.mp3'
const sun: KidsWord = { word: 'sun', ko: '해', kind: 'shape', value: 'sun', audio }
const moon: KidsWord = { word: 'moon', ko: '달', kind: 'shape', value: 'moon', audio }
const base = { instruction: '소리를 들어요', instructionAudio: audio }
export const course: KidsCourse = {
  id: 'synthetic-test', revision: '1', title: 'Test only', welcomeAudio: audio, completeAudio: audio,
  activities: [
    { ...base, id: 'listen', kind: 'listen', target: sun, choices: [sun, moon] },
    { ...base, id: 'trace', kind: 'trace', letter: 'S', letterAudio: audio },
    { ...base, id: 'initial', kind: 'initial', target: sun, answer: 'S', choices: [{ letter: 'M', audio }, { letter: 'S', audio }] },
    { ...base, id: 'repeat', kind: 'repeat', target: sun },
    { ...base, id: 'book', kind: 'book', pages: [{ image: '/kids/media/test/sun.svg', imageAlt: '해', audio, words: [sun], hotspots: [{ wordIndex: 0, x: 50, y: 50 }] }] },
  ],
}

describe('reviewed Kids course boundary', () => {
  it('requires every word, including distractors, to be approved', () => {
    expect(isCourseReady(course, new Set(['sun', 'moon']))).toBe(true)
    expect(isCourseReady(course, new Set(['sun']))).toBe(false)
  })
  it('rejects remote/traversal media and missing recorded instructions', () => {
    expect(isKidsAsset('//example.com/file.mp3')).toBe(false)
    expect(isKidsAsset('/kids/media/../secret.mp3')).toBe(false)
    expect(isCourseReady({ ...course, welcomeAudio: '' }, new Set(['sun', 'moon']))).toBe(false)
  })
  it('requires authored picture hotspots to point to an approved word within the image', () => {
    const invalid = structuredClone(course)
    const book = invalid.activities.find(activity => activity.kind === 'book')
    if (!book || book.kind !== 'book') throw new Error('Missing fixture')
    book.pages[0].hotspots[0].wordIndex = 9
    expect(isCourseReady(invalid, new Set(['sun', 'moon']))).toBe(false)
    book.pages[0].hotspots[0].wordIndex = 0
    book.pages[0].hotspots[0].x = 101
    expect(isCourseReady(invalid, new Set(['sun', 'moon']))).toBe(false)
  })
  it('queries kid_safe=true and still rejects an unapproved returned distractor', async () => {
    const eq = vi.fn()
    const source = { from: (table: string) => ({ select: () => ({ eq: (column: string, value: number | boolean) => { eq(table, column, value); return { in: async () => ({ data: table === 'dictionary_kid_core' ? [{ word: 'sun' }, { word: 'moon' }] : [{ word: 'sun', kid_safe: true }, { word: 'moon', kid_safe: null }], error: null }) } } }) }) }
    expect(await selectSafeCourse(source, [course])).toEqual({ course: null, reason: 'content_pending' })
    expect(eq).toHaveBeenCalledWith('shared_dictionary', 'kid_safe', true)
  })
  it('does not issue DB queries without reviewed content and fails closed on query errors', async () => {
    const source = { from: vi.fn(() => { throw new Error('unavailable') }) }
    expect(await selectSafeCourse(source, [])).toEqual({ course: null, reason: 'content_pending' })
    expect(source.from).not.toHaveBeenCalled()
    expect(await selectSafeCourse(source, [course])).toEqual({ course: null, reason: 'source_unavailable' })
  })
  it('gates atlas URLs and tile bounds and includes atlas files in required course assets', () => {
    const illustrated = structuredClone(course)
    const listen = illustrated.activities.find(activity => activity.kind === 'listen')!
    if (listen.kind !== 'listen') throw new Error('Missing listen')
    listen.target.picture = { src: '/kids/media/test/objects.webp', x: 0, y: 3, columns: 4, rows: 4 }
    expect(isCourseReady(illustrated, new Set(['sun', 'moon']))).toBe(true)
    expect(courseAssets(illustrated)).toContain('/kids/media/test/objects.webp')
    listen.target.picture.x = 4
    expect(isCourseReady(illustrated, new Set(['sun', 'moon']))).toBe(false)
    listen.target.picture.x = 0
    listen.target.picture.src = 'https://example.com/objects.webp'
    expect(isCourseReady(illustrated, new Set(['sun', 'moon']))).toBe(false)
  })
  it('does not display an unknown object as the generic Figure box when its art is missing', () => {
    const cat: KidsWord = { word: 'cat', ko: '고양이', kind: 'shape', value: 'cat', audio }
    expect(isKidsWordReady(cat, new Set(['cat']))).toBe(false)
    expect(isKidsWordReady({ ...cat, picture: { src: '/kids/media/test/objects.webp', x: 2, y: 2, columns: 4, rows: 4 } }, new Set(['cat']))).toBe(true)
  })
  it('requires all five quiz questions and every distractor approval, never leaking server answers', async () => {
    const quiz = { id: 'test-quiz', unitId: 'test-unit', revision: '1', questions: Array.from({ length: 5 }, (_, index) => ({ id: `q-${index}`, promptAudio: audio, choices: [sun, moon], answer: 'sun' })) }
    expect(isQuizReady(quiz, new Set(['sun']))).toBe(false)
    expect(isQuizReady({ ...quiz, questions: quiz.questions.slice(1) }, new Set(['sun', 'moon']))).toBe(false)
    const eq = vi.fn()
    const source = { from: (table: string) => ({ select: () => ({ eq: (column: string, value: number | boolean) => { eq(table, column, value); return { in: async () => ({ data: table === 'dictionary_kid_core' ? [{ word: 'sun' }, { word: 'moon' }] : [{ word: 'sun', kid_safe: true }, { word: 'moon', kid_safe: true }], error: null }) } } }) }) }
    const result = await selectSafeQuiz(source, quiz)
    expect(result.reason).toBe('ready')
    expect(result.quiz?.questions.every(question => !('answer' in question))).toBe(true)
    expect(eq).toHaveBeenCalledWith('shared_dictionary', 'kid_safe', true)
    const unavailable = { from: vi.fn(() => { throw new Error('unavailable') }) }
    expect(await selectSafeQuiz(unavailable, quiz)).toEqual({ quiz: null, reason: 'source_unavailable' })
  })
  it('fails closed when a quiz query returns a NULL-approved distractor despite its filter', async () => {
    const quiz: KidsUnitQuiz = { id: 'test-quiz', unitId: 'test-unit', revision: '1', questions: Array.from({ length: 5 }, (_, index) => ({ id: `q-${index}`, promptAudio: audio, choices: [sun, moon] })) }
    const source = { from: (table: string) => ({ select: () => ({ eq: () => ({ in: async () => ({ data: table === 'dictionary_kid_core' ? [{ word: 'sun' }, { word: 'moon' }] : [{ word: 'sun', kid_safe: true }, { word: 'moon', kid_safe: null }], error: null }) }) }) }) }
    expect(await selectSafeQuiz(source, quiz)).toEqual({ quiz: null, reason: 'content_pending' })
  })
  it('does not fall back to another course or quiz for unknown or empty selected IDs', async () => {
    vi.mocked(createClient).mockClear()
    expect(await loadKidsCourse('unknown-course')).toEqual({ course: null, reason: 'content_pending' })
    expect(await loadKidsCourse('')).toEqual({ course: null, reason: 'content_pending' })
    expect(await loadKidsUnitQuiz('unknown-unit')).toEqual({ quiz: null, reason: 'content_pending' })
    expect(createClient).not.toHaveBeenCalled()
  })
})
