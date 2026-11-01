// apps/web/src/lib/learner/__tests__/weekly-report-read.test.ts
// fetchRecentReports 읽기 계약 — 읽지 못한 것을 「리포트 없음」([])으로 바꾸지 않는다. 읽기는 upsert 하지 않는다.
import { beforeEach, describe, expect, it, vi } from 'vitest'

interface Call { method: string; args: unknown[] }
const state: {
  user: { id: string } | null
  authError: unknown
  authThrows: boolean
  result: { data: unknown; error: unknown }
  queryThrows: boolean
  calls: Call[]
} = { user: null, authError: null, authThrows: false, result: { data: [], error: null }, queryThrows: false, calls: [] }

function chain() {
  const q: Record<string, unknown> = {}
  for (const m of ['from', 'select', 'eq', 'order', 'upsert', 'insert', 'update', 'delete']) {
    q[m] = (...args: unknown[]) => { state.calls.push({ method: m, args }); return q }
  }
  q.limit = (...args: unknown[]) => {
    state.calls.push({ method: 'limit', args })
    if (state.queryThrows) return Promise.reject(new Error('network'))
    return Promise.resolve(state.result)
  }
  return q
}

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: {
      getUser: async () => {
        if (state.authThrows) throw new Error('auth down')
        return { data: { user: state.user }, error: state.authError }
      },
    },
    from: (...args: unknown[]) => (chain().from as (...a: unknown[]) => unknown)(...args),
  }),
}))

import { fetchRecentReports } from '../weekly-report'

const ROW = { week_start: '2026-10-26', total_minutes: 1, total_words: 2, total_reviews: 3, by_module: {}, empathetic_note: null, generated_at: 'x' }

beforeEach(() => {
  state.user = { id: 'user-a' }
  state.authError = null
  state.authThrows = false
  state.result = { data: [], error: null }
  state.queryThrows = false
  state.calls = []
})

describe('fetchRecentReports 읽기 결과', () => {
  it('성공 [] 은 ok + 빈 목록', async () => {
    expect(await fetchRecentReports(8)).toEqual({ status: 'ok', reports: [] })
  })

  it('성공 행은 ok + 그대로, 자기 user_id · 최신순 · limit 유지', async () => {
    state.result = { data: [ROW], error: null }
    expect(await fetchRecentReports(8)).toEqual({ status: 'ok', reports: [ROW] })
    expect(state.calls).toEqual([
      { method: 'from', args: ['weekly_reports'] },
      { method: 'select', args: ['week_start, total_minutes, total_words, total_reviews, by_module, empathetic_note, generated_at'] },
      { method: 'eq', args: ['user_id', 'user-a'] },
      { method: 'order', args: ['week_start', { ascending: false }] },
      { method: 'limit', args: [8] },
    ])
  })

  it('조회 오류는 error — [] 로 삼키지 않는다', async () => {
    state.result = { data: null, error: { message: 'permission denied' } }
    expect(await fetchRecentReports()).toEqual({ status: 'error' })
  })

  it('조회 throw 는 error', async () => {
    state.queryThrows = true
    expect(await fetchRecentReports()).toEqual({ status: 'error' })
  })

  it('사용자 없음 · 인증 오류는 unauthenticated 이고 조회하지 않는다', async () => {
    state.user = null
    expect(await fetchRecentReports()).toEqual({ status: 'unauthenticated' })
    state.user = { id: 'user-a' }
    state.authError = { message: 'jwt expired' }
    expect(await fetchRecentReports()).toEqual({ status: 'unauthenticated' })
    expect(state.calls).toEqual([])
  })

  it('인증 throw 는 error', async () => {
    state.authThrows = true
    expect(await fetchRecentReports()).toEqual({ status: 'error' })
  })

  it('읽기는 쓰기 메서드를 부르지 않는다', async () => {
    state.result = { data: [ROW], error: null }
    await fetchRecentReports()
    expect(state.calls.some((c) => ['upsert', 'insert', 'update', 'delete'].includes(c.method))).toBe(false)
  })
})
