// apps/web/src/app/(main)/arcade/ranking/__tests__/ranking-auth-read.test.tsx
// T-0516 — 실제 /arcade/ranking 페이지: 로그인 조회 실패(세션 없음이 아닌 오류 · user 와 함께 온 오류 · 예외)를
//   「랭킹은 로그인하면 볼 수 있어요」로 그리지 않는다. 확인 불가 status + 같은 기간 기본 <a> 다시 불러오기, 내 기록 RPC 0회.
//   세션 없음(AuthSessionMissingError · 오류 없음 user=null)은 기존 로그인 안내 그대로. 순위표 · 기간 정규화 그대로.
//   대역: 서버 Supabase 클라이언트(getUser · rpc) · next/link(data-prefetch 표식) · next/image · CSS. 실제 Auth/DB 없음.
import type { ReactElement, ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

type Auth = { kind: 'ok'; user: { id: string } | null } | { kind: 'error'; name: string; user: { id: string } | null } | { kind: 'throw' }
const h = vi.hoisted(() => ({ auth: { kind: 'ok', user: { id: 'u1' } } as unknown, rpc: [] as string[] }))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: {
      getUser: async () => {
        const a = h.auth as Auth
        if (a.kind === 'throw') throw Error('Failed to fetch')
        if (a.kind === 'error') return { data: { user: a.user }, error: { name: a.name, message: 'controlled' } }
        return { data: { user: a.user }, error: null }
      },
    },
    rpc: async (fn: string, args: { p_period?: string }) => {
      h.rpc.push(`${fn}:${args.p_period}`)
      if (fn === 'game_rank_summary') {
        return { data: [{ module: 'cascade', best_score: 900, plays: 3, my_rank: 1, player_count: 2, percentile: null }], error: null }
      }
      return { data: [], error: null }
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

const setAuth = (a: Auth) => { h.auth = a }
const render = async (period?: string) =>
  renderToStaticMarkup((await RankingPage({ searchParams: period === undefined ? {} : { period } })) as ReactElement)
const GATE = '랭킹은 로그인하면 볼 수 있어요'
const summaryCalls = () => h.rpc.filter((x) => x.startsWith('game_rank_summary')).length
const boardCalls = () => h.rpc.filter((x) => x.startsWith('game_leaderboard')).length
const retryOf = (html: string) => html.match(/<a[^>]*data-testid="ranking-identity-retry"[^>]*>/)?.[0] ?? ''

beforeEach(() => { h.auth = { kind: 'ok', user: { id: 'u1' } }; h.rpc = [] })

describe('로그인 조회 실패 → 확인 불가(로그인 안내 아님) · 내 기록 0회', () => {
  const cases: [string, Auth][] = [
    ['AuthApiError · user 없음', { kind: 'error', name: 'AuthApiError', user: null }],
    ['AuthApiError · user 함께', { kind: 'error', name: 'AuthApiError', user: { id: 'u1' } }],
    ['AuthRetryableFetchError', { kind: 'error', name: 'AuthRetryableFetchError', user: null }],
    ['예외(throw)', { kind: 'throw' }],
  ]
  for (const [name, a] of cases) {
    it(name, async () => {
      setAuth(a)
      const html = await render('month')
      expect(html).not.toContain(GATE)
      expect(html).toMatch(/role="status"[^>]*data-testid="ranking-identity-unavailable"/)
      expect(html).toContain('로그아웃된 것은 아니에요')
      const retry = retryOf(html)
      expect(retry).toContain('href="/arcade/ranking?period=month"')
      expect(retry).toContain('class="rkp-retry"')
      expect(retry).not.toContain('data-prefetch') // 기본 a — next/link 대역 표식 없음
      expect(html).not.toContain('플레이한 게임')
      expect(summaryCalls()).toBe(0)
      expect(boardCalls()).toBe(6) // 순위표는 그대로
      expect(html).toContain('게임별 순위')
    })
  }
  for (const [given, normalized] of [['all', 'all'], ['week', 'week'], ['bogus', 'week'], [undefined, 'week']] as const) {
    it(`기간 정규화 period=${String(given)} → 다시 불러오기 ?period=${normalized}`, async () => {
      setAuth({ kind: 'throw' })
      expect(retryOf(await render(given))).toContain(`href="/arcade/ranking?period=${normalized}"`)
    })
  }
})

describe('기존 경로 그대로', () => {
  it('세션 없음(AuthSessionMissingError) → 로그인 안내 · 내 기록 0회', async () => {
    setAuth({ kind: 'error', name: 'AuthSessionMissingError', user: null })
    const html = await render()
    expect(html).toContain(GATE)
    expect(html).not.toContain('ranking-identity-unavailable')
    expect(summaryCalls()).toBe(0)
  })
  it('오류 없음 · user=null → 로그인 안내', async () => {
    setAuth({ kind: 'ok', user: null })
    const html = await render()
    expect(html).toContain(GATE)
    expect(html).not.toContain('ranking-identity-unavailable')
  })
  it('로그인 → 내 랭크 · 내 기록 1회', async () => {
    const html = await render('all')
    expect(html).toContain('플레이한 게임')
    expect(html).not.toContain(GATE)
    expect(html).not.toContain('ranking-identity-unavailable')
    expect(h.rpc).toContain('game_rank_summary:all')
  })
})
