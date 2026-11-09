// apps/web/src/lib/csat/diagnosis/__tests__/route-helpers-identity.test.ts
//
// 학습자 API 공통 learnerContext — 인증 조회 **실패**(세션 없음이 아닌 오류 · 예외)는 401 「로그인이 필요해요」 가 아니다.
//   이전엔 error 를 보지 않아 인증 서버가 잠시 응답하지 않으면 25개 라우트가 401 을 돌려주고, 화면(CohesionPanel · EvidencePanel ·
//   ItemFinderDialog 등)이 로그인한 학습자에게 「로그인하면 볼 수 있어요」 를 띄웠다. 지금은 503 identity_unavailable · no-store.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextResponse } from 'next/server'

const H = vi.hoisted(() => ({
  getUser: vi.fn<() => Promise<unknown>>(),
  adminCreates: 0,
}))

vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({ auth: { getUser: () => H.getUser() } }) }))
vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => {
    H.adminCreates++
    return {}
  },
}))
vi.mock('@/lib/csat/diagnosis/server', () => ({ SubmissionError: class extends Error {} }))

import { learnerContext } from '../route-helpers'

const USER = { id: 'u-1', email: 'u@example.com', app_metadata: {}, user_metadata: {} }
const missing = Object.assign(new Error('Auth session missing!'), { name: 'AuthSessionMissingError' })
const retryable = Object.assign(new Error('fetch failed'), { name: 'AuthRetryableFetchError' })

beforeEach(() => {
  H.getUser.mockReset()
  H.adminCreates = 0
})

describe('learnerContext — 신원 판정', () => {
  it('로그인 사용자 → 컨텍스트(관리 클라이언트 생성)', async () => {
    H.getUser.mockResolvedValue({ data: { user: USER }, error: null })
    const ctx = await learnerContext()
    expect(ctx).not.toBeInstanceOf(NextResponse)
    expect(ctx).toMatchObject({ userId: 'u-1', email: 'u@example.com' })
    expect(H.adminCreates).toBe(1)
  })

  it('세션 없음(AuthSessionMissingError) → 401 로그인 필요(기존 그대로)', async () => {
    H.getUser.mockResolvedValue({ data: { user: null }, error: missing })
    const res = await learnerContext()
    expect(res).toBeInstanceOf(NextResponse)
    expect((res as NextResponse).status).toBe(401)
    expect(H.adminCreates).toBe(0)
  })

  it('오류 없이 user 없음 → 401', async () => {
    H.getUser.mockResolvedValue({ data: { user: null }, error: null })
    expect(((await learnerContext()) as NextResponse).status).toBe(401)
  })

  it('세션 없음이 아닌 인증 오류 → 503 identity_unavailable · no-store · 관리 클라이언트 없음 · 함께 온 user 도 믿지 않는다', async () => {
    for (const user of [null, USER]) {
      H.adminCreates = 0
      H.getUser.mockResolvedValue({ data: { user }, error: retryable })
      const res = (await learnerContext()) as NextResponse
      expect(res).toBeInstanceOf(NextResponse)
      expect(res.status).toBe(503)
      expect(res.headers.get('cache-control')).toBe('no-store')
      const body = (await res.json()) as { error: string; code: string }
      expect(body.code).toBe('identity_unavailable')
      expect(body.error).not.toContain('로그인이 필요')
      expect(H.adminCreates).toBe(0)
    }
  })

  it('인증 조회가 던지면 503 — 라우트까지 던지지 않는다', async () => {
    H.getUser.mockRejectedValue(new TypeError('network down'))
    const res = (await learnerContext()) as NextResponse
    expect(res.status).toBe(503)
    expect(H.adminCreates).toBe(0)
  })
})
