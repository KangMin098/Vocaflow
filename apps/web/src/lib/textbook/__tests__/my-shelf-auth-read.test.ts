// apps/web/src/lib/textbook/__tests__/my-shelf-auth-read.test.ts
// T-0434 — fetchMyTextbooks: 신원 조회 실패(세션 없음 외의 오류 · 거부)를 비로그인으로 뭉개지 않는다.
//   서버 클라이언트는 대역(double) — 실제 Auth · DB 요청 0. 담김 조회 횟수를 센다.
import { beforeEach, describe, expect, it, vi } from 'vitest'

const st = vi.hoisted(() => ({
  mode: 'user' as 'user' | 'guest' | 'auth-error' | 'auth-throws' | 'auth-missing',
  queries: 0,
  rows: [] as { step: number }[],
  tableError: null as null | { message: string },
}))

vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: {
      getUser: async () => {
        if (st.mode === 'auth-throws') throw new Error('auth service down')
        if (st.mode === 'auth-error') return { data: { user: null }, error: { name: 'AuthRetryableFetchError', message: 'fetch failed', status: 0 } }
        if (st.mode === 'auth-missing') return { data: { user: null }, error: { name: 'AuthSessionMissingError', message: 'Auth session missing!' } }
        if (st.mode === 'guest') return { data: { user: null }, error: null }
        return { data: { user: { id: 'u1' } }, error: null }
      },
    },
    from: () => {
      st.queries++
      const q = {
        select: () => q,
        eq: () => q,
        order: async () => ({ data: st.tableError ? null : st.rows, error: st.tableError }),
      }
      return q
    },
  }),
}))

import { fetchMyTextbooks } from '../my-shelf-query'

beforeEach(() => {
  st.queries = 0
  st.rows = []
  st.tableError = null
})

describe('fetchMyTextbooks — 신원 조회 실패는 비로그인이 아니다', () => {
  it('(a) resolved 오류(AuthRetryableFetchError) → available:false · 담김 조회 0', async () => {
    st.mode = 'auth-error'
    await expect(fetchMyTextbooks()).resolves.toEqual({ steps: [], available: false, signedIn: false })
    expect(st.queries).toBe(0)
  })

  it('(b) getUser 거부 → 던지지 않고 available:false · 담김 조회 0', async () => {
    st.mode = 'auth-throws'
    await expect(fetchMyTextbooks()).resolves.toEqual({ steps: [], available: false, signedIn: false })
    expect(st.queries).toBe(0)
  })

  it.each([
    ['세션 없음(AuthSessionMissingError)', 'auth-missing'],
    ['user null · 오류 없음', 'guest'],
  ] as const)('(c) %s → 기존 비로그인 그대로(available:true · signedIn:false · 조회 0)', async (_n, mode) => {
    st.mode = mode
    await expect(fetchMyTextbooks()).resolves.toEqual({ steps: [], available: true, signedIn: false })
    expect(st.queries).toBe(0)
  })

  it('(d) 로그인 → 담긴 계단 · 표 오류는 기존대로 available:false · signedIn:true', async () => {
    st.mode = 'user'
    st.rows = [{ step: 1 }, { step: 3 }]
    await expect(fetchMyTextbooks()).resolves.toEqual({ steps: [1, 3], available: true, signedIn: true })
    expect(st.queries).toBe(1)
    st.tableError = { message: 'relation does not exist' }
    await expect(fetchMyTextbooks()).resolves.toEqual({ steps: [], available: false, signedIn: true })
    expect(st.queries).toBe(2)
  })
})
