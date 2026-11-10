// apps/web/src/lib/csat/authored/__tests__/list-delivered-read-failure.test.ts
// listDelivered — 결속(workspace_delivery_attempt) 조회 실패는 「이 납품에 결속 없음(null)」이 아니라 'unavailable'(읽지 못함).
// 납품 목록 · 풀었나(attempted) · current 는 그대로 온다. 결속 표 미설치(42P01)는 결속이 있을 수 없으니 null 그대로.
import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'

import { listDelivered } from '../server'

type Res = { data: unknown; error: { code?: string; message: string } | null }
const D1 = '11111111-1111-4111-8111-111111111111'
const D2 = '22222222-2222-4222-8222-222222222222'
const DELIVERIES: Res = { data: [
  { id: D1, artifact_ref: 'authored:a1', role: 'independent_check', delivered_at: '2026-11-10T00:00:00.000Z' },
  { id: D2, artifact_ref: 'authored:a2', role: 'guided_practice', delivered_at: '2026-11-10T00:01:00.000Z' },
], error: null }
const ATTEMPTS: Res = { data: [{ item_ref: 'authored:a1' }], error: null }

function fake(tables: Record<string, Res>) {
  const client = {
    from(table: string) {
      const q = { select: () => q, eq: () => q, in: () => q, order: () => q, limit: () => q,
        then: (r: (v: Res) => unknown) => Promise.resolve(tables[table] ?? { data: [], error: null }).then(r) }
      return q
    },
    rpc: () => Promise.resolve({ data: true, error: null }),
  }
  return client as unknown as SupabaseClient
}

describe('listDelivered — 결속 조회 실패', () => {
  it('조회 오류 = 모든 행 evidence unavailable(수행 기록 없음과 다르다) · 목록 · 풀었나 · current 는 그대로', async () => {
    const rows = await listDelivered(fake({ workspace_content_delivery: DELIVERIES, learning_task_attempts: ATTEMPTS,
      workspace_delivery_attempt: { data: null, error: { code: '57014', message: 'timeout' } } }), 'u1', 'r.central_meaning')
    expect(rows).not.toBe('not_installed')
    expect(rows).toEqual([
      { ref: 'authored:a1', deliveryId: D1, role: 'independent_check', deliveredAt: '2026-11-10T00:00:00.000Z', attempted: true, evidence: 'unavailable', current: true },
      { ref: 'authored:a2', deliveryId: D2, role: 'guided_practice', deliveredAt: '2026-11-10T00:01:00.000Z', attempted: false, evidence: 'unavailable', current: true },
    ])
  })
  it('정상 조회 = 결속된 납품만 true/false · 나머지 null — 결속 표 미설치(42P01)도 null(결속이 있을 수 없음)', async () => {
    const ok = await listDelivered(fake({ workspace_content_delivery: DELIVERIES, learning_task_attempts: ATTEMPTS,
      workspace_delivery_attempt: { data: [{ delivery_id: D1, evidence: true }], error: null } }), 'u1', 'r.central_meaning')
    expect((ok as { evidence: unknown }[]).map((r) => r.evidence)).toEqual([true, null])
    const missing = await listDelivered(fake({ workspace_content_delivery: DELIVERIES, learning_task_attempts: ATTEMPTS,
      workspace_delivery_attempt: { data: null, error: { code: '42P01', message: 'relation missing' } } }), 'u1', 'r.central_meaning')
    expect((missing as { evidence: unknown }[]).map((r) => r.evidence)).toEqual([null, null])
  })
})
