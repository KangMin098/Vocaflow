// apps/web/src/lib/learner/__tests__/dcp-grade-outcome.test.ts
// 구문 · 교재 연습 채점(grade_dcp_item)의 실패를 둘로 가른다 — 서버 거부(기록 없음 · 다시 제출 가능)와
// 전송 실패(서버가 이미 기록했을 수 있음 · outcomeUnknown). 어느 쪽도 Postgres 원문을 학습자에게 내지 않는다.
// 실제 gradeDcpItem · gradeTextbookPracticeItem 에 Supabase 응답만 통제한다(실제 Auth · DB 0).
import { beforeEach, describe, expect, it, vi } from 'vitest'

const ctl = vi.hoisted(() => ({
  user: { id: 'u1' } as { id: string } | null,
  rpc: { data: null as unknown, error: null as { code?: string; message: string; status?: number } | null },
  calls: 0,
}))

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: ctl.user }, error: null }) },
    rpc: async () => {
      ctl.calls += 1
      return ctl.rpc
    },
    from: () => ({}),
  }),
}))
vi.mock('@/lib/textbook/my-shelf-query', () => ({ fetchMyTextbooks: async () => ({ available: true, steps: [] }) }))
vi.mock('@/lib/textbook/practice-rpc', () => ({ fetchVolumePracticeRows: vi.fn() }))

import { OUTCOME_UNKNOWN_COPY } from '../article-practice-contract'
import { gradeDcpItem, gradeTextbookPracticeItem } from '../dcp-actions'

beforeEach(() => {
  ctl.user = { id: 'u1' }
  ctl.rpc = { data: null, error: null }
  ctl.calls = 0
})

describe('gradeDcpItem — 실패의 두 갈래', () => {
  it('서버가 거부(SQLSTATE 있음 · Forbidden RAISE) → 기록 없음 · outcomeUnknown 없음 · 원문 비노출', async () => {
    ctl.rpc = { data: null, error: { code: 'P0001', message: 'Forbidden', status: 400 } }
    const r = await gradeDcpItem('item-1', { choice: 2 })
    expect(r.ok).toBe(false)
    if (r.ok) throw new Error('unreachable')
    expect(r.outcomeUnknown).toBeUndefined()
    expect(r.error).not.toContain('Forbidden')
    expect(r.error).toContain('기록되지 않았어요')
  })

  it('없는 함수(PGRST202) → 실행 전 거부 · 기록 없음', async () => {
    ctl.rpc = { data: null, error: { code: 'PGRST202', message: 'Could not find the function', status: 404 } }
    const r = await gradeDcpItem('item-1', { choice: 2 })
    if (r.ok) throw new Error('unreachable')
    expect(r.outcomeUnknown).toBeUndefined()
    expect(r.error).not.toContain('Could not find')
  })

  it('전송 실패(코드 없음) → 결과 모름(outcomeUnknown) · 재제출을 부추기는 문구 아님', async () => {
    ctl.rpc = { data: null, error: { code: '', message: 'TypeError: fetch failed' } }
    const r = await gradeDcpItem('item-1', { choice: 2 })
    if (r.ok) throw new Error('unreachable')
    expect(r.outcomeUnknown).toBe(true)
    expect(r.error).toBe(OUTCOME_UNKNOWN_COPY)
    expect(r.error).not.toContain('fetch failed')
  })

  it('status 0(응답 없음)은 코드가 있어도 결과 모름', async () => {
    ctl.rpc = { data: null, error: { code: 'XX000', message: 'network', status: 0 } }
    const r = await gradeDcpItem('item-1', { choice: 2 })
    if (r.ok) throw new Error('unreachable')
    expect(r.outcomeUnknown).toBe(true)
  })

  it('성공 응답은 그대로 — 채점 1회', async () => {
    ctl.rpc = { data: { correct: true, attempt_id: 'att-1', answer_key: null }, error: null }
    const r = await gradeDcpItem('item-1', { choice: 2 })
    expect(r).toEqual({ ok: true, correct: true, attemptId: 'att-1', answerKey: null })
    expect(ctl.calls).toBe(1)
  })
})

describe('gradeTextbookPracticeItem — 같은 갈래', () => {
  it('주인이 다르면 RPC 전에 거부(기존 그대로)', async () => {
    const r = await gradeTextbookPracticeItem('someone-else', 'item-1', { choice: 1 })
    expect(r.ok).toBe(false)
    expect(ctl.calls).toBe(0)
  })

  it('전송 실패 → 결과 모름', async () => {
    ctl.rpc = { data: null, error: { code: '', message: 'TypeError: fetch failed' } }
    const r = await gradeTextbookPracticeItem('u1', 'item-1', { choice: 1 })
    if (r.ok) throw new Error('unreachable')
    expect(r.outcomeUnknown).toBe(true)
  })
})
