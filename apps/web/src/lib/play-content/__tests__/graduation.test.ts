// apps/web/src/lib/play-content/__tests__/graduation.test.ts
import { describe, expect, it } from 'vitest'
import { canStartAttempt, expandSeen, gradeGraduation, graduationEligible, graduationOutcome, materialKeys, materialProblems, pickUnseenSet, runnableForReal, seoulDay, type GraduationAttempt, type GraduationMaterialSet, type GraduationResponses } from '../graduation'
import { GRADUATION_DRAFT_RACE, GRADUATION_MATERIAL_SETS } from '../graduation-fixtures'

const set = GRADUATION_DRAFT_RACE
const right = (qs: GraduationMaterialSet['listen']['questions']) => qs.map(q => [q.answer])
const wrong = (q: GraduationMaterialSet['listen']['questions'][number]) => [q.choices.find(c => c.image !== q.answer)!.image]
const allRight = (): GraduationResponses => ({
  listen: { independent: true, first: right(set.listen.questions) },
  read: { independent: true, first: right(set.read.questions) },
  speak: { confirmed: [true, true, true] },
  // 초안 세트의 조각은 허용 문장 순서 그대로다(「At the end」는 한 조각).
  write: { first: set.write.sentences.map(s => [...s.pieces]) },
})
const attempt = (day: string, results: Partial<Record<'listen' | 'read' | 'speak' | 'write', boolean>>, preview = false): GraduationAttempt => ({ id: day, childId: 'c', setId: 's', day, at: `${day}T01:00:00.000Z`, preview, results: { listen: false, read: false, speak: false, write: false, ...results } })

describe('gradeGraduation', () => {
  it('passes every task on all-correct first responses', () => {
    expect(gradeGraduation(set, allRight())).toEqual({ listen: true, read: true, speak: true, write: true })
  })
  it('listen/read need 2 of 3 first answers and no replay/read-aloud', () => {
    const r = allRight()
    r.listen.first[0] = wrong(set.listen.questions[0])
    r.read.first[0] = wrong(set.read.questions[0]); r.read.first[1] = wrong(set.read.questions[1])
    expect(gradeGraduation(set, r)).toMatchObject({ listen: true, read: false })
    expect(gradeGraduation(set, { ...allRight(), listen: { independent: false, first: right(set.listen.questions) } }).listen).toBe(false)
    expect(gradeGraduation(set, { ...allRight(), read: { independent: false, first: right(set.read.questions) } }).read).toBe(false)
  })
  it('speak needs all three scenes confirmed', () => {
    expect(gradeGraduation(set, { ...allRight(), speak: { confirmed: [true, false, true] } }).speak).toBe(false)
  })
  it('write needs every sentence in its allowed list', () => {
    const r = allRight(); r.write.first[1] = ['they', 'had', 'a', 'race', 'Then']
    expect(gradeGraduation(set, r).write).toBe(false)
  })
  it('rejects malformed or foreign responses', () => {
    expect(() => gradeGraduation(set, { ...allRight(), listen: { independent: true, first: [['/x.webp'], ...right(set.listen.questions).slice(1)] } })).toThrow()
    expect(() => gradeGraduation(set, { ...allRight(), speak: { confirmed: [true] } })).toThrow()
    expect(() => gradeGraduation(set, { ...allRight(), write: { first: [['nope'], [], []] } })).toThrow()
  })
})

describe('attempts — 2 of 3 on different days', () => {
  it('a skill passes with two passing attempts', () => {
    const o = graduationOutcome([attempt('2026-12-01', { listen: true }), attempt('2026-12-02', { listen: false }), attempt('2026-12-03', { listen: true })])
    expect(o.listen).toMatchObject({ passes: 2, passed: true, decided: true })
    expect(o.read).toMatchObject({ passes: 0, passed: false, decided: true })
  })
  it('undecided while two passes are still reachable', () => {
    expect(graduationOutcome([attempt('2026-12-01', { speak: false })]).speak).toMatchObject({ passed: false, decided: false })
    expect(graduationOutcome([attempt('2026-12-01', {}), attempt('2026-12-02', {})]).speak.decided).toBe(true)
  })
  it('same-day repeats and previews do not count', () => {
    const o = graduationOutcome([attempt('2026-12-01', { write: true }), { ...attempt('2026-12-01', { write: true }), id: 'dup', at: '2026-12-01T05:00:00.000Z' }, attempt('2026-12-02', { write: true }, true)])
    expect(o.write).toMatchObject({ passes: 1, attempts: 1, passed: false })
  })
  it('one attempt per Seoul day, three at most', () => {
    const now = new Date('2026-12-01T16:00:00.000Z') // 서울 12-02 01:00
    expect(seoulDay(now)).toBe('2026-12-02')
    expect(canStartAttempt([attempt('2026-12-01', {})], now)).toEqual({ ok: true, attemptNo: 2 })
    expect(canStartAttempt([attempt('2026-12-02', {})], now)).toEqual({ ok: false, reason: 'same-day' })
    expect(canStartAttempt([attempt('2026-11-28', {}), attempt('2026-11-29', {}), attempt('2026-11-30', {})], now)).toEqual({ ok: false, reason: 'done' })
    expect(canStartAttempt([attempt('2026-12-02', {}, true)], now)).toEqual({ ok: true, attemptNo: 1 })
  })
})

describe('unseen materials', () => {
  it('skips sets whose story sound the child already heard, or used before', () => {
    const other: GraduationMaterialSet = { ...set, id: 'other', listen: { ...set.listen, storyAudio: '/other.wav' }, read: { ...set.read, pages: [{ ...set.read.pages[0], audio: '/other-page.wav' }] } }
    expect(pickUnseenSet([set, other], [], [])?.id).toBe(set.id)
    expect(pickUnseenSet([set, other], [`story:${set.listen.storyAudio}`], [])?.id).toBe('other')
    expect(pickUnseenSet([set, other], [`story:/x.wav|${set.read.pages[1].audio}`], [])?.id).toBe('other')
    expect(pickUnseenSet([set, other], [], [set.id])?.id).toBe('other')
    expect(pickUnseenSet([set], null, [])).toBeNull()
    expect(expandSeen(['story:a|b']).has('story:b')).toBe(true)
    expect(materialKeys(set)).toContain(`graduation:${set.id}`)
  })
})

describe('eligibility and fixtures', () => {
  const six = { listen: { stair: 6 }, read: { stair: 6 }, speak: { stair: 6 }, write: { stair: 6 } }
  it('opens only when all four stairs are 6', () => {
    expect(graduationEligible(six)).toBe(true)
    expect(graduationEligible({ ...six, write: { stair: 5 } })).toBe(false)
    expect(graduationEligible(null)).toBe(false)
  })
  it('the only fixture set is a draft that cannot run for real', () => {
    expect(set.status).toBe('draft')
    expect(materialProblems(set)).toEqual(expect.arrayContaining(['listen-sentences', 'read-words', 'read-coverage']))
    expect(GRADUATION_MATERIAL_SETS.some(runnableForReal)).toBe(false)
  })
})
