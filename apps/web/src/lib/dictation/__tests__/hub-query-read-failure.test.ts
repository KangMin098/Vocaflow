// apps/web/src/lib/dictation/__tests__/hub-query-read-failure.test.ts
// T-0443 — /dictate 허브: 기록 조회(개요 · 약점 · 최근 세션)가 실패하면 「아직 없어요」가 아니라 실패(failed)로 내린다.
// 대역 클라이언트 — 실제 Auth · DB 요청 0. 자료 목록 · 오늘의 5문장은 이 작업 범위 밖이라 고정값으로 둔다.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'

vi.mock('server-only', () => ({}))
vi.mock('../catalog', () => ({ fetchDictationCatalog: async () => ({ books: [], scripts: [], sets: [] }) }))
vi.mock('../daily', () => ({ buildDailyDictation: async () => null }))

import { loadDictationHubData } from '../hub-query'
import { fetchDictationOverview } from '../reads'

type Res = { data: unknown; error: unknown } | 'throw'
const OVERVIEW = { streak: 3, span: 7, weekly_accuracy: 80, total_sentences: 120, total_sessions: 30, best_accuracy: 98 }
const SESSION = {
  id: 's-1', title: 'T', source_kind: 'text', avg_accuracy: 90, completed_items: 5, total_items: 5,
  completed_at: '2026-11-01T01:00:00Z', started_at: '2026-11-01T00:00:00Z', resume_item_index: 0,
}

let fx: { overview: Res; weakness: Res; sessions: Res }
const settle = async (r: Res) => {
  if (r === 'throw') throw new Error('network down')
  return r
}
function fake(): SupabaseClient {
  return {
    auth: { getUser: async () => ({ data: { user: { id: 'u-1' } }, error: null }) },
    rpc: (fn: string) => settle(fn === 'dictation_overview' ? fx.overview : fn === 'dictation_weakness' ? fx.weakness : { data: null, error: null }),
    from: () => {
      const c: Record<string, unknown> = {}
      for (const m of ['select', 'eq', 'is', 'not', 'order', 'in']) c[m] = () => c
      c.limit = () => settle(fx.sessions)
      return c
    },
  } as unknown as SupabaseClient
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  fx = { overview: { data: OVERVIEW, error: null }, weakness: { data: [], error: null }, sessions: { data: [SESSION], error: null } }
})

describe('loadDictationHubData — 기록 조회 실패는 빈 기록이 아니다', () => {
  it('(a) 개요 RPC 오류 → failed', async () => {
    fx.overview = { data: null, error: { message: 'timeout' } }
    expect((await loadDictationHubData(fake(), 'u-1')).failed).toBe(true)
  })
  it('(b) 개요 RPC 예외 → failed', async () => {
    fx.overview = 'throw'
    expect((await loadDictationHubData(fake(), 'u-1')).failed).toBe(true)
  })
  it('(c) 약점 RPC 데이터 null(오류 없음) → failed', async () => {
    fx.weakness = { data: null, error: null }
    expect((await loadDictationHubData(fake(), 'u-1')).failed).toBe(true)
  })
  it('(d) 최근 세션 조회 오류 → failed', async () => {
    fx.sessions = { data: null, error: { message: '503' } }
    const d = await loadDictationHubData(fake(), 'u-1')
    expect(d.failed).toBe(true)
    // 실패 데이터는 0 을 「센 값」으로 내놓지 않는다 — 화면은 failed 로 「—」 · 다시 시도를 그린다
    expect(d.recent).toEqual([])
  })
})

describe('확인된 결과는 그대로', () => {
  it('(e) 모두 성공 · 빈 기록 → failed 아님 · 0 문항(진짜 빈 상태)', async () => {
    fx = { overview: { data: { ...OVERVIEW, total_sessions: 0, streak: 0 }, error: null }, weakness: { data: [], error: null }, sessions: { data: [], error: null } }
    const d = await loadDictationHubData(fake(), 'u-1')
    expect(d.failed).toBe(false)
    expect(d.overview.totalSessions).toBe(0)
    expect(d.recent).toEqual([])
  })
  it('모두 성공 · 기록 있음 → 값 그대로', async () => {
    const d = await loadDictationHubData(fake(), 'u-1')
    expect(d.failed).toBe(false)
    expect(d.overview).toMatchObject({ totalSessions: 30, streak: 3, span: 7 })
    expect(d.recent.map((r) => r.id)).toEqual(['s-1'])
  })
  it('(f) 설정 화면이 쓰는 관대한 개요는 오류에 기존대로 빈 개요', async () => {
    fx.overview = { data: null, error: { message: 'timeout' } }
    expect(await fetchDictationOverview(fake())).toMatchObject({ totalSessions: 0, streak: 0, span: 0 })
  })
})
