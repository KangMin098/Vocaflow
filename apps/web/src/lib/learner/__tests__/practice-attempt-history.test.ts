// apps/web/src/lib/learner/__tests__/practice-attempt-history.test.ts
// @vitest-environment node
// T-0508 — 지난 응답 읽기: 서버가 확인한 사용자 본인만 · item_role=practice · dcp_item_id 있음 · 최신 20 · 열 셋, 쓰기 0.
// 신원 · 읽기 실패는 「없음」 · 손님과 다르게 돌려준다. 실제 readPracticeAttemptHistory 를 통제한 Supabase 대역으로 부른다(실제 Auth · DB 0).
import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { PRACTICE_ATTEMPT_COLUMNS, parsePracticeAttemptRows, readPracticeAttemptHistory } from '../practice-attempt-history.server'

const A1 = '00000000-0000-4000-8000-00000000e001'
const A2 = '00000000-0000-4000-8000-00000000e002'
const ROWS = [
  { id: A1, is_correct: false, responded_at: '2026-11-02T05:00:00.000Z' },
  { id: A2, is_correct: true, responded_at: '2026-11-01T05:00:00.000Z' },
]

type Call = [string, ...unknown[]]
function client(opts: { auth?: unknown; authThrows?: boolean; result?: { data: unknown; error: unknown }; queryThrows?: boolean }) {
  const calls: Call[] = []
  const writes: string[] = []
  const c = {
    auth: {
      getUser: async () => {
        if (opts.authThrows) throw new Error('network')
        return opts.auth ?? { data: { user: { id: 'user-a' } }, error: null }
      },
    },
    from(table: string) {
      calls.push(['from', table])
      const q: Record<string, unknown> = {}
      for (const m of ['select', 'eq', 'not', 'or', 'order', 'limit']) q[m] = (...a: unknown[]) => (calls.push([m, ...a]), q)
      for (const m of ['insert', 'update', 'upsert', 'delete']) q[m] = () => (writes.push(m), q)
      q.then = (ok: (v: unknown) => unknown, ko: (e: unknown) => unknown) =>
        (opts.queryThrows ? Promise.reject(new Error('fetch failed')) : Promise.resolve(opts.result ?? { data: ROWS, error: null })).then(ok, ko)
      return q
    },
    rpc: () => {
      writes.push('rpc')
      return Promise.resolve({ data: null, error: null })
    },
  }
  return { c, calls, writes }
}

describe('readPracticeAttemptHistory — 읽기 범위', () => {
  it('서버가 확인한 본인 · practice · dcp_item_id 있음 · 최신 20 · 열 셋만 · 쓰기 · RPC 0', async () => {
    const { c, calls, writes } = client({})
    const r = await readPracticeAttemptHistory(c as never)
    expect(calls).toEqual([
      ['from', 'csat_item_attempts'],
      ['select', 'id, is_correct, responded_at'],
      ['eq', 'user_id', 'user-a'],
      ['eq', 'item_role', 'practice'],
      ['not', 'dcp_item_id', 'is', null],
      ['order', 'responded_at', { ascending: false }],
      ['order', 'id', { ascending: false }],
      ['limit', 20],
    ])
    expect(PRACTICE_ATTEMPT_COLUMNS).not.toMatch(/answer|error_cause|text_id|question_id|dcp_item_id/)
    expect(writes).toEqual([])
    expect(r).toEqual({
      state: 'ok', viewerId: 'user-a', invalidCount: 0,
      rows: [
        { id: A1, isCorrect: false, respondedAt: '2026-11-02T05:00:00.000Z' },
        { id: A2, isCorrect: true, respondedAt: '2026-11-01T05:00:00.000Z' },
      ],
    })
  })
  it('빈 결과는 ok · 행 0(「없음」)', async () => {
    const { c } = client({ result: { data: [], error: null } })
    expect(await readPracticeAttemptHistory(c as never)).toEqual({ state: 'ok', viewerId: 'user-a', rows: [], invalidCount: 0 })
  })
  it.each([
    ['조회 오류', { result: { data: null, error: { code: '500', message: 'x' } } }],
    ['배열 아님', { result: { data: { id: A1 }, error: null } }],
    ['조회 예외', { queryThrows: true }],
  ])('%s → unavailable(「없음」 이 아니다)', async (_why, o) => {
    const { c } = client(o as never)
    expect(await readPracticeAttemptHistory(c as never)).toEqual({ state: 'unavailable' })
  })
})

describe('readPracticeAttemptHistory — 신원', () => {
  it('세션 없음(AuthSessionMissingError) → signed_out · 조회 0', async () => {
    const { c, calls } = client({ auth: { data: { user: null }, error: { name: 'AuthSessionMissingError' } } })
    expect(await readPracticeAttemptHistory(c as never)).toEqual({ state: 'signed_out' })
    expect(calls).toEqual([])
  })
  it('오류 없는 비로그인 → signed_out', async () => {
    const { c } = client({ auth: { data: { user: null }, error: null } })
    expect(await readPracticeAttemptHistory(c as never)).toEqual({ state: 'signed_out' })
  })
  it.each([
    ['세션 없음 아닌 오류', { auth: { data: { user: null }, error: { name: 'AuthRetryableFetchError' } } }],
    ['user 와 함께 온 오류', { auth: { data: { user: { id: 'user-a' } }, error: { name: 'AuthApiError' } } }],
    ['거절', { authThrows: true }],
  ])('%s → unavailable(손님 · 빈 기록 아님) · 조회 0', async (_why, o) => {
    const { c, calls } = client(o as never)
    expect(await readPracticeAttemptHistory(c as never)).toEqual({ state: 'unavailable' })
    expect(calls).toEqual([])
  })
})

describe('parsePracticeAttemptRows — 깨진 행은 세기만 · 지어내지 않는다', () => {
  it.each([
    ['id 가 uuid 아님', { id: 'x', is_correct: true, responded_at: '2026-11-02T05:00:00Z' }],
    ['정오가 문자열', { id: A1, is_correct: 'true', responded_at: '2026-11-02T05:00:00Z' }],
    ['정오 없음', { id: A1, responded_at: '2026-11-02T05:00:00Z' }],
    ['시각 해석 불가', { id: A1, is_correct: true, responded_at: 'yesterday' }],
    ['시각 없음', { id: A1, is_correct: true, responded_at: null }],
    ['null', null],
  ])('%s → 버리고 invalidCount 1', (_why, row) => {
    expect(parsePracticeAttemptRows([row, ROWS[1]])).toEqual({ rows: [{ id: A2, isCorrect: true, respondedAt: ROWS[1]!.responded_at }], invalidCount: 1 })
  })
  it('같은 id 중복은 하나만', () => {
    expect(parsePracticeAttemptRows([ROWS[0], ROWS[0]])?.rows).toHaveLength(1)
  })
  it('배열이 아니면 null', () => {
    expect(parsePracticeAttemptRows(null)).toBeNull()
  })
})

describe('older history cursor', () => {
  it('retains microsecond precision and stable UUID tie boundary with the same narrow own query', async () => {
    const cursor = '2026-11-02T05:00:00.123456+00:00|' + A2
    const { c, calls, writes } = client({})
    const r = await readPracticeAttemptHistory(c as never, cursor)
    expect(r).toMatchObject({ state: 'ok', beforeCursor: cursor })
    expect(calls).toContainEqual(['or', `responded_at.lt.2026-11-02T05:00:00.123456+00:00,and(responded_at.eq.2026-11-02T05:00:00.123456+00:00,id.lt.${A2})`])
    expect(writes).toEqual([])
  })
  it.each(['bad', ['2026-11-02T05:00:00Z|' + A1], 'x'.repeat(256), '2026-02-30T00:00:00Z|' + A1,
    '2026-11-02T05:00:00Z|x),user_id.eq.foreign', '2026-11-02T05:00:00.1234567Z|' + A1])('rejects malformed cursor without querying: %s', async (value) => {
    const { c, calls } = client({})
    expect(await readPracticeAttemptHistory(c as never, value)).toEqual({ state: 'unavailable' })
    expect(calls).toEqual([])
  })
  it('uses the exact twentieth raw boundary, never a normalized millisecond timestamp', async () => {
    const data = Array.from({ length: 20 }, (_, i) => ({ id: `00000000-0000-4000-8000-${(100-i).toString(16).padStart(12, '0')}`, is_correct: true, responded_at: '2026-11-02T05:00:00.123456Z' }))
    const { c } = client({ result: { data, error: null } })
    expect(await readPracticeAttemptHistory(c as never)).toMatchObject({ olderCursor: data[19]!.responded_at + '|' + data[19]!.id })
    data[19]!.id = 'broken'
    const invalid = await readPracticeAttemptHistory(c as never)
    expect(invalid).toMatchObject({ state: 'ok', paginationUnconfirmed: true })
    expect(invalid).not.toHaveProperty('olderCursor')
  })
})