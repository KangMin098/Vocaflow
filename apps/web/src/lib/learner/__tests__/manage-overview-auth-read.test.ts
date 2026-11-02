// apps/web/src/lib/learner/__tests__/manage-overview-auth-read.test.ts
// T-0413 — 로그인 조회 실패(세션 없음이 아닌 오류 · 예외)는 「비로그인」이 아니다.
//   실제 manage-overview.ts 를 부른다 — Supabase 클라이언트와 계획 facade 만 대역으로 막는다.
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
const createClient = vi.fn()
vi.mock('@/lib/supabase/server', () => ({ createClient: () => createClient() }))
const fetchStudyPlanSnapshot = vi.fn()
vi.mock('../plan-actions', () => ({ fetchStudyPlanSnapshot: () => fetchStudyPlanSnapshot() }))

import * as mod from '../manage-overview'

let fromCalls = 0
function client(getUser: () => Promise<unknown>) {
  return {
    auth: { getUser },
    from() {
      fromCalls++
      const chain: Record<string, unknown> = {}
      for (const m of ['select', 'eq', 'order', 'limit']) chain[m] = () => chain
      chain.maybeSingle = async () => ({ data: null, error: null })
      return chain
    },
  }
}
const result = () => (mod as unknown as { fetchManageOverviewResult: () => Promise<{ kind: string }> }).fetchManageOverviewResult()

beforeEach(() => {
  fromCalls = 0
  createClient.mockReset()
  fetchStudyPlanSnapshot.mockReset()
  fetchStudyPlanSnapshot.mockResolvedValue({ items: [], failed: false, viewerId: 'u1' })
})

describe('fetchManageOverviewResult — 로그인 조회 실패를 비로그인으로 접지 않는다 (T-0413)', () => {
  it('세션 없음이 아닌 오류 → identity_unavailable · 다른 조회 0회', async () => {
    createClient.mockResolvedValue(client(async () => ({ data: { user: null }, error: { name: 'AuthRetryableFetchError', message: 'fetch failed' } })))
    expect((await result()).kind).toBe('identity_unavailable')
    expect(fromCalls).toBe(0)
    expect(fetchStudyPlanSnapshot).not.toHaveBeenCalled()
  })
  it('user 와 AuthApiError 가 함께 와도 → identity_unavailable · 다른 조회 0회 (F01)', async () => {
    createClient.mockResolvedValue(client(async () => ({ data: { user: { id: 'u1' } }, error: { name: 'AuthApiError', message: 'invalid claim' } })))
    expect((await result()).kind).toBe('identity_unavailable')
    expect(fromCalls).toBe(0)
    expect(fetchStudyPlanSnapshot).not.toHaveBeenCalled()
  })
  it('getUser 예외 → identity_unavailable · 다른 조회 0회', async () => {
    createClient.mockResolvedValue(client(async () => { throw new Error('network down') }))
    expect((await result()).kind).toBe('identity_unavailable')
    expect(fromCalls).toBe(0)
  })
  it('AuthSessionMissingError → signed_out', async () => {
    createClient.mockResolvedValue(client(async () => ({ data: { user: null }, error: { name: 'AuthSessionMissingError', message: 'Auth session missing!' } })))
    expect((await result()).kind).toBe('signed_out')
  })
  it('오류 없는 비로그인 → signed_out', async () => {
    createClient.mockResolvedValue(client(async () => ({ data: { user: null }, error: null })))
    expect((await result()).kind).toBe('signed_out')
  })
  it('로그인 성공 → ok + overview (readFailed 계약 그대로)', async () => {
    createClient.mockResolvedValue(client(async () => ({ data: { user: { id: 'u1' } }, error: null })))
    const r = (await result()) as { kind: string; overview?: { readFailed: unknown } }
    expect(r.kind).toBe('ok')
    expect(r.overview?.readFailed).toEqual({ level: false, plan: false, report: false })
  })
})
