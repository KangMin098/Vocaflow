// apps/web/src/lib/game/__tests__/leaderboard-read-failure.test.ts
// T-0515 — fetchLeaderboard: RPC 오류 · 예외 · 배열 아님을 「기록 없음(성공한 빈 순위표)」과 구별해 failed:true 로 표시한다.
//   대역: SupabaseClient.rpc. 실제 DB 없음.
import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'

import { fetchLeaderboard } from '@/lib/game/ranking'

let calls: unknown[][] = []
const client = (rpc: () => Promise<unknown>) =>
  ({ rpc: async (fn: string, args: unknown) => { calls.push([fn, args]); return rpc() } }) as unknown as SupabaseClient
const UNAVAILABLE = { module: 'cascade', period: 'week', rows: [], playerCount: 0, me: null, failed: true }

describe('fetchLeaderboard — 조회 실패', () => {
  it('RPC 오류 → failed:true', async () => {
    calls = []
    expect(await fetchLeaderboard(client(async () => ({ data: null, error: { message: 'timeout' } })), 'cascade', 'week', 5)).toEqual(UNAVAILABLE)
    expect(calls).toEqual([['game_leaderboard', { p_module: 'cascade', p_period: 'week', p_limit: 5 }]])
  })
  it('예외(throw) → failed:true', async () => {
    expect(await fetchLeaderboard(client(async () => { throw Error('Failed to fetch') }), 'cascade', 'week', 5)).toEqual(UNAVAILABLE)
  })
  it('배열 아님 → failed:true', async () => {
    expect(await fetchLeaderboard(client(async () => ({ data: { x: 1 }, error: null })), 'cascade', 'week', 5)).toEqual(UNAVAILABLE)
  })
})

describe('fetchLeaderboard — 성공은 그대로', () => {
  it('성공한 빈 배열 → 진짜 빈 순위표(failed 없음)', async () => {
    const b = await fetchLeaderboard(client(async () => ({ data: [], error: null })), 'cascade', 'month', 5)
    expect(b).toEqual({ module: 'cascade', period: 'month', rows: [], playerCount: 0, me: null })
    expect('failed' in b).toBe(false)
  })
  it('행 있음 → 순위 · 인원 · me 그대로', async () => {
    const b = await fetchLeaderboard(
      client(async () => ({
        data: [
          { rank: 1, label: 'A', best_score: 900, plays: '3', best_accuracy: '0.9', last_played: '2026-11-01', is_me: false, player_count: 2 },
          { rank: 2, label: '나', best_score: 500, plays: 1, best_accuracy: null, last_played: null, is_me: true, player_count: 2 },
        ],
        error: null,
      })),
      'cascade',
      'all',
      5,
    )
    expect(b.failed).toBeUndefined()
    expect(b.playerCount).toBe(2)
    expect(b.rows.map((r) => [r.rank, r.label, r.bestScore, r.plays])).toEqual([[1, 'A', 900, 3], [2, '나', 500, 1]])
    expect(b.me?.label).toBe('나')
  })
})
