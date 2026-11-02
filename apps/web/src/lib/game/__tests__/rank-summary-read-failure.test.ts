// apps/web/src/lib/game/__tests__/rank-summary-read-failure.test.ts
// T-0482 — fetchRankSummary: 조회 오류 · 형식 어긋남 · 요청 거부를 「기록 없음(빈 rows)」과 구별해 failed:true 로 돌려준다.
//   대역: SupabaseClient.rpc. 실제 DB 없음.
import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'

import { fetchRankSummary } from '@/lib/game/ranking'

const client = (rpc: () => Promise<unknown>) => ({ rpc: async (fn: string, args: unknown) => { calls.push([fn, args]); return rpc() } }) as unknown as SupabaseClient
let calls: unknown[][] = []

describe('fetchRankSummary', () => {
  it('RPC 오류 → failed:true', async () => {
    calls = []
    expect(await fetchRankSummary(client(async () => ({ data: null, error: { message: 'timeout' } })), 'week')).toEqual({ rows: [], failed: true })
    expect(calls).toEqual([['game_rank_summary', { p_period: 'week' }]])
  })
  it('배열이 아닌 data → failed:true', async () => {
    expect(await fetchRankSummary(client(async () => ({ data: { x: 1 }, error: null })), 'week')).toEqual({ rows: [], failed: true })
  })
  it('요청 거부(throw) → failed:true', async () => {
    expect(await fetchRankSummary(client(async () => { throw Error('Failed to fetch') }), 'week')).toEqual({ rows: [], failed: true })
  })
  it('빈 배열 → 기록 없음(failed:false)', async () => {
    expect(await fetchRankSummary(client(async () => ({ data: [], error: null })), 'week')).toEqual({ rows: [], failed: false })
  })
  it('정상 → 카탈로그 게임만 · 숫자 변환 · failed:false', async () => {
    const r = await fetchRankSummary(client(async () => ({ data: [
      { module: 'cascade', best_score: 900, plays: '12', my_rank: 1, player_count: '3', percentile: '50' },
      { module: 'not-a-game', best_score: 1, plays: 1, my_rank: 1, player_count: 1, percentile: null },
    ], error: null })), 'week')
    expect(r.failed).toBe(false)
    expect(r.rows).toEqual([{ module: 'cascade', bestScore: 900, plays: 12, myRank: 1, playerCount: 3, percentile: 50 }])
  })
})
