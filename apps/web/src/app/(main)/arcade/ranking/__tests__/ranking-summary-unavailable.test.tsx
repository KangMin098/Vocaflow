// apps/web/src/app/(main)/arcade/ranking/__tests__/ranking-summary-unavailable.test.tsx
// T-0482 — 실제 /arcade/ranking 페이지(+ 실제 fetchRankSummary · RankingBoard): 내 기록 조회 실패를 「이 기간에는 아직 기록이 없어요」로 그리지 않는다.
//   대역: 서버 Supabase 클라이언트(getUser · rpc game_rank_summary / game_leaderboard) · next/link · next/image · CSS import. 실제 Auth/DB 없음.
import type { ReactElement, ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ user: { id: 'u1' } as { id: string } | null, summary: { data: [] as unknown, error: null as unknown } as { data: unknown; error: unknown } | 'throw', rpc: [] as string[] }))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: h.user }, error: null }) },
    rpc: async (fn: string) => {
      h.rpc.push(fn)
      if (fn === 'game_rank_summary') { if (h.summary === 'throw') throw Error('Failed to fetch'); return h.summary }
      return { data: [], error: null }
    },
  }),
}))
vi.mock('next/link', async () => {
  const { createElement } = await import('react')
  return { default: ({ href, prefetch, children, ...rest }: { href: string; prefetch?: boolean; children: ReactNode }) => createElement('a', { ...rest, href, 'data-prefetch': String(prefetch) }, children) }
})
vi.mock('next/image', async () => {
  const { createElement } = await import('react')
  return { default: ({ src, alt }: { src: string; alt: string }) => createElement('img', { src, alt }) }
})
vi.mock('@/components/game/ranking-reference.css', () => ({}))

import RankingPage from '../page'

const EMPTY = '이 기간에는 아직 기록이 없어요'
const render = async (period = 'week') => renderToStaticMarkup((await RankingPage({ searchParams: { period } })) as ReactElement)

beforeEach(() => { h.user = { id: 'u1' }; h.summary = { data: [], error: null }; h.rpc = [] })

describe('/arcade/ranking — 내 기록 조회 실패', () => {
  for (const [name, s] of [['RPC 오류', { data: null, error: { message: 'timeout' } }], ['형식 어긋남', { data: { x: 1 }, error: null }], ['요청 거부', 'throw']] as const) {
    it(`${name} → 「기록 없음」 대신 실패 status · 같은 기간 다시 불러오기`, async () => {
      h.summary = s as typeof h.summary
      const html = await render('month')
      expect(html).not.toContain(EMPTY)
      expect(html).toContain('data-testid="rank-summary-unavailable"')
      expect(html).toMatch(/role="status"[^>]*data-testid="rank-summary-unavailable"/)
      expect(html).toContain('기록이 사라진 것은 아니에요')
      const retry = html.match(/<a[^>]*data-testid="rank-summary-retry"[^>]*>/)?.[0] ?? ''
      expect(retry).toContain('href="/arcade/ranking?period=month"')
      expect(retry).toContain('class="rkp-retry"')
      // 다시 불러오기는 기본 <a> 다(T-0482 F01) — 같은 주소의 next/link 는 서버를 다시 읽지 않는다(T-0418).
      //   대역 next/link 는 data-prefetch 를 붙이므로, 그 표식이 없으면 Link 가 아니다.
      expect(retry).not.toContain('data-prefetch')
      expect(html).not.toContain('플레이한 게임')
      expect(html).toContain('게임별 순위')
    })
  }
})

describe('기존 경로 그대로', () => {
  it('빈 성공 → 기록 없음 안내', async () => {
    const html = await render()
    expect(html).toContain(EMPTY)
    expect(html).not.toContain('rank-summary-unavailable')
  })
  it('성공 → 통계 · 내 게임 행', async () => {
    h.summary = { data: [{ module: 'cascade', best_score: 900, plays: 12, my_rank: 1, player_count: 3, percentile: 50 }], error: null }
    const html = await render()
    expect(html).toContain('플레이한 게임')
    expect(html).toContain('href="/play/cascade"')
    expect(html).not.toContain(EMPTY)
    expect(html).not.toContain('rank-summary-unavailable')
  })
  it('비로그인 → 로그인 안내 · 내 기록 조회 0회', async () => {
    h.user = null
    const html = await render()
    expect(html).toContain('랭킹은 로그인하면 볼 수 있어요')
    expect(html).not.toContain('rank-summary-unavailable')
    expect(h.rpc).not.toContain('game_rank_summary')
  })
})
