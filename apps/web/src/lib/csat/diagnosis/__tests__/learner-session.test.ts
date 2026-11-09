// apps/web/src/lib/csat/diagnosis/__tests__/learner-session.test.ts
//
// 기출 화면의 로그인 판정 — 인증 조회 **실패**(세션 없음이 아닌 오류 · 예외)는 비로그인이 아니다.
//   이전엔 `learnerSession` 이 error 를 보지 않아 /csat · /csat/diagnosis · /csat/map-plan 이 로그인한 학습자를
//   `/login?next=…` 로 보냈고, 홈 카드는 「기록 없음(anon)」 으로 그렸다. 지금은 identity 'unavailable' 로 가른다.
import { beforeEach, describe, expect, it, vi } from 'vitest'

const H = vi.hoisted(() => ({
  getUser: vi.fn<() => Promise<unknown>>(),
}))

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({ auth: { getUser: () => H.getUser() } }),
}))
vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => {
    throw new Error('관리 클라이언트를 만들면 안 된다 — 신원 판정 전에는 조회가 없다')
  },
}))
vi.mock('@/lib/csat/embargo-gate', () => ({ examEmbargoDecision: async () => ({ held: new Set(), failed: false }) }))
vi.mock('@/lib/supabase/keyset-select', () => ({ keysetSelect: async () => [] }))

import { learnerSession, loadHomeDiagnosis } from '../learner'

const USER = { id: 'u-1' }
const missing = Object.assign(new Error('Auth session missing!'), { name: 'AuthSessionMissingError' })
const retryable = Object.assign(new Error('fetch failed'), { name: 'AuthRetryableFetchError' })

beforeEach(() => {
  H.getUser.mockReset()
})

describe('learnerSession — 신원 판정', () => {
  it('로그인 사용자 → ok · userId', async () => {
    H.getUser.mockResolvedValue({ data: { user: USER }, error: null })
    const s = await learnerSession()
    expect(s.identity).toBe('ok')
    expect(s.userId).toBe('u-1')
  })

  it('세션 없음(AuthSessionMissingError) → signed_out(확정 비로그인)', async () => {
    H.getUser.mockResolvedValue({ data: { user: null }, error: missing })
    const s = await learnerSession()
    expect(s.identity).toBe('signed_out')
    expect(s.userId).toBeNull()
  })

  it('오류 없이 user 가 없어도 signed_out', async () => {
    H.getUser.mockResolvedValue({ data: { user: null }, error: null })
    expect((await learnerSession()).identity).toBe('signed_out')
  })

  it('세션 없음이 아닌 인증 오류 → unavailable(비로그인이 아니다) · 함께 온 user 도 믿지 않는다', async () => {
    H.getUser.mockResolvedValue({ data: { user: null }, error: retryable })
    const s = await learnerSession()
    expect(s.identity).toBe('unavailable')
    expect(s.userId).toBeNull()

    H.getUser.mockResolvedValue({ data: { user: USER }, error: retryable })
    const t = await learnerSession()
    expect(t.identity).toBe('unavailable')
    expect(t.userId).toBeNull()
  })

  it('인증 조회가 던지면 unavailable — 화면까지 던지지 않는다', async () => {
    H.getUser.mockRejectedValue(new TypeError('network down'))
    const s = await learnerSession()
    expect(s.identity).toBe('unavailable')
    expect(s.userId).toBeNull()
  })
})

describe('loadHomeDiagnosis — 홈 카드', () => {
  it('신원을 모르면 error(「기록 없음 · 로그인하면」 anon 이 아니다)', async () => {
    H.getUser.mockResolvedValue({ data: { user: null }, error: retryable })
    expect(await loadHomeDiagnosis()).toEqual({ kind: 'error' })
  })

  it('세션 없음은 그대로 anon', async () => {
    H.getUser.mockResolvedValue({ data: { user: null }, error: missing })
    expect(await loadHomeDiagnosis()).toEqual({ kind: 'anon' })
  })
})
