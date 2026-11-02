// apps/web/src/app/(main)/arcade/ranking/__tests__/ranking-board-unavailable.test.tsx
// T-0515 — 실제 /arcade/ranking 페이지 → 실제 fetchLeaderboard → 실제 RankingBoard: 순위표 조회 실패를 「기록이 아직 없어요 — 첫 기록…」로
//   그리지 않는다. 한 장의 실패가 다른 순위표 · 내 랭크 요약을 지우지 않는다. 다시 불러오기는 같은 기간의 기본 <a>(Next Link 아님).
//   대역: 서버 Supabase 클라이언트(getUser · rpc) — 게임별 결과를 섞어 준다 · next/link(data-prefetch 표식) · next/image · CSS. 실제 Auth/DB 없음.
import type { ReactElement, ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

type Plan = 'error' | 'throw' | 'nonarray' | 'empty' | 'rows'
const h = vi.hoisted(() => ({ plans: {} as Record<string, string>, periods: [] as string[] }))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: 'u1' } }, error: null }) },
    rpc: async (fn: string, args: { p_module?: string; p_period?: string }) => {
      if (fn === 'game_rank_summary') {
        return { data: [{ module: 'cascade', best_score: 900, plays: 3, my_rank: 1, player_count: 2, percentile: null }], error: null }
      }
      h.periods.push(String(args.p_period))
      const plan = h.plans[String(args.p_module)] ?? 'empty'
      if (plan === 'throw') throw Error('Failed to fetch')
      if (plan === 'error') return { data: null, error: { message: 'timeout' } }
      if (plan === 'nonarray') return { data: { x: 1 }, error: null }
      if (plan === 'empty') return { data: [], error: null }
      return {
        data: [
          { rank: 1, label: 'Mina', best_score: 900, plays: 3, best_accuracy: null, last_played: null, is_me: true, player_count: 2 },
          { rank: 2, label: 'Joon', best_score: 700, plays: 1, best_accuracy: null, last_played: null, is_me: false, player_count: 2 },
        ],
        error: null,
      }
    },
  }),
}))
vi.mock('next/link', async () => {
  const { createElement } = await import('react')
  return {
    default: ({ href, prefetch, children, ...rest }: { href: string; prefetch?: boolean; children: ReactNode }) =>
      createElement('a', { ...rest, href, 'data-prefetch': String(prefetch) }, children),
  }
})
vi.mock('next/image', async () => {
  const { createElement } = await import('react')
  return { default: ({ src, alt }: { src: string; alt: string }) => createElement('img', { src, alt }) }
})
vi.mock('@/components/game/ranking-reference.css', () => ({}))

import RankingPage from '../page'

const plan = (p: Record<string, Plan>) => { h.plans = p }
const render = async (period?: string) =>
  renderToStaticMarkup((await RankingPage({ searchParams: period === undefined ? {} : { period } })) as ReactElement)
/** 게임 하나의 순위표 section — aria-label 「<이름> 순위표」 */
const board = (html: string, name: string) =>
  html.match(new RegExp(`<section class="rk" aria-label="${name} 순위표">[\\s\\S]*?</section>`))?.[0] ?? ''
const retryOf = (b: string) => b.match(/<a[^>]*data-testid="ranking-board-retry"[^>]*>/)?.[0] ?? ''
const FIRST = '첫 기록을 남기면'

beforeEach(() => { h.plans = {}; h.periods = [] })

describe('섞인 결과 — 실패 순위표만 실패로, 나머지 · 요약은 그대로', () => {
  it('cascade 행 · ghost-race 오류 · word-economy 예외 · 나머지 진짜 빈 순위표', async () => {
    plan({ cascade: 'rows', 'ghost-race': 'error', 'word-economy': 'throw' })
    const html = await render('month')
    const cascade = board(html, 'Cascade')
    expect(cascade).toContain('Mina')
    expect(cascade).toContain('Joon')
    expect(cascade).not.toContain('ranking-board-unavailable')
    for (const name of ['Ghost Race', 'Word Economy']) {
      const b = board(html, name)
      expect(b).toMatch(/role="status"[^>]*data-testid="ranking-board-unavailable"/)
      expect(b).not.toContain(FIRST)
      expect(b).not.toContain('참가자')
      const retry = retryOf(b)
      expect(retry).toContain('href="/arcade/ranking?period=month"')
      expect(retry).toContain('class="rk-retry"')
      expect(retry).not.toContain('data-prefetch') // 기본 a — next/link 대역 표식 없음
    }
    // 진짜 빈 순위표(성공한 [])는 그대로 「첫 기록」 안내 — 6장 중 행 1 · 실패 2 · 빈 3
    expect(html.match(/첫 기록을 남기면/g)?.length).toBe(3)
    // 내 랭크 요약은 그대로(조회 성공)
    expect(html).toContain('플레이한 게임')
    expect(html).not.toContain('rank-summary-unavailable')
    expect(h.periods.every((p) => p === 'month')).toBe(true)
  })

  it('배열 아님 → 실패 표시', async () => {
    plan({ cascade: 'nonarray' })
    const b = board(await render('week'), 'Cascade')
    expect(b).toContain('ranking-board-unavailable')
    expect(b).not.toContain(FIRST)
  })
})

describe('기간 정규화 · 진짜 빈 상태 그대로', () => {
  for (const [given, normalized] of [['all', 'all'], ['week', 'week'], ['month', 'month'], ['bogus', 'week'], [undefined, 'week']] as const) {
    it(`period=${String(given)} → 실패 순위표의 다시 불러오기는 ?period=${normalized}`, async () => {
      plan({ cascade: 'error' })
      const b = board(await render(given), 'Cascade')
      expect(retryOf(b)).toContain(`href="/arcade/ranking?period=${normalized}"`)
      expect(h.periods.every((p) => p === normalized)).toBe(true)
    })
  }
  it('전부 성공한 빈 순위표 → 실패 표시 없음 · 첫 기록 안내', async () => {
    const html = await render('week')
    expect(html).not.toContain('ranking-board-unavailable')
    expect(html).toContain(FIRST)
  })
})
