// apps/web/src/app/api/csat/goal-reach/__tests__/guard.test.ts
// 목표 도달 관리(v5) API 의 문 — 로그인 필요 + 본인 자료만(공개가 아니다).
//   · 엔진 스위치가 꺼져 있으면(기본) 누구에게나 404 — 로그인도 확인하지 않고 자료도 읽지 않는다
//   · 스위치가 켜져 있어도 로그인하지 않았으면 401 · 누구인지 확인하지 못하면 503 — 자료를 읽지 않는다
//   · 누구의 자료인지는 로그인 세션에서만 온다(본문의 userId 는 쓰이지 않는다)

import { NextResponse } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const deps = vi.hoisted(() => ({ ctx: null as unknown, contextCalls: 0, reads: [] as { fn: string; userId: unknown }[] }))
vi.mock('server-only', () => ({}))
vi.mock('@/lib/csat/diagnosis/route-helpers', () => ({
  learnerContext: async () => { deps.contextCalls++; return deps.ctx },
  readJson: async (req: Request) => req.json().catch(() => null),
  failure: () => Response.json({ error: 'unavailable' }, { status: 500 }),
}))
const spy = (fn: string, out: unknown) => async (_db: unknown, userId: unknown) => { deps.reads.push({ fn, userId }); return out }
vi.mock('@/lib/csat/map/v5/server', () => ({
  GoalReachClosedError: class extends Error {}, GoalReachInputError: class extends Error {},
  goalNow: () => new Date('2026-11-15T03:00:00.000Z'),
  loadGoalReachView: spy('loadGoalReachView', { view: { stage: 'need_goal' }, data: { basis: { current: 'kice3' } } }),
  basicsImpactOf: () => null, chooseBasis: spy('chooseBasis', { ok: true }), precheckSheet: spy('precheckSheet', { existing: [] }), saveBasisGoal: spy('saveBasisGoal', { ok: true }),
  savePlan: spy('savePlan', { planId: 1 }), saveRecordMeta: spy('saveRecordMeta', { ok: true }), saveScoreRecord: spy('saveScoreRecord', { id: 'x' }),
  markDone: spy('markDone', {}), chooseAfterCheck: spy('chooseAfterCheck', {}), chooseCheckMethod: spy('chooseCheckMethod', {}), keepPlan: spy('keepPlan', {}),
  placeCheck: async () => { throw new Error('closed') },
}))
vi.mock('@/lib/csat/map/v5/load', () => ({ loadCurrentBasis: spy('loadCurrentBasis', 'kice3') }))
vi.mock('@/lib/csat/map/v5/check-server', () => ({
  CheckInputError: class extends Error {},
  loadShortChecksView: spy('loadShortChecksView', { available: true }),
  startCheck: spy('startCheck', {}), submitCheck: spy('submitCheck', {}), skipCheck: spy('skipCheck', {}),
}))

const get = (q = '') => new Request(`http://localhost/api/csat/goal-reach${q}`)
const post = (body: unknown) => new Request('http://localhost/api/csat/goal-reach', { method: 'POST', body: JSON.stringify(body) })
const SWITCH = 'CSAT_MAP_ENGINE'

describe('goal-reach API 의 문', () => {
  const before = process.env[SWITCH]
  beforeEach(() => { deps.ctx = null; deps.contextCalls = 0; deps.reads = [] })
  afterEach(() => { if (before === undefined) delete process.env[SWITCH]; else process.env[SWITCH] = before })

  it('스위치가 꺼져 있으면(없음 · v4 · 엉뚱한 값) 누구에게나 404 — 로그인 확인도 자료 읽기도 하지 않는다', async () => {
    const { GET, POST } = await import('../route')
    deps.ctx = { db: {}, userId: 'u-1' } // 로그인한 학습자여도 같다
    for (const value of [undefined, 'v4', 'V5', '1']) {
      if (value === undefined) delete process.env[SWITCH]; else process.env[SWITCH] = value
      for (const res of [await GET(get()),await POST(post({ action: 'plan' })), await POST(post({ action: 'check_start', tool: 'vocab_check' }))]) {
        expect(res.status, String(value)).toBe(404)
        expect(await res.json()).toEqual({ error: '지금은 쓸 수 없는 화면이에요' })
      }
    }
    expect(deps.contextCalls).toBe(0)
    expect(deps.reads).toEqual([])
  })

  it('스위치가 켜져 있어도 로그인하지 않았으면 401 · 확인하지 못하면 503 — 자료를 읽지 않는다', async () => {
    process.env[SWITCH] = 'v5'
    const { GET, POST } = await import('../route')
    for (const status of [401, 503]) {
      deps.ctx = NextResponse.json({ error: 'x' }, { status })
      expect((await GET(get())).status).toBe(status)
      expect((await GET(get('?asOf=2026-06-04T00:00:00Z'))).status).toBe(status)
      expect((await POST(post({ action: 'plan', userId: 'someone-else' }))).status).toBe(status)
      expect((await POST(post({ action: 'check_submit' }))).status).toBe(status)
    }
    expect(deps.reads).toEqual([])
  })

  it('누구의 자료인지는 로그인 세션에서만 온다 — 본문의 userId 는 쓰이지 않는다', async () => {
    process.env[SWITCH] = 'v5'
    const { GET, POST } = await import('../route')
    deps.ctx = { db: {}, userId: 'session-user' }
    expect((await GET(get())).status).toBe(200)
    expect((await POST(post({ action: 'plan', userId: 'someone-else', user_id: 'someone-else' }))).status).toBe(200)
    expect((await POST(post({ action: 'keep_plan', userId: 'someone-else' }))).status).toBe(200)
    expect(deps.reads.length).toBeGreaterThanOrEqual(4)
    expect([...new Set(deps.reads.map((r) => r.userId))]).toEqual(['session-user'])
    // 모르는 동작은 400 · 닫은 경로는 410
    expect((await POST(post({ action: 'nope' }))).status).toBe(400)
  })
})
