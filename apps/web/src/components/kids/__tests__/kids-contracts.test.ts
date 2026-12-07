// apps/web/src/components/kids/__tests__/kids-contracts.test.ts
import { describe, expect, it, vi } from 'vitest'
import { isCourseReady, isKidsAsset, type KidsCourse, type KidsWord } from '../contracts'
import { selectSafeCourse } from '@/app/kids/_data/load-course'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/server', () => ({ createClient: vi.fn() }))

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
})
