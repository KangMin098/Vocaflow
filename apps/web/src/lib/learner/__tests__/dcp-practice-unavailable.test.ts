// apps/web/src/lib/learner/__tests__/dcp-practice-unavailable.test.ts
// T-0475 — 오늘 처방을 읽지 못한 것을 「아직 안 열림」과 구별한다. 실제 fetchDcpPracticeItems 에 Supabase 응답만 통제한다.
import { beforeEach, describe, expect, it, vi } from 'vitest'

const ctl = vi.hoisted(() => ({
  user: { id: 'u1' } as { id: string } | null,
  authError: null as { name: string; message: string } | null,
  rpc: { data: null as unknown, error: null as { message: string } | null },
  attempts: { data: [] as unknown[], error: null as unknown },
}))

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: ctl.user }, error: ctl.authError }) },
    rpc: async () => ctl.rpc,
    from: () => {
      const q = { select: () => q, eq: () => q, in: () => q, gte: async () => ctl.attempts }
      return q
    },
  }),
}))
vi.mock('@/lib/textbook/my-shelf-query', () => ({ fetchMyTextbooks: async () => ({ available: true, steps: [] }) }))
vi.mock('@/lib/textbook/practice-rpc', () => ({ fetchVolumePracticeRows: vi.fn() }))

import { fetchDcpPracticeItems } from '../dcp-actions'

beforeEach(() => {
  ctl.user = { id: 'u1' }
  ctl.authError = null
  ctl.rpc = { data: null, error: null }
  ctl.attempts = { data: [], error: null }
})

describe('fetchDcpPracticeItems — 읽기 실패 ≠ 잠김', () => {
  it('a getUser 오류(세션 없음 아님) → unavailable', async () => {
    ctl.user = null
    ctl.authError = { name: 'AuthRetryableFetchError', message: 'fetch failed' }
    const r = await fetchDcpPracticeItems()
    expect(r).toMatchObject({ active: false, items: [], doneToday: false, unavailable: true })
  })

  it('b 로그인 세션 없음(AuthSessionMissingError) → unavailable 아님', async () => {
    ctl.user = null
    ctl.authError = { name: 'AuthSessionMissingError', message: 'Auth session missing!' }
    const r = await fetchDcpPracticeItems()
    expect(r.unavailable).toBe(false)
    expect(r.active).toBe(false)
  })

  it('c prescribe_today 오류 → unavailable', async () => {
    ctl.rpc = { data: null, error: { message: 'statement timeout' } }
    const r = await fetchDcpPracticeItems()
    expect(r).toMatchObject({ active: false, items: [], doneToday: false, unavailable: true })
  })

  it('d prescribe_today 오류 없이 빈 응답(null) → unavailable', async () => {
    ctl.rpc = { data: null, error: null }
    const r = await fetchDcpPracticeItems()
    expect(r.unavailable).toBe(true)
  })

  it('e 정상 응답이지만 연습 블록이 안 열림 → 잠김 안내 그대로(unavailable 아님)', async () => {
    ctl.rpc = { data: { blocks: [{ kind: 'practice', active: false }] }, error: null }
    const r = await fetchDcpPracticeItems()
    expect(r).toEqual({ active: false, items: [], steered: false, doneToday: false, unavailable: false })
  })
})
