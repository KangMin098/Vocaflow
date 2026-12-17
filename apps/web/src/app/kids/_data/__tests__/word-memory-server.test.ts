// apps/web/src/app/kids/_data/__tests__/word-memory-server.test.ts
// 아이 기록 읽기: 쪽(range)으로 끝까지 읽고, 상한을 넘으면 가장 최근 기록을 남긴다(옛 .limit(2000) 오름차순은 최근 기록을 버렸다).
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'

const m = vi.hoisted(() => ({ db: null as unknown, loadCourse: null as null | ((id?: string, revision?: string) => Promise<unknown>), notOwned: false }))
vi.mock('server-only', () => ({}))
vi.mock('../profiles', () => ({ guardianClient: async () => ({ db: m.db, guardianId: 'g1' }), ownedChild: async () => { if (m.notOwned) throw new Error('not owned') } }))
const sunCourse = { activities: [
  { id: 'a1', kind: 'listen', target: { word: 'sun', ko: '해', audio: '/sun.wav' }, choices: [{ word: 'moon', ko: '달', audio: '/moon.wav' }], instruction: '', instructionAudio: '' },
] }
vi.mock('../load-course', () => ({
  loadKidsCourse: (id?: string, revision?: string) => m.loadCourse ? m.loadCourse(id, revision) : Promise.resolve({ course: sunCourse }),
}))
import { countRecallCorrect, loadPlayGrowth, loadPlayGrowthHub, readNewestRows, readPlayWordEvidence, rescuedActivity, RECEIPT_CEILING, RECEIPT_PAGE } from '../word-memory-server'
import type { KidsActivity } from '@/components/kids/contracts'

type Row = Record<string, unknown> & { created_at: string }
type Call = { table: string; select: string; filters: [string, unknown][]; orders: [string, boolean][]; range?: [number, number]; head: boolean; in?: [string, unknown[]]; notLike?: [string, string, string] }

/** PostgREST 흉내: eq 필터 · order(여러 키) · range · head count · in(response->>kind). maxRows 를 넘는 range 는 잘라 준다. */
function fakeDb(tables: Record<string, Row[]>, maxRows = RECEIPT_PAGE) {
  const calls: Call[] = []
  const run = (call: Call) => {
    let rows = (tables[call.table] ?? []).filter(row => call.filters.every(([col, value]) => row[col] === value))
    if (call.notLike) { const [col, , pattern] = call.notLike; rows = rows.filter(row => !String(row[col] ?? '').startsWith(pattern.replace('%', ''))) }
    if (call.in) { const [col, values] = call.in; rows = rows.filter(row => col === 'response->>kind' && values.includes((row.response as { kind?: string } | null)?.kind)) }
    rows = [...rows].sort((a, b) => {
      for (const [col, ascending] of call.orders) {
        const x = String(a[col]), y = String(b[col])
        if (x !== y) return (x < y ? -1 : 1) * (ascending ? 1 : -1)
      }
      return 0
    })
    return rows
  }
  const db = {
    from(table: string) {
      const call: Call = { table, select: '', filters: [], orders: [], head: false }
      calls.push(call)
      const builder = {
        select(cols: string, opts?: { head?: boolean }) { call.select = cols; call.head = opts?.head === true; return builder },
        eq(col: string, value: unknown) { call.filters.push([col, value]); return builder },
        in(col: string, values: unknown[]) { call.in = [col, values]; return builder },
        not(col: string, op: string, value: string) { call.notLike = [col, op, value]; return builder },
        order(col: string, opts?: { ascending?: boolean }) { call.orders.push([col, opts?.ascending !== false]); return builder },
        range(from: number, to: number) {
          call.range = [from, to]
          const page = run(call).slice(from, Math.min(to + 1, from + maxRows))
          return Promise.resolve({ data: page, error: null })
        },
        then(resolve: (value: unknown) => unknown) { return Promise.resolve(resolve({ data: null, count: call.head ? run(call).length : null, error: null })) },
      }
      return builder
    },
  }
  return { db: db as unknown as SupabaseClient, calls }
}

const at = (i: number) => new Date(Date.UTC(2026, 0, 1) + i * 60000).toISOString()
const receipts = (n: number, kind = 'listen') => Array.from({ length: n }, (_, i) => ({ child_id: 'c1', guardian_id: 'g1', course_id: 'course', revision: 'r1', activity_id: 'a1', response: { kind, correct: true, assisted: false }, created_at: at(i) }))

describe('readNewestRows', () => {
  const source = (n: number) => Array.from({ length: n }, (_, i) => n - 1 - i) // 최근 → 오래된 순(값 = 오래된 순번)
  const pager = (rows: number[], cap = Infinity) => {
    const ranges: [number, number][] = []
    return { ranges, page: (from: number, to: number) => { ranges.push([from, to]); return Promise.resolve({ data: rows.slice(from, Math.min(to + 1, from + cap)), error: null }) } }
  }
  it('reads every page until a short page and returns oldest → newest', async () => {
    const { ranges, page } = pager(source(7))
    expect(await readNewestRows(page, 100, 3)).toEqual({ rows: [0, 1, 2, 3, 4, 5, 6], truncated: false })
    expect(ranges).toEqual([[0, 2], [3, 5], [6, 8]])
  })
  it('keeps the newest rows when the ceiling is hit, and an exact ceiling is not truncated', async () => {
    expect(await readNewestRows(pager(source(9)).page, 5, 2)).toEqual({ rows: [4, 5, 6, 7, 8], truncated: true })
    expect(await readNewestRows(pager(source(5)).page, 5, 2)).toEqual({ rows: [0, 1, 2, 3, 4], truncated: false })
  })
  it('throws on a query error (callers hide or return null as before)', async () => {
    await expect(readNewestRows(() => Promise.resolve({ data: null, error: { message: 'x' } }), 10, 2)).rejects.toThrow()
  })
  it('uses the PostgREST default max-rows as the page size', () => {
    expect(RECEIPT_PAGE).toBe(1000)
    expect(RECEIPT_CEILING).toBeGreaterThan(2000)
  })
})

describe('readPlayWordEvidence', () => {
  it('reads more than one page newest-first with the guardian filter and keeps the newest receipts', async () => {
    const reviewRows = Array.from({ length: 1200 }, (_, i) => ({ id: i + 1, child_id: 'c1', guardian_id: 'g1', word: 'sun', correct: i % 2 === 0, created_at: at(i) }))
    const { db, calls } = fakeDb({ play_activity_receipts: [...receipts(2500), ...receipts(3).map(row => ({ ...row, child_id: 'other' }))], play_review_receipts: reviewRows })
    const { evidence, words, reviews } = await readPlayWordEvidence(db, 'g1', 'c1')
    const activity = calls.filter(call => call.table === 'play_activity_receipts')
    expect(activity.map(call => call.range)).toEqual([[0, 999], [1000, 1999], [2000, 2999]])
    expect(activity[0].select).toBe('course_id,revision,activity_id,response,created_at')
    expect(activity[0].filters).toEqual([['child_id', 'c1'], ['guardian_id', 'g1']])
    expect(activity[0].orders[0]).toEqual(['created_at', false])
    const review = calls.filter(call => call.table === 'play_review_receipts')
    expect(review.map(call => call.range)).toEqual([[0, 999], [1000, 1999]])
    expect(review[0].select).toBe('word,correct,created_at,choice')
    expect(reviews).toHaveLength(1200)
    expect(reviews.at(-1)?.created_at).toBe(at(1199)) // 오래된 → 최근 순, 가장 최근 기록이 남는다
    expect([...words.keys()]).toEqual(['sun', 'moon'])
    expect(evidence).toHaveLength(2500 + 1200)
    expect(evidence[2499].at.toISOString()).toBe(at(2499))
  })
  it('throws the same error when a page fails', async () => {
    const db = { from: () => { const b = { select: () => b, eq: () => b, order: () => b, range: () => Promise.resolve({ data: null, error: { message: 'boom' } }) }; return b } } as unknown as SupabaseClient
    await expect(readPlayWordEvidence(db, 'g1', 'c1')).rejects.toThrow('word evidence unavailable')
  })
})

describe('loadPlayGrowth', () => {
  beforeEach(() => { m.db = null })
  const now = new Date(Date.UTC(2026, 0, 30))
  it('counts every receipt past 4000 rows (old .limit(4000) shrank plays)', async () => {
    m.db = fakeDb({ play_activity_receipts: receipts(4500), play_review_receipts: [] }).db
    const growth = await loadPlayGrowth('c1', now)
    expect(growth?.skills.listen.total).toBe(4500)
  })
  it('at the ceiling keeps the newest rows and never lets totals fall below the real DB count', async () => {
    const rows = [...receipts(RECEIPT_CEILING + 5, 'listen'), ...receipts(3, 'repeat').map((row, i) => ({ ...row, activity_id: `old-${i}`, created_at: '2025-01-01T00:00:00.000Z' }))]
    const fake = fakeDb({ play_activity_receipts: rows, play_review_receipts: [] })
    m.db = fake.db
    const growth = await loadPlayGrowth('c1', now)
    // 읽은 행은 최근 RECEIPT_CEILING 개뿐이지만 기능별 누적은 DB 전체 수로 채운다
    expect(growth?.skills.listen.total).toBe(RECEIPT_CEILING + 5)
    expect(growth?.skills.speak.total).toBe(3)
    const counts = fake.calls.filter(call => call.head)
    expect(counts).toHaveLength(4)
    expect(counts.every(call => call.filters.some(([col, value]) => col === 'guardian_id' && value === 'g1'))).toBe(true)
  })
  it('returns null when the receipts cannot be read', async () => {
    m.db = { from: () => { const b = { select: () => b, eq: () => b, order: () => b, range: () => Promise.resolve({ data: null, error: { message: 'boom' } }) }; return b } }
    expect(await loadPlayGrowth('c1', now)).toBeNull()
  })
})

describe('readPlayWordEvidence — 코스·옛 판을 못 읽을 때 (Round 8)', () => {
  beforeEach(() => { m.loadCourse = null })
  const row = (course: string, revision: string, activity: string, response: Record<string, unknown>, i: number) =>
    ({ child_id: 'c1', guardian_id: 'g1', course_id: course, revision, activity_id: activity, response, created_at: at(i) })
  const sunListen = (correct: boolean, firstResponse: string[] | null = [correct ? 'sun' : 'moon']) => ({ activityId: 'a1', kind: 'listen', firstResponse, assisted: false, correct })
  const starCourse = { activities: [{ id: 'b1', kind: 'listen', target: { word: 'star', ko: '별', audio: '/star.wav' }, choices: [{ word: 'sky', ko: '하늘', audio: '/sky.wav' }], instruction: '', instructionAudio: '' }] }

  it('skips only the course whose load throws, counts what it dropped, and keeps the rest', async () => {
    m.loadCourse = async id => { if (id === 'broken') throw new Error('catalog down'); return { course: starCourse } }
    const { db } = fakeDb({ play_activity_receipts: [row('broken', 'r1', 'a1', sunListen(true), 0), row('star', 'r1', 'b1', { ...sunListen(true, ['star']), kind: 'listen' }, 1)], play_review_receipts: [{ id: 1, child_id: 'c1', guardian_id: 'g1', word: 'sun', correct: true, created_at: at(2) }] })
    const { evidence, words, missing } = await readPlayWordEvidence(db, 'g1', 'c1')
    expect(evidence.map(item => item.word)).toEqual(['star'])
    expect([...words.keys()]).toEqual(['star', 'sky'])
    expect(missing).toBe(2) // 코스 영수증 1 + 그 코스 낱말의 다시 만나기 영수증 1
  })
  it('rescues an old revision from the latest revision only when kind and the re-graded first response agree', async () => {
    m.loadCourse = async (_id, revision) => ({ course: revision === 'old' ? null : sunCourse })
    const rows = [
      row('course', 'old', 'a1', sunListen(true), 0), // 최신 판으로 다시 채점해도 정답 → 살린다
      row('course', 'old', 'a1', sunListen(false), 1), // 틀림 → 다시 채점해도 틀림 → 살린다
      row('course', 'old', 'a1', { ...sunListen(true), kind: 'listen-find' }, 2), // 틀이 다르다 → 버리고 센다
      row('course', 'old', 'a1', sunListen(true, ['moon']), 3), // 옛 판에서 정답이던 것이 최신 판에서는 틀림 → 다른 낱말이었다 → 버리고 센다
      row('course', 'old', 'zz', sunListen(true), 4), // 최신 판에 없는 활동
    ]
    const { db } = fakeDb({ play_activity_receipts: rows, play_review_receipts: [] })
    const { evidence, missing } = await readPlayWordEvidence(db, 'g1', 'c1')
    expect(evidence.map(item => [item.word, item.correct])).toEqual([['sun', true], ['sun', false]])
    expect(missing).toBe(3)
  })
  it('rescuedActivity refuses assisted, exposure and answerless receipts', () => {
    const activity = sunCourse.activities[0] as unknown as KidsActivity
    expect(rescuedActivity(activity, sunListen(true))).toBe(activity)
    expect(rescuedActivity(activity, { ...sunListen(true), assisted: true })).toBeNull()
    expect(rescuedActivity(activity, { ...sunListen(true), correct: null })).toBeNull()
    expect(rescuedActivity(activity, sunListen(true, null))).toBeNull()
    expect(rescuedActivity(undefined, sunListen(true))).toBeNull()
  })
  it('loadPlayGrowth reports degraded only when receipts were dropped', async () => {
    const now = new Date(Date.UTC(2026, 0, 30))
    m.db = fakeDb({ play_activity_receipts: receipts(3), play_review_receipts: [] }).db
    expect((await loadPlayGrowth('c1', now))?.degraded).toBeUndefined()
    m.loadCourse = async () => ({ course: null })
    m.db = fakeDb({ play_activity_receipts: receipts(3), play_review_receipts: [] }).db
    const growth = await loadPlayGrowth('c1', now)
    expect(growth).not.toBeNull()
    expect(growth?.degraded).toEqual({ missing: 3 })
    expect(growth?.skills.listen.total).toBe(3) // 활동 수는 코스 없이도 센다
  })
})

describe('다시 떠올리기 정답 누계 (성장 허브 배지)', () => {
  beforeEach(() => { m.db = null; m.loadCourse = null; m.notOwned = false })
  const now = new Date(Date.UTC(2026, 0, 30))
  const review = (i: number, extra: Record<string, unknown>) => ({ id: i, child_id: 'c1', guardian_id: 'g1', word: 'sun', correct: true, created_at: at(i), ...extra })
  const reviews = [review(1, {}), review(2, {}), review(3, { correct: false }), review(4, { child_id: 'c2' }), review(5, { guardian_id: 'g2' }), review(6, {}), review(7, { choice: 'scene-yes' })]
  /** 수만 세는 쿼리에 오류·빈 수를 돌려주는 가짜 DB */
  const countDb = (result: { count: number | null; error: unknown }) => ({ from: () => { const b = { select: () => b, eq: () => b, not: () => b, then: (resolve: (value: unknown) => unknown) => Promise.resolve(resolve({ data: null, ...result })) }; return b } }) as unknown as SupabaseClient

  it('counts only this child and guardian correct receipts with a head count (rows are not read)', async () => {
    const fake = fakeDb({ play_review_receipts: reviews })
    expect(await countRecallCorrect(fake.db, 'g1', 'c1')).toBe(3)
    expect(fake.calls).toHaveLength(1)
    expect(fake.calls[0]).toMatchObject({ table: 'play_review_receipts', head: true })
    expect(fake.calls[0].filters).toEqual(expect.arrayContaining([['child_id', 'c1'], ['guardian_id', 'g1'], ['correct', true]]))
    expect(fake.calls[0].range).toBeUndefined()
  })
  it('returns 0 for a child with no correct receipts, but null (not 0) when the count fails', async () => {
    expect(await countRecallCorrect(fakeDb({ play_review_receipts: [] }).db, 'g1', 'c1')).toBe(0)
    expect(await countRecallCorrect(countDb({ count: null, error: { message: 'boom' } }), 'g1', 'c1')).toBeNull()
    expect(await countRecallCorrect(countDb({ count: 7, error: { message: 'boom' } }), 'g1', 'c1')).toBeNull()
    expect(await countRecallCorrect(countDb({ count: null, error: null }), 'g1', 'c1')).toBeNull()
    const throwing = { from: () => { throw new Error('network') } } as unknown as SupabaseClient
    expect(await countRecallCorrect(throwing, 'g1', 'c1')).toBeNull()
  })
  it('loadPlayGrowthHub returns the tree and the total from one ownership check', async () => {
    m.db = fakeDb({ play_activity_receipts: receipts(3), play_review_receipts: reviews }).db
    const hub = await loadPlayGrowthHub('c1', now)
    expect(hub.recallCorrect).toBe(3)
    expect(hub.growth?.skills.listen.total).toBe(3)
    expect(hub.growth).toEqual(await loadPlayGrowth('c1', now))
  })
  it('a failed count hides only the badge group; a failed tree keeps the total', async () => {
    const rows = fakeDb({ play_activity_receipts: receipts(2), play_review_receipts: [] }).db as unknown as { from: (table: string) => unknown }
    m.db = { from: (table: string) => { const b = rows.from(table) as Record<string, unknown>; return { ...b, select: (cols: string, opts?: { head?: boolean }) => opts?.head ? { eq: () => ({ eq: () => ({ eq: () => Promise.resolve({ data: null, count: null, error: { message: 'boom' } }) }) }) } : (b.select as (c: string) => unknown)(cols) } } }
    const hub = await loadPlayGrowthHub('c1', now)
    expect(hub.recallCorrect).toBeNull()
    expect(hub.growth?.skills.listen.total).toBe(2)

    m.db = { from: () => { const b: Record<string, unknown> = { select: (_c: string, opts?: { head?: boolean }): unknown => opts?.head ? countDb({ count: 4, error: null }).from('play_review_receipts').select() : b, eq: () => b, order: () => b, range: () => Promise.resolve({ data: null, error: { message: 'boom' } }) }; return b } }
    expect(await loadPlayGrowthHub('c1', now)).toEqual({ growth: null, recallCorrect: 4 })
  })
  it('returns both null when the child is not owned by this guardian', async () => {
    m.db = fakeDb({ play_activity_receipts: receipts(2), play_review_receipts: reviews }).db
    m.notOwned = true
    expect(await loadPlayGrowthHub('c1', now)).toEqual({ growth: null, recallCorrect: null })
  })
})
