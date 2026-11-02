// apps/web/src/lib/learner/__tests__/manage-overview-read-failure.test.ts
// T-0396 — 「학습 관리」 overview 의 조회 실패는 「미진단 · 계획 없음 · 리포트 없음」이 아니다.
//   실제 manage-overview.ts 를 부른다 — Supabase 클라이언트와 계획 facade 만 대역으로 막는다.
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
const createClient = vi.fn()
vi.mock('@/lib/supabase/server', () => ({ createClient: () => createClient() }))
const fetchStudyPlanSnapshot = vi.fn()
const fetchStudyPlanItems = vi.fn()
vi.mock('../plan-actions', () => ({
  fetchStudyPlanSnapshot: () => fetchStudyPlanSnapshot(),
  fetchStudyPlanItems: () => fetchStudyPlanItems(),
}))

import { fetchManageOverview } from '../manage-overview'

type Res = { data: unknown; error: unknown }
const OK = (data: unknown): Res => ({ data, error: null })
const ERR: Res = { data: null, error: { message: 'boom', code: '500' } }

const PLAN = [{ id: 'p1', title: 'Book A', modules: ['text', 'flashcard'] }, { id: 'p2', title: 'Book B', modules: ['dictation'] }]

/** 표마다 maybeSingle() 결과를 돌려주는 체인 대역 */
function client(tables: Record<string, Res>) {
  return {
    auth: { getUser: async () => ({ data: { user: { id: 'u1' } }, error: null }) },
    from(table: string) {
      const chain: Record<string, unknown> = {}
      for (const m of ['select', 'eq', 'order', 'limit']) chain[m] = () => chain
      chain.maybeSingle = async () => tables[table] ?? OK(null)
      return chain
    },
  }
}

const ALL_OK = {
  user_profiles: OK({ current_v_level: 5, display_name: '민지' }),
  user_stats: OK({ known_word_count: 12, current_streak: 3 }),
  daily_activity: OK({ total_words: 7 }),
  weekly_reports: OK({ week_start: '2026-10-26', total_words: 40, empathetic_note: null }),
}

beforeEach(() => {
  createClient.mockReset()
  fetchStudyPlanSnapshot.mockReset()
  fetchStudyPlanItems.mockReset()
  fetchStudyPlanSnapshot.mockResolvedValue({ items: PLAN, failed: false, viewerId: 'u1' })
  fetchStudyPlanItems.mockResolvedValue(PLAN)
})

describe('fetchManageOverview — 조회 실패를 빈 값으로 바꾸지 않는다 (T-0396)', () => {
  it('모두 성공: 기존 값 그대로, 실패 표시는 모두 false', async () => {
    createClient.mockResolvedValue(client(ALL_OK))
    const o = await fetchManageOverview()
    expect(o).toMatchObject({
      userName: '민지',
      vLevel: 5,
      plan: { itemCount: 2, activityCount: 3 },
      latestReport: { week_start: '2026-10-26', total_words: 40 },
      readFailed: { level: false, plan: false, report: false },
    })
  })

  it('진단 수준 조회 오류 → readFailed.level (미진단으로 접지 않는다)', async () => {
    createClient.mockResolvedValue(client({ ...ALL_OK, user_profiles: ERR }))
    const o = await fetchManageOverview()
    expect(o?.readFailed).toEqual({ level: true, plan: false, report: false })
    expect(o?.vLevel).toBeNull()
  })

  it('진짜 미진단(조회 성공 · 행 없음 · V0) → readFailed.level false', async () => {
    for (const row of [null, { current_v_level: 0, display_name: 'x' }]) {
      createClient.mockResolvedValue(client({ ...ALL_OK, user_profiles: OK(row) }))
      const o = await fetchManageOverview()
      expect(o?.readFailed.level).toBe(false)
      expect(o?.vLevel).toBeNull()
    }
  })

  it('계획 조회 실패(facade failed) → readFailed.plan, 계획 없음으로 접지 않는다', async () => {
    createClient.mockResolvedValue(client(ALL_OK))
    fetchStudyPlanSnapshot.mockResolvedValue({ items: [], failed: true, viewerId: 'u1' })
    fetchStudyPlanItems.mockResolvedValue([])
    const o = await fetchManageOverview()
    expect(o?.readFailed).toEqual({ level: false, plan: true, report: false })
    expect(o?.plan).toBeNull()
  })

  it('계획 조회 성공 0건 → readFailed.plan false · plan null(기존 「계획 세우기」 유지)', async () => {
    createClient.mockResolvedValue(client(ALL_OK))
    fetchStudyPlanSnapshot.mockResolvedValue({ items: [], failed: false, viewerId: 'u1' })
    fetchStudyPlanItems.mockResolvedValue([])
    const o = await fetchManageOverview()
    expect(o?.readFailed.plan).toBe(false)
    expect(o?.plan).toBeNull()
  })

  it('리포트 조회 오류 → readFailed.report, 성공 0건은 false', async () => {
    createClient.mockResolvedValue(client({ ...ALL_OK, weekly_reports: ERR }))
    expect((await fetchManageOverview())?.readFailed).toEqual({ level: false, plan: false, report: true })
    createClient.mockResolvedValue(client({ ...ALL_OK, weekly_reports: OK(null) }))
    const o = await fetchManageOverview()
    expect(o?.readFailed.report).toBe(false)
    expect(o?.latestReport).toBeNull()
  })

  it('세 조회 모두 오류 → 세 카드 모두 실패 표시', async () => {
    createClient.mockResolvedValue(client({ ...ALL_OK, user_profiles: ERR, weekly_reports: ERR }))
    fetchStudyPlanSnapshot.mockResolvedValue({ items: [], failed: true, viewerId: 'u1' })
    fetchStudyPlanItems.mockResolvedValue([])
    expect((await fetchManageOverview())?.readFailed).toEqual({ level: true, plan: true, report: true })
  })

  it('비로그인은 그대로 null (이 TASK 범위 밖의 getUser 접기는 바꾸지 않는다)', async () => {
    createClient.mockResolvedValue({ auth: { getUser: async () => ({ data: { user: null }, error: null }) } })
    expect(await fetchManageOverview()).toBeNull()
  })
})
