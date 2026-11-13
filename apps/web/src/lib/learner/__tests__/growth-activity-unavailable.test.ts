// apps/web/src/lib/learner/__tests__/growth-activity-unavailable.test.ts
// T-0409 — daily_activity 를 읽지 못한 것은 「활동 0일」이 아니다.
//   실제 growth-stats.ts · wayfinder-query.ts · wayfinder.ts 를 함께 부른다. Supabase 클라이언트와
//   처방 · 오늘 상태 · 사정권 조회만 대역으로 막는다(네트워크 · DB 없음).
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('react', async (orig) => ({ ...(await orig<typeof import('react')>()), cache: <T,>(fn: T) => fn }))
const createClient = vi.fn()
vi.mock('@/lib/supabase/server', () => ({ createClient: () => createClient() }))
vi.mock('@/lib/supabase/paged-select', () => ({ pagedSelect: vi.fn(async () => []) }))
vi.mock('@/lib/learner/prescription-actions', () => ({
  fetchTodayPrescription: vi.fn(async () => ({ isDiagnosed: false, unavailable: false, vLevel: null })),
}))
vi.mock('@/lib/learner/today-status-query', () => ({
  fetchTouchedModulesToday: vi.fn(async () => new Set<string>()),
  fetchDcpDoneToday: vi.fn(async () => false),
  fetchReadDoneToday: vi.fn(async () => false),
  fetchCheckDoneToday: vi.fn(async () => false),
  fetchListenDoneToday: vi.fn(async () => false),
}))
vi.mock('@/lib/learner/library-reach', () => ({
  fetchLevelReach: vi.fn(async () => ({ vLevel: null, open: 0, stretch: 0, total: 0 })),
}))

import { fetchGrowthStats } from '../growth-stats'
import { pastSentence } from '../wayfinder'
import { fetchWayfinder } from '../wayfinder-query'

type Res = { data: unknown; error: unknown }
/** daily_activity 체인(select · eq · gte · order) 대역 — 마지막에 결과를 돌려준다 */
function client(activity: Res) {
  return {
    auth: { getUser: async () => ({ data: { user: { id: 'u1' } }, error: null }) },
    from(table: string) {
      if (table !== 'daily_activity') throw new Error(`unexpected table ${table}`)
      const chain: Record<string, unknown> = {}
      for (const m of ['select', 'eq', 'gte']) chain[m] = () => chain
      chain.order = async () => activity
      return chain
    },
  }
}

// KST 오늘 기준 최근 9일 연속 기록
function streakRows(n: number) {
  return Array.from({ length: n }, (_, i) => ({
    date: new Date(Date.now() + 9 * 3_600_000 - i * 86_400_000).toISOString().slice(0, 10),
    total_minutes: 5,
    total_words: 3,
    total_reviews: 2,
  }))
}

beforeEach(() => createClient.mockReset())

describe('growth-stats — 활동 기록 읽기 실패 표시 (T-0409)', () => {
  it('daily_activity 오류 → activityUnavailable true (0일로 단정하지 않는 근거)', async () => {
    createClient.mockResolvedValue(client({ data: null, error: { message: 'boom' } }))
    const g = await fetchGrowthStats()
    expect(g?.activityUnavailable).toBe(true)
  })
  it('오류 없이 data 가 배열이 아님 → activityUnavailable true', async () => {
    createClient.mockResolvedValue(client({ data: null, error: null }))
    expect((await fetchGrowthStats())?.activityUnavailable).toBe(true)
  })
  it('오류 없이 data 가 {} (배열 아닌 객체) → 던지지 않고 activityUnavailable true', async () => {
    createClient.mockResolvedValue(client({ data: {}, error: null }))
    const g = await fetchGrowthStats()
    expect(g?.activityUnavailable).toBe(true)
    expect(g?.streak).toBe(0)
  })
  it('조회 성공 0행(정말 기록 없음) → false, 연속 0 은 그대로', async () => {
    createClient.mockResolvedValue(client({ data: [], error: null }))
    const g = await fetchGrowthStats()
    expect(g?.activityUnavailable).toBe(false)
    expect(g?.streak).toBe(0)
  })
  it('조회 성공 9일 연속 → false, 연속 9 (기존 계산 그대로)', async () => {
    createClient.mockResolvedValue(client({ data: streakRows(9), error: null }))
    const g = await fetchGrowthStats()
    expect(g?.activityUnavailable).toBe(false)
    expect(g?.streak).toBe(9)
  })
})

describe('wayfinder — 실패가 셸 · 허브까지 전달된다', () => {
  it('fetchWayfinder: 활동 읽기 실패 → past.unavailable true', async () => {
    createClient.mockResolvedValue(client({ data: null, error: { message: 'boom' } }))
    const w = await fetchWayfinder()
    expect(w?.past.unavailable).toBe(true)
  })
  it('fetchWayfinder: 성공이면 past.unavailable 는 참이 아니다', async () => {
    createClient.mockResolvedValue(client({ data: streakRows(9), error: null }))
    const w = await fetchWayfinder()
    expect(w?.past.unavailable).not.toBe(true)
    expect(w?.past.streak).toBe(9)
  })
  it('pastSentence: unavailable 이면 「이번 주에 N일」 문장을 만들지 않는다', () => {
    expect(pastSentence({ activeDays: 3, prevActiveDays: 1, streak: 3, unavailable: true })).toBeNull()
    expect(pastSentence({ activeDays: 3, prevActiveDays: 1, streak: 3 })).toBe('지난주보다 2일 더 만났어요')
  })
})
