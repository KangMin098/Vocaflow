// apps/web/src/app/(app)/csat/practice/[slug]/__tests__/review-read-failure.test.tsx
// T-0485 — 내 복습 읽기 실패를 「다시 볼 것 없음」으로 숨기지 않는다. 실제 페이지를 SSR 로 그리고 Auth · 연습 서버 읽기만 통제한다.
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  user: 'learner' as string | null,
  pool: ['2022#20', '2020#24'],
  reserved: [] as string[],
  reviews: 'ok' as 'ok' | 'reject',
  sessions: [] as Array<{ item_ref: string; review_at: string }>,
}))
vi.mock('next/navigation', () => ({ notFound: () => { throw new Error('404') }, redirect: (u: string) => { throw new Error(`redirect:${u}`) } }))
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({ auth: { getUser: async () => ({ data: { user: state.user ? { id: state.user } : null } }) } }) }))
vi.mock('@/lib/auth/require-admin', () => ({ getAdminUser: async () => null }))
vi.mock('@/lib/csat/rail-data', () => ({ railExams: async () => [] }))
vi.mock('@/components/csat/home/CsatShell', () => ({ CsatShell: ({ children }: { children: React.ReactNode }) => <main>{children}</main> }))
vi.mock('@/components/knowledge/ClaimPractice', () => ({
  ClaimPractice: ({ pool, reviews }: { pool: { itemId: string }[]; reviews: { itemId: string; due: boolean }[] }) => (
    <div data-testid="claim-practice" data-pool={pool.map((p) => p.itemId).join(',')} data-reviews={reviews.map((r) => `${r.itemId}:${r.due}`).join(',')} />
  ),
}))
vi.mock('@/lib/knowledge/practice', async () => {
  const actual = await vi.importActual<typeof import('@/lib/knowledge/practice')>('@/lib/knowledge/practice')
  return {
    ...actual,
    pendingReviews: (sessions: Array<{ item_ref: string }>) => sessions.map((s) => ({ itemId: s.item_ref, reviewAt: '2026-11-01T00:00:00Z', due: true })),
  }
})
vi.mock('@/lib/knowledge/practice-server', () => ({
  loadPracticePool: async () => state.pool.map((itemId) => ({ itemId, phase: 'practice', kind: 'annotated', examLabel: '2022', no: 20 })),
  practiceReservation: async () => ({ status: 'ok', reserved: new Set(state.reserved) }),
  loadMyAttempts: async () => [],
  loadMyReviewSessions: async () => {
    if (state.reviews === 'reject') throw new Error('내 복습 읽기 실패: controlled')
    return state.sessions
  },
  loadReviewResolvers: async () => [],
}))

import PracticePage from '../page'

const page = async (query: { item?: string; preview?: string; focus?: string } = {}) =>
  renderToStaticMarkup(await PracticePage({ params: { slug: 'claim-support' }, searchParams: query }))

beforeEach(() => {
  Object.assign(state, { user: 'learner', pool: ['2022#20', '2020#24'], reserved: [], reviews: 'ok', sessions: [] })
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

describe('내 복습 읽기 실패 안내', () => {
  it('읽기 거부 → role=status 안내 · 44px 다시 불러오기(같은 주소 · 쿼리 보존) · 연습은 그대로', async () => {
    state.reviews = 'reject'
    const html = await page({ item: '2020#24', focus: 'claim' })
    expect(html).toContain('role="status"')
    expect(html).toContain('내 복습 목록을 지금 불러오지 못했어요. 연습은 그대로 할 수 있어요.')
    const link = html.match(/<a[^>]*data-testid="practice-reviews-reload"[^>]*>/)?.[0] ?? ''
    expect(link).toContain('href="/csat/practice/claim-support?item=2020%2324&amp;focus=claim"')
    expect(link).toContain('min-h-[44px]')
    expect(link).toContain('focus-visible:ring-2')
    expect(html).toContain('data-testid="claim-practice"')
    expect(html.indexOf('practice-reviews-unavailable')).toBeLessThan(html.indexOf('claim-practice'))
  })

  it('쿼리 없음 → 다시 불러오기는 /csat/practice/<slug>', async () => {
    state.reviews = 'reject'
    expect(await page()).toContain('href="/csat/practice/claim-support"')
  })

  it('정상 [] → 안내 없음', async () => {
    const html = await page()
    expect(html).not.toContain('practice-reviews-unavailable')
    expect(html).toContain('data-testid="claim-practice"')
  })

  it('정상 · 다시 볼 날 된 복습 → 안내 없음 · 복습은 그대로 전달', async () => {
    state.sessions = [{ item_ref: '2022#20', review_at: '2026-11-01T00:00:00Z' }]
    const html = await page()
    expect(html).not.toContain('practice-reviews-unavailable')
    expect(html).toContain('data-reviews="2022#20:true"')
  })

  it('연습 문항 0(예약) 경로 → 기존 안내 그대로 · 복습 안내 없음', async () => {
    Object.assign(state, { reserved: [...state.pool], reviews: 'reject' })
    const html = await page()
    expect(html).toContain('data-reason="reserved_for_check"')
    expect(html).not.toContain('practice-reviews-unavailable')
  })

  it('로그인 안 됨 → 로그인 리다이렉트 그대로', async () => {
    state.user = null
    await expect(page()).rejects.toThrow(/^redirect:/)
  })
})
