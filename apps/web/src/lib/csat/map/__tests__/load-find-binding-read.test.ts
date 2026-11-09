// apps/web/src/lib/csat/map/__tests__/load-find-binding-read.test.ts
// T-0078 계열 — 확인 첫 시도의 수행 결속 조회(learning_task_attempts by id)가 실패하면 「결속 없음」으로 접지 않고 던진다.
//   접으면 모든 확인 수행의 sessionId · contentHash 가 null 이 되어 evidence-claims 가 전부 「보류」로 강등하는데,
//   evidenceReadOf 는 ok 로 남아 계획 저장 · 자료 공급이 확인 0건 기준으로 다시 계산된다(T-0078 이 막으려던 바로 그 결과).
//   정상 0행(결속 행 없음)은 기존 의미 그대로 — 결속 없음(null) · 던지지 않음.
import { describe, expect, it } from 'vitest'

import { loadFindAttempts } from '../load'

type Res = { data: unknown; error: { message: string } | null }

/** 최소 PostgREST 모의 — 표 이름 + select 열로 응답을 고른다(같은 표를 세 번 다른 열로 읽는다) */
function db(pick: (table: string, select: string) => Res) {
  return {
    from: (table: string) => {
      let cols = ''
      const c: Record<string, unknown> = {}
      c.select = (s: string) => { cols = s; return c }
      for (const k of ['eq', 'in', 'limit', 'order']) c[k] = () => c
      c.then = (f: (x: Res) => unknown, r?: (e: unknown) => unknown) => Promise.resolve(pick(table, cols)).then(f, r)
      return c
    },
    rpc: async () => ({ data: null, error: { message: 'no rpc' } }),
  } as never
}

const FIRST = {
  attempt_id: 7, user_id: 'u', item_ref: 'ZZ9999#1', task_key: 'claim-support', session_id: 's1', phase: 'practice',
  is_correct: true, synthetic: false, help_level: 'independent', answered_at: '2026-10-01T00:00:00Z',
  after_viewed_first: false, after_explanation: false, timing_uncertain: false,
}
const BOUND = { id: 7, response: null, session_id: 's1', content_hash: 'hash-1', task_key: 'claim-support', item_ref: 'ZZ9999#1' }

const ok = (d: unknown): Res => ({ data: d, error: null })
const pickWith = (binding: Res) => (table: string, select: string): Res => {
  if (table === 'learning_first_attempts') return ok([FIRST])
  if (table === 'learning_sessions') return ok([])
  if (table === 'learning_task_attempts') {
    if (select.startsWith('id,response')) return binding
    if (select.startsWith('id, received_at')) return ok([{ id: 7, received_at: '2026-10-01T00:00:01Z' }])
    return ok([])
  }
  return ok([])
}

describe('확인 첫 시도 수행 결속 조회(loadFindAttempts)', () => {
  it('결속 조회 오류 = 던짐(원장 미확인) — 「결속 없음」으로 바꾸지 않는다', async () => {
    await expect(loadFindAttempts(db(pickWith({ data: null, error: { message: 'boom' } })), 'u', ['ZZ9999#1'])).rejects.toThrow('수행 결속 조회 실패')
  })
  it('정상 0행 = 결속 없음(sessionId · contentHash null) 그대로 · 던지지 않음', async () => {
    const rows = await loadFindAttempts(db(pickWith(ok([]))), 'u', ['ZZ9999#1'])
    expect(rows).toHaveLength(1)
    expect(rows[0]!.sessionId).toBeNull()
    expect(rows[0]!.contentHash).toBeNull()
  })
  it('정상 결속 행 = 같은 세션 · 주석 해시를 잇는다', async () => {
    const rows = await loadFindAttempts(db(pickWith(ok([BOUND]))), 'u', ['ZZ9999#1'])
    expect(rows[0]!.sessionId).toBe('s1')
    expect(rows[0]!.contentHash).toBe('hash-1')
  })
})
