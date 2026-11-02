// apps/web/src/lib/teacher/__tests__/collected-ids-read-failure.test.ts
// T-0436 — fetchMyCollectedIds: 조회 오류를 빈 목록(「아무것도 안 담음」)으로 위장하지 않는다.
//   대역: getUser · class_assignment_progress select 체인. 실제 Auth/DB 없음.
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ user: { id: 'u1' } as { id: string } | null, result: { data: [] as unknown, error: null as unknown }, filters: [] as unknown[][] }))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: h.user } }) },
    from: (table: string) => {
      h.filters.push(['from', table])
      const q = {
        select: (c: string) => { h.filters.push(['select', c]); return q },
        eq: (c: string, v: unknown) => { h.filters.push(['eq', c, v]); return q },
        not: (c: string, op: string, v: unknown) => { h.filters.push(['not', c, op, v]); return Promise.resolve(h.result) },
      }
      return q
    },
  }),
}))

import { fetchMyCollectedIds } from '@/lib/teacher/assignment-actions'

beforeEach(() => { h.user = { id: 'u1' }; h.result = { data: [], error: null }; h.filters = [] })

describe('fetchMyCollectedIds', () => {
  it('조회 오류 → failed:true, ids 빈 배열', async () => {
    h.result = { data: null, error: { message: 'controlled', code: '57014' } }
    expect(await fetchMyCollectedIds()).toEqual({ ids: [], failed: true })
  })
  it('data 가 배열이 아니면 실패', async () => {
    h.result = { data: null, error: null }
    expect(await fetchMyCollectedIds()).toEqual({ ids: [], failed: true })
  })
  it('성공 → ids 그대로 · 본인 · 담은 것만 조회', async () => {
    h.result = { data: [{ assignment_id: 'a-1' }, { assignment_id: 'a-2' }], error: null }
    expect(await fetchMyCollectedIds()).toEqual({ ids: ['a-1', 'a-2'], failed: false })
    expect(h.filters).toEqual([['from', 'class_assignment_progress'], ['select', 'assignment_id'], ['eq', 'user_id', 'u1'], ['not', 'collected_at', 'is', null]])
  })
  it('성공 빈 결과 → 실패 아님', async () => {
    expect(await fetchMyCollectedIds()).toEqual({ ids: [], failed: false })
  })
  it('비로그인 → 실패 아닌 빈 목록, 조회 0회', async () => {
    h.user = null
    expect(await fetchMyCollectedIds()).toEqual({ ids: [], failed: false })
    expect(h.filters).toEqual([])
  })
})
