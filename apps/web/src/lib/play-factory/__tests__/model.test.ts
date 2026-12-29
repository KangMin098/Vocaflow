// apps/web/src/lib/play-factory/__tests__/model.test.ts
import { describe, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
import { KIDS_UNITS, KIDS_COURSES } from '@/app/kids/_data/catalog'
import { KIDS_UNIT_QUIZZES } from '@/app/kids/_data/quiz-catalog'
import { assemblePlayUnit, appendFactoryUnit, gatePlayWords, parsePlayUnitSpec, validateFactoryReview, factoryAssets, PLAY_ISLAND_TITLES, playIslandTitle, type PlayUnitSpec } from '../model'
import { CURRICULUM_ISLANDS } from '@/lib/play-content/curriculum-plan'
import { validatePlayBundle } from '@/app/kids/_data/bundles'
const source = { units: KIDS_UNITS, courses: KIDS_COURSES, quizzes: KIDS_UNIT_QUIZZES }
const spec: PlayUnitSpec = { id: 'sky-review', title: '다시 만난 하늘', islandId: 'sound-island', levelId: 'sound-level-1', levelOrder: 1, vLevel: 0, sourceUnitId: 'sky-things', words: [...KIDS_UNITS[0].wordIds] }
describe('Play factory authored assembly', () => {
  it('gives each island its own title from the curriculum plan (island 1 stays 소리 섬)', () => {
    expect(Object.fromEntries(CURRICULUM_ISLANDS.map(i => [i.id, i.title]))).toEqual(PLAY_ISLAND_TITLES)
    expect(assemblePlayUnit(spec, source).islands[0].title).toBe('소리 섬')
    expect(assemblePlayUnit({ ...spec, islandId: 'letter-island', levelId: 'letter-level-1' }, source).islands[0].title).toBe('글자 섬')
    expect(assemblePlayUnit({ ...spec, islandId: 'phonics-island', levelId: 'phonics-level-1' }, source).islands[0].title).toBe('파닉스 섬')
    expect(playIslandTitle('toString')).toBe('소리 섬')
    expect(playIslandTitle('unplanned-island')).toBe('소리 섬')
  })
  it('assembles five complete days and one server-answer quiz deterministically', () => {
    const result = assemblePlayUnit(spec, source)
    expect(result).toEqual(assemblePlayUnit(spec, source))
    expect(result.courses).toHaveLength(5)
    expect(result.quizzes[0].questions).toHaveLength(5)
    expect(result.courses.flatMap(c => c.activities)).toHaveLength(25)
    expect(validatePlayBundle(result)).toBe(result)
    expect(source.courses[0].id).toBe('sun-moon-v0-01')
    expect(factoryAssets(result).every(a => a.startsWith('/kids/media/'))).toBe(true)
  })
  it.each([null, {}, { ...spec, vLevel: 1 }, { ...spec, words: ['sun', 'sun'] }, { ...spec, id: '../evil' }, { ...spec, levelOrder: 0 }, { ...spec, words: ['Sun', 'moon'] }, { ...spec, title: '' }, { ...spec, dayPlans: [] }])('rejects invalid specs %#', value => expect(() => parsePlayUnitSpec(value)).toThrow())
  it('carries an approved open video source ref through assembly into a valid bundle', () => {
    const id = '3f2b6c1e-8a4d-4e2f-9b1a-0c5d7e9f1a2b'
    const linked = { ...spec, sourceRefs: [{ kind: 'open_video' as const, id }] }
    const result = assemblePlayUnit(linked, source)
    expect(parsePlayUnitSpec(linked).sourceRefs).toEqual([{ kind: 'open_video', id }])
    expect(validatePlayBundle({ ...result, sourceRefs: [{ kind: 'open_video', id, unitId: result.units[0].id }] }).sourceRefs).toEqual([{ kind: 'open_video', id, unitId: result.units[0].id }])
    expect(() => validatePlayBundle({ ...result, sourceRefs: [{ kind: 'external_video' as never, id, unitId: result.units[0].id }] })).toThrow()
  })
  it('requires V0 core membership AND kid_safe, never treats missing as approved', () => {
    expect(() => gatePlayWords(spec, new Set(spec.words), new Set(spec.words))).not.toThrow()
    expect(() => gatePlayWords(spec, new Set(), new Set(spec.words))).toThrow()
    expect(() => gatePlayWords(spec, new Set(spec.words), new Set())).toThrow()
  })
  it('rejects missing source, missing course and incompletely specified lexicon', () => {
    expect(() => assemblePlayUnit({ ...spec, sourceUnitId: 'absent' }, source)).toThrow()
    expect(() => assemblePlayUnit(spec, { ...source, courses: [] })).toThrow()
    expect(() => assemblePlayUnit({ ...spec, words: ['sun', 'moon'] }, source)).toThrow()
  })
  it('accepts fully authored differentiated six-activity days without rewriting source', () => {
    const plans = source.courses.slice(0, 5).map((c, i) => ({ objective: `다른 대비 ${i + 1}`, activities: [...c.activities, { ...c.activities.find(a => a.kind === 'listen')!, id: 'encounter-again' }] }))
    const result = assemblePlayUnit({ ...spec, dayPlans: plans, quizQuestions: KIDS_UNIT_QUIZZES[0].questions }, source)
    expect(result.courses.every(c => c.activities.length === 6)).toBe(true)
    expect(result.courses[0].title).toContain('다른 대비 1')
    expect(source.courses[0].activities).toHaveLength(5)
  })
  it('rejects nonunique quiz answers and media paths outside the reviewed namespace', () => {
    const quiz = structuredClone(KIDS_UNIT_QUIZZES[0].questions)
    quiz[0].answer = 'missing'
    expect(() => assemblePlayUnit({ ...spec, quizQuestions: quiz }, source)).toThrow()
    quiz[0].answer = 'moon'; quiz[0].promptAudio = 'https://example.com/audio.wav'
    expect(() => assemblePlayUnit({ ...spec, quizQuestions: quiz }, source)).toThrow()
  })
  it('appends without moving legacy ordinals and rejects duplicate published addresses', () => {
    const base = assemblePlayUnit({ ...spec, id: 'first-unit' }, source)
    const addition = assemblePlayUnit(spec, source)
    const result = appendFactoryUnit(base, addition)
    expect(validatePlayBundle(result)).toBe(result)
    expect(result.courses.slice(0, 5)).toEqual(base.courses)
    expect(result.courses).toHaveLength(10)
    expect(() => appendFactoryUnit(base, base)).toThrow()
  })
  it('rejects inserting a new course ahead of an existing later-level ordinal', () => {
    const first = assemblePlayUnit({ ...spec, id: 'first-unit' }, source)
    const later = assemblePlayUnit({ ...spec, id: 'later-unit', levelId: 'sound-level-2', levelOrder: 2 }, source)
    const base = appendFactoryUnit(first, later)
    expect(() => appendFactoryUnit(base, assemblePlayUnit(spec, source))).toThrow('순서')
  })
  it('requires honest AI provenance, current hash and all five content checks', () => {
    const good = { kind: 'ai_review', model: 'current-agent', manifest_sha256: 'abc', checks: { word_picture: true, audio: true, unique_answers: true, child_safety: true, character_style: true }, notes: 'Reviewed the original pictures and exact voice transcripts.' }
    expect(validateFactoryReview(good, 'abc')).toEqual(good)
    expect(() => validateFactoryReview(good, 'def')).toThrow()
    expect(() => validateFactoryReview({ ...good, kind: 'human' }, 'abc')).toThrow()
    expect(() => validateFactoryReview({ ...good, checks: { ...good.checks, audio: false } }, 'abc')).toThrow()
  })
})
