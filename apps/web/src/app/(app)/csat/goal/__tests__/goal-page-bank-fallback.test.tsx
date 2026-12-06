// apps/web/src/app/(app)/csat/goal/__tests__/goal-page-bank-fallback.test.tsx
//
// S51(작업 F B-W1) — 목표 화면 페이지: 교재 조회만 실패하면 화면(GoalReachScreen)을 그대로 내고 교재만 failed 로 넘긴다.
//   목표 자체(loadGoalReachView)가 실패하면 기존 계약대로 「기록을 불러오지 못했어요」 — 이번에 「다시 불러오기」 링크만 더했다. 로그인 확인 실패도 그대로.
import type { ReactElement, ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
const h = vi.hoisted(() => ({ goalFails: false, bankFails: false, identity: 'user' as string }))
vi.mock('next/navigation', () => ({ redirect: (to: string) => { throw new Error(`redirect ${to}`) } }))
vi.mock('@/lib/csat/diagnosis/learner', () => ({ learnerSession: async () => ({ userId: 'u1', identity: h.identity }) }))
vi.mock('@/lib/csat/map/v5/engine', async (orig) => ({ ...(await orig<typeof import('@/lib/csat/map/v5/engine')>()), isV5: () => true, kice3Only: () => false }))
vi.mock('@/lib/csat/map/v5/check-server', () => ({ loadShortChecksView: async () => ({ available: false }) }))
vi.mock('@/lib/csat/rail-data', () => ({ railExams: async () => [] }))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => ({}) }))
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({}) }))
vi.mock('@/components/csat/goal/GoalReachScreen', () => ({ GoalReachScreen: () => null }))
vi.mock('@/lib/csat/map/v5/server', () => ({
  goalNow: () => new Date('2026-11-03T03:00:00.000Z'),
  basicsImpactOf: () => null,
  loadGoalReachView: async () => {
    if (h.goalFails) throw new TypeError('fetch failed')
    return { view: { stage: 'ready', lines: [{ cell: 'R3-D2', method: 'basic', material: 'past_items', itemsPerWeek: 8, weeks: 2, check: 'biweekly', source: 'learner', included: true }], progress: null }, data: { basis: { current: 'kice3' }, exams: [], goal: null, sessions: [], scoreRecords: [], plan: null, held: { sheets: 0, failed: false } } }
  },
}))
vi.mock('@/lib/csat/map/v5/bank-server', async (orig) => ({
  ...(await orig<typeof import('@/lib/csat/map/v5/bank-server')>()),
  bankClient: async () => ({ rpc: async () => { if (h.bankFails) throw new TypeError('fetch failed'); return { data: [], error: null } } }),
}))

import { GoalReachScreen } from '@/components/csat/goal/GoalReachScreen'
import GoalReachPage from '../page'

const screenOf = (el: ReactElement): Record<string, unknown> | null => {
  const kids = ([] as ReactNode[]).concat((el.props as { children?: ReactNode }).children ?? [])
  const hit = kids.find((k): k is ReactElement => !!k && typeof k === 'object' && 'type' in k && k.type === GoalReachScreen)
  return hit ? (hit.props as Record<string, unknown>) : null
}

describe('목표 화면 페이지 — 교재만 실패 · 목표 실패 구분', () => {
  // 새 화면 스위치는 이 계약(교재만 실패 · 목표 실패 구분)과 무관하다 — `.env.local` 의 CSAT_MAP_SCREEN_V2=1 이 들어오면
  // 새 화면 전용 읽기(evidenceSheetsOf → view.map.window)가 이 최소 픽스처에 없는 값을 읽어 catch 로 빠졌다(2건 실패의 원인). 스위치를 꺼서 고정한다
  beforeEach(() => { vi.stubEnv('CSAT_MAP_SCREEN_V2', '0'); h.goalFails = false; h.bankFails = false; h.identity = 'user'; vi.spyOn(console, 'error').mockImplementation(() => {}) })
  afterEach(() => { vi.unstubAllEnvs() })
  it('정상: 화면을 내고 교재는 failed 없음', async () => {
    const props = screenOf((await GoalReachPage({})) as ReactElement)
    expect(props).not.toBeNull()
    expect((props!.bank as { failed?: true }).failed).toBeUndefined()
  })
  it('교재 조회만 실패: 화면은 그대로 · 교재만 failed', async () => {
    h.bankFails = true
    const props = screenOf((await GoalReachPage({})) as ReactElement)
    expect(props).not.toBeNull()
    expect(props!.bank).toMatchObject({ failed: true, offers: {}, week: null })
    expect((props!.initial as { stage: string }).stage).toBe('ready')
  })
  it('목표 자체 조회 실패: 「기록을 불러오지 못했어요」 + 다시 불러오기 링크(기존 계약)', async () => {
    h.goalFails = true
    const html = renderToStaticMarkup((await GoalReachPage({})) as ReactElement)
    expect(html).toContain('기록을 불러오지 못했어요')
    expect(html).toContain('href="/csat/goal"')
    expect(html).toContain('data-testid="goal-reload"')
  })
  it('로그인 확인 실패는 그대로', async () => {
    h.identity = 'unavailable'
    expect(renderToStaticMarkup((await GoalReachPage({})) as ReactElement)).toContain('로그인 정보를 지금 확인하지 못했어요')
  })
})
