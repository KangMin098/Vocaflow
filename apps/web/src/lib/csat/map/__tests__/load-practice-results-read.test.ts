// apps/web/src/lib/csat/map/__tests__/load-practice-results-read.test.ts
// J05 결과 환류 — loadPracticeResults 의 네 조회(연습 · 전이 · 첫 시도 뷰 · 복습 예약) 중 하나라도 실패하면 던진다.
//   예전에는 전이 · 첫 시도 · 예약 실패를 빈 배열로 접어 summarizePractice 가 transfer null · reviewAt null · next 'move_on' 을
//   확정했다 — 복습이 도래했는데 「이 확인은 마쳤어요」, 이미 전이했는데 「다른 지문으로 한 번 더」, 첫 시도 경고 소실.
//   정상(네 조회 성공)은 예전 그대로 집계한다.
import { describe, expect, it } from 'vitest'

import { loadPracticeResults } from '../load'

type Res = { data: unknown; error: { message: string } | null }
const ok = (d: unknown): Res => ({ data: d, error: null })
const bad: Res = { data: null, error: { message: 'boom' } }

/** 최소 PostgREST 모의 — 표 이름 + select 열 + 호출 순서로 응답을 고른다 */
function db(pick: (table: string, select: string) => Res) {
  return {
    from: (table: string) => {
      let cols = ''
      const c: Record<string, unknown> = {}
      c.select = (s: string) => { cols = s; return c }
      for (const k of ['eq', 'in', 'neq', 'not', 'limit', 'order']) c[k] = () => c
      c.then = (f: (x: Res) => unknown, r?: (e: unknown) => unknown) => Promise.resolve(pick(table, cols)).then(f, r)
      return c
    },
    rpc: async () => ({ data: null, error: { message: 'no rpc' } }),
  } as never
}

const NOW = new Date('2026-10-20T00:00:00Z')
const confirm = { target: '2022#20', taskKey: 'claim-support', href: '/csat/item/2022-20#principle', label: '같은 과제 확인' }
const LINKS = { 'B6-3': { ...confirm, itemId: confirm.target, confirm: [confirm] } } as never

const PRAC = [{ task_key: 'claim-support', item_ref: '2022#20', is_correct: true, answered_at: '2026-10-08T10:00:00Z', phase: 'practice' }]
const TRAN = [{ task_key: 'claim-support', item_ref: '2023#22', is_correct: false, answered_at: '2026-10-17T10:00:00Z', phase: 'transfer' }]
const FIRST = [{ attempt_id: 7, session_id: 's1', task_key: 'claim-support', item_ref: '2022#20', is_correct: true, help_level: 'viewed_first', after_explanation: false, timing_uncertain: false, answered_at: '2026-10-08T10:00:00Z', phase: 'practice' }]
const REV = [{ item_ref: '2022#20', review_at: '2026-10-15T00:00:00Z', deleted_at: null }]

/** 네 조회 + loadCrossVerdicts 의 두 조회. fail 로 지정한 하나만 오류 */
function pickWith(fail: 'prac' | 'tran' | 'first' | 'rev' | null) {
  return (table: string, select: string): Res => {
    if (table === 'learning_task_attempts') {
      if (select.startsWith('id, received_at')) return ok([{ id: 7, received_at: '2026-10-08T10:00:01Z' }])
      // 연습(확인 문항 · neq transfer)과 전이(확인 문항 밖)는 같은 열을 읽는다 — 호출 순서로 가른다
      const nth = ++attemptsCalls
      if (nth === 1) return fail === 'prac' ? bad : ok(PRAC)
      return fail === 'tran' ? bad : ok(TRAN)
    }
    if (table === 'learning_first_attempts') return fail === 'first' ? bad : ok(FIRST)
    if (table === 'learning_sessions') {
      if (select.startsWith('id, item_ref, help_received_at')) return ok([])
      return fail === 'rev' ? bad : ok(REV)
    }
    return ok([])
  }
}
let attemptsCalls = 0

describe('loadPracticeResults — 조회 실패는 빈 배열이 아니라 던짐', () => {
  it.each([
    ['prac', '수행 기록 조회 실패'],
    ['tran', '전이 기록 조회 실패'],
    ['first', '첫 시도 조회 실패'],
    ['rev', '복습 예약 조회 실패'],
  ] as const)('%s 조회 오류 → 던진다(%s)', async (which, msg) => {
    attemptsCalls = 0
    await expect(loadPracticeResults(db(pickWith(which)), 'u', LINKS, NOW)).rejects.toThrow(msg)
  })

  it('네 조회 성공 → 전이 · 첫 시도 도움 · 도래한 예약이 요약에 그대로 반영된다(next review · transfer 있음 · firstIndependent false)', async () => {
    attemptsCalls = 0
    const out = await loadPracticeResults(db(pickWith(null)), 'u', LINKS, NOW)
    const r = out['B6-3']!
    expect(r.attempts).toBe(1)
    expect(r.transfer).toEqual({ attempts: 1, latestCorrect: false })
    expect(r.reviewAt).toBe('2026-10-15T00:00:00Z')
    expect(r.next).toBe('review')
    expect(r.firstIndependent).toBe(false)
  })
})
