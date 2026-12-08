// apps/web/src/app/kids/_data/__tests__/library.test.ts
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { KIDS_COURSES } from '../catalog'
import { CONTENT_WORDS } from '../content-words'
import type { KidsCurriculumState } from '../curriculum'
import { loadKidsLibrary } from '../library'
import { activityWords, isCourseReady } from '@/components/kids/contracts'

const mocks = vi.hoisted(() => ({ client: vi.fn(), from: vi.fn(), exists: vi.fn() }))
vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/server', () => ({ createClient: mocks.client }))
vi.mock('node:fs', () => ({ existsSync: mocks.exists }))
const state = (overrides: Partial<KidsCurriculumState> = {}): KidsCurriculumState => ({ status: 'course', unitId: 'sky-things', dayInUnit: 3, courseId: KIDS_COURSES[2].id, activityIndex: 2, completedCourseIds: KIDS_COURSES.slice(0, 2).map(course => course.id), quizAttemptNo: 1, ...overrides })
let safe: Set<string>
let core: Set<string>
let failed: boolean
beforeEach(() => {
  vi.stubEnv('PLAY_BUNDLES_ENABLED', '')
  vi.clearAllMocks()
  safe = new Set(Object.keys(CONTENT_WORDS)); core = new Set(safe); failed = false
  mocks.exists.mockReturnValue(true)
  mocks.client.mockResolvedValue({ from: mocks.from })
  mocks.from.mockImplementation((table: string) => ({ select: () => ({ eq: (column: string, value: unknown) => {
    expect([column, value]).toEqual(table === 'dictionary_kid_core' ? ['kid_v_level', 0] : ['kid_safe', true])
    return { in: (_column: string, words: string[]) => Promise.resolve({ error: failed ? new Error('offline') : null, data: words.filter(word => (table === 'dictionary_kid_core' ? core : safe).has(word)).map(word => ({ word, kid_safe: true })) }) }
  } }) }))
})
afterEach(() => { vi.unstubAllEnvs() })

describe('owner curriculum book shelf projection', () => {
  it('includes only completed and current books in authored order using two batched approval reads', async () => {
    const books = await loadKidsLibrary(state())
    expect(books.map(book => book.courseId)).toEqual(KIDS_COURSES.slice(0, 2).map(course => course.id))
    expect(books.every(book => Object.keys(book).sort().join(',') === 'activity,courseId,revision')).toBe(true)
    expect(mocks.client).toHaveBeenCalledOnce()
    expect(mocks.from.mock.calls).toEqual([['dictionary_kid_core'], ['shared_dictionary']])
  })
  it('deduplicates the completed current book and never includes future course IDs', async () => {
    const books = await loadKidsLibrary(state({ status: 'done_today', courseId: KIDS_COURSES[1].id }))
    expect(books.map(book => book.courseId)).toEqual(KIDS_COURSES.slice(0, 2).map(course => course.id))
  })
  it('keeps five distinct books from twenty courses with stable first-course bindings', async () => {
    const completed = state({ status: 'complete', courseId: KIDS_COURSES[19].id, completedCourseIds: KIDS_COURSES.map(course => course.id) })
    const before = JSON.stringify(completed)
    expect((await loadKidsLibrary(completed)).map(book => book.courseId)).toEqual([0, 1, 5, 10, 15].map(index => KIDS_COURSES[index].id))
    expect(JSON.stringify(completed)).toBe(before)
    expect(mocks.from).toHaveBeenCalledTimes(2)
  })
  it.each(['safe', 'core'] as const)('excludes books containing a word without current %s approval', async source => {
    const word = activityWords(KIDS_COURSES[0].activities[0])[0].word
    ;(source === 'safe' ? safe : core).delete(word)
    const expected = KIDS_COURSES.slice(0, 2).filter(course => isCourseReady(course, new Set([...safe].filter(word => core.has(word))))).map(course => course.id)
    expect((await loadKidsLibrary(state())).map(book => book.courseId)).toEqual(expected)
    expect(expected).not.toContain(KIDS_COURSES[0].id)
  })
  it('excludes a course with missing media even if its words are approved', async () => {
    const missing = KIDS_COURSES[2].activities.find(activity => activity.kind === 'book')!.pages[0].image
    expect(missing).toBeDefined()
    mocks.exists.mockImplementation((file: string) => !file.replaceAll('\\', '/').endsWith(missing))
    expect((await loadKidsLibrary(state())).map(book => book.courseId)).not.toContain(KIDS_COURSES[2].id)
  })
  it('does not expose a shelf from unavailable progress or failed dictionary reads', async () => {
    expect(await loadKidsLibrary(state({ status: 'unavailable' }))).toEqual([])
    expect(mocks.client).not.toHaveBeenCalled()
    failed = true
    expect(await loadKidsLibrary(state())).toEqual([])
  })
})
