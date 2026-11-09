// apps/web/src/lib/learner/__tests__/weekly-report-generate-input.test.ts
// generateWeeklyReport(weekStartIso?) 입력 검증 — 서버 액션 인자는 클라이언트 문자열이다.
//   잘못된 값(형식 · 넘친 날짜 · 월요일 아님 · 아직 안 온 주 · 하한 이전)은 던지지 않고 기존 실패 형식 { ok: false, error } 로 돌려주며 DB 를 건드리지 않는다.
//   기본 경로(undefined → 이번 주 월요일) · 정상 월요일 ISO 경로는 그대로 집계 · upsert 한다. 시계는 고정한다(시간이 지나도 픽스처가 떨어지지 않게).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

interface Call { method: string; args: unknown[] }
const state: { user: { id: string } | null; calls: Call[] } = { user: { id: 'user-a' }, calls: [] }

function chain() {
  const q: Record<string, unknown> = {}
  for (const m of ['from', 'select', 'eq', 'gte']) q[m] = (...args: unknown[]) => { state.calls.push({ method: m, args }); return q }
  q.lte = (...args: unknown[]) => { state.calls.push({ method: 'lte', args }); return Promise.resolve({ data: [], error: null }) }
  q.upsert = (...args: unknown[]) => { state.calls.push({ method: 'upsert', args }); return Promise.resolve({ error: null }) }
  return q
}

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: state.user }, error: null }) },
    from: (...args: unknown[]) => (chain().from as (...a: unknown[]) => unknown)(...args),
  }),
}))

import { generateWeeklyReport } from '../weekly-report'

const upsertRow = () => (state.calls.find((c) => c.method === 'upsert')?.args[0] ?? null) as { week_start: string } | null

beforeEach(() => {
  state.user = { id: 'user-a' }
  state.calls = []
  vi.useFakeTimers()
  // 2026-11-09 월요일 KST 정오
  vi.setSystemTime(new Date('2026-11-09T03:00:00Z'))
})
afterEach(() => { vi.useRealTimers() })

describe('generateWeeklyReport — 지정 주 시작일 검증', () => {
  it.each([
    ['형식 아님', 'not-a-date'],
    ['넘친 날짜', '2026-13-45'],
    ['실재하지 않는 날', '2026-02-30'],
    ['월요일 아님(수)', '2026-11-04'],
    ['아직 오지 않은 주(다음 월요일)', '2026-11-16'],
    ['하한 이전 월요일', '2019-12-30'],
    ['시각이 붙음', '2026-11-02T00:00:00Z'],
  ])('%s(%s) → { ok:false, error } · 던지지 않음 · DB 호출 0', async (_label, input) => {
    await expect(generateWeeklyReport(input)).resolves.toEqual({ ok: false, error: '주 시작일이 올바르지 않습니다.' })
    expect(state.calls).toEqual([])
  })
})

describe('기존 경로는 그대로', () => {
  it('undefined → 이번 주 월요일로 집계 · upsert', async () => {
    expect(await generateWeeklyReport()).toEqual({ ok: true })
    expect(upsertRow()?.week_start).toBe('2026-11-09')
    expect(state.calls.find((c) => c.method === 'gte')?.args).toEqual(['date', '2026-11-09'])
    expect(state.calls.find((c) => c.method === 'lte')?.args).toEqual(['date', '2026-11-15'])
  })
  it('지난 월요일 ISO → 그 주로 집계 · upsert', async () => {
    expect(await generateWeeklyReport('2026-11-02')).toEqual({ ok: true })
    expect(upsertRow()?.week_start).toBe('2026-11-02')
    expect(state.calls.find((c) => c.method === 'lte')?.args).toEqual(['date', '2026-11-08'])
  })
  it('이번 주 월요일 ISO(=오늘) 도 허용', async () => {
    expect(await generateWeeklyReport('2026-11-09')).toEqual({ ok: true })
    expect(upsertRow()?.week_start).toBe('2026-11-09')
  })
  it('비로그인은 검증보다 먼저 기존 실패', async () => {
    state.user = null
    expect(await generateWeeklyReport('bad')).toEqual({ ok: false, error: '로그인이 필요합니다.' })
  })
})
