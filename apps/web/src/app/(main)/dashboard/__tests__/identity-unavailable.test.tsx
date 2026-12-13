// apps/web/src/app/(main)/dashboard/__tests__/identity-unavailable.test.tsx
// T-0413 — /dashboard 실제 page.tsx + 실제 manage-overview.ts 합성. 로그인 조회가 실패하면
//   「로그인하면 성장 기록을…」 대신 읽지 못함 안내 + 직접 다시 불러오기(ManageReadRetry) 하나.
//   대역: Supabase 클라이언트(getUser 통제) · 계획 facade · 다른 두 조회 · 라우터. 실제 Auth/DB 없음.
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
const ctl = vi.hoisted(() => ({ mode: 'error' as 'error' | 'throw' | 'missing' | 'none' | 'ok' | 'user_error', fromCalls: 0, horizon: 'null' as 'null' | 'throw' }))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: {
      getUser: async () => {
        if (ctl.mode === 'throw') throw new Error('controlled rejection')
        if (ctl.mode === 'ok') return { data: { user: { id: 'u1' } }, error: null }
        if (ctl.mode === 'user_error') return { data: { user: { id: 'u1' } }, error: { name: 'AuthApiError', message: 'x' } }
        if (ctl.mode === 'none') return { data: { user: null }, error: null }
        return { data: { user: null }, error: { name: ctl.mode === 'missing' ? 'AuthSessionMissingError' : 'AuthRetryableFetchError', message: 'x' } }
      },
    },
    from(table: string) {
      ctl.fromCalls++
      const chain: Record<string, unknown> = {}
      for (const m of ['select', 'eq', 'order', 'limit']) chain[m] = () => chain
      chain.maybeSingle = async () => ({ data: table === 'user_profiles' ? m0() : null, error: null })
      return chain
    },
  }),
}))
const m0 = () => ({ current_v_level: 4, display_name: '민지' })
vi.mock('@/lib/learner/plan-actions', () => ({ fetchStudyPlanSnapshot: async () => ({ items: [], failed: false, viewerId: 'u1' }) }))
vi.mock('@/lib/learner/memory-horizon', () => ({
  fetchMemoryHorizon: async () => {
    if (ctl.horizon === 'throw') throw new Error('memory-horizon vocabularies 조회 실패: x')
    return null
  },
}))
vi.mock('@/lib/learner/growth-stats', () => ({ fetchGrowthStats: async () => null }))
vi.mock('@/lib/learner/recent-activity-query', () => ({ fetchRecentActivity: async () => null }))
vi.mock('@/components/dashboard/RecentActivity', () => ({ RecentActivity: () => null }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => {} }) }))
vi.mock('next/image', () => ({ default: () => null }))

import DashboardPage from '../page'

const html = async () => renderToStaticMarkup(await DashboardPage())
const SIGNED_OUT = '로그인하면 성장 기록을 볼 수 있어요.'

beforeEach(() => { ctl.fromCalls = 0; ctl.horizon = 'null' })

describe('/dashboard — 로그인 조회 실패는 비로그인 문구가 아니다 (T-0413)', () => {
  for (const mode of ['error', 'throw', 'user_error'] as const) {
    it(`${mode} → 읽지 못함 안내 + 다시 불러오기 1개, 비로그인 문구 없음, 다른 조회 0회`, async () => {
      ctl.mode = mode
      const h = await html()
      expect(h).toContain('data-testid="dashboard-identity-unavailable"')
      expect(h).not.toContain(SIGNED_OUT)
      expect(h.match(/data-testid="manage-read-retry"/g)?.length).toBe(1)
      expect(h).toContain('min-h-11')
      expect(h).toContain('focus-visible:ring-2')
      expect(ctl.fromCalls).toBe(0)
    })
  }
  for (const mode of ['missing', 'none'] as const) {
    it(`${mode} → 기존 비로그인 문구 그대로, 다시 불러오기 없음`, async () => {
      ctl.mode = mode
      const h = await html()
      expect(h).toContain(SIGNED_OUT)
      expect(h).not.toContain('dashboard-identity-unavailable')
      expect(h).not.toContain('manage-read-retry')
    })
  }
  it('ok + 회고 조회 실패(throw) → 화면 전체 오류가 아니라 그 구획만 실패 안내 + 학습 관리 유지', async () => {
    ctl.mode = 'ok'
    ctl.horizon = 'throw'
    const h = await html()
    expect(h).toContain('data-testid="dashboard-horizon-failed"')
    expect(h).toContain('님이 지나온 길')
    expect(h).toContain('학습 관리')
    expect(h.match(/data-testid="manage-read-retry"/g)?.length).toBeGreaterThanOrEqual(1)
  })

  it('ok → 이름 헤더 + 학습 관리, 안내 없음', async () => {
    ctl.mode = 'ok'
    const h = await html()
    expect(h).toContain('님이 지나온 길')
    expect(h).toContain('민지')
    expect(h).not.toContain(SIGNED_OUT)
    expect(h).not.toContain('dashboard-identity-unavailable')
  })
})
