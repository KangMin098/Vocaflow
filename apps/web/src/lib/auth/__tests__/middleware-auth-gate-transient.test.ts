// apps/web/src/lib/auth/__tests__/middleware-auth-gate-transient.test.ts
// T-0489 — 미들웨어 인증 게이트: 신원 미상(일시 인증 오류 · 5xx · getUser throw)이면 보호 경로에서 /login 도 페이지 통과도 아닌
//   쿠키를 실은 중립 503. 4xx 확정 거절 · 세션 없음은 /login, /admin 은 막힌 채, 하류 페이지에는 닿지 않는다(합성 반례 k).
// 실제 middleware() 를 부른다. 대역: @supabase/ssr createServerClient(getUser 모드 + 토큰 회전 setAll 흉내) ·
//   프로필 캐시(활성 학습자) · 개발 우회(꺼짐). 실제 Auth · DB 0.
// MW_SRC 로 다른 원본(기준 커밋 사본)을 시험한다.
import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const MW_SRC = process.env.MW_SRC ?? '../../../middleware'

type Mode = 'user' | 'none' | 'missing' | 'retryable' | 'throw' | 'bad_jwt' | 'refresh_missing' | 'api500'
const auth: { mode: Mode; calls: number } = { mode: 'user', calls: 0 }

vi.mock('@supabase/ssr', () => ({
  createServerClient: (_url: string, _key: string, opts: { cookies: { setAll(c: { name: string; value: string; options?: object }[]): void } }) => ({
    auth: {
      async getUser() {
        auth.calls++
        // 토큰 회전 — 실제 SSR 클라이언트처럼 getUser 도중 새 세션 쿠키를 내려보낸다
        opts.cookies.setAll([{ name: 'sb-test-auth-token', value: 'rotated-' + auth.calls, options: { path: '/' } }])
        switch (auth.mode) {
          case 'user': return { data: { user: { id: 'u-1' } }, error: null }
          case 'none': return { data: { user: null }, error: null }
          case 'missing': return { data: { user: null }, error: { name: 'AuthSessionMissingError', message: 'Auth session missing!', status: 400 } }
          case 'retryable': return { data: { user: null }, error: { name: 'AuthRetryableFetchError', message: 'fetch failed', status: 0 } }
          case 'throw': throw new TypeError('fetch failed')
          // 확정 거절(4xx) — 위조 토큰 · 폐기된 세션
          case 'bad_jwt': return { data: { user: null }, error: { name: 'AuthApiError', code: 'bad_jwt', message: 'invalid JWT', status: 401 } }
          case 'refresh_missing': return { data: { user: null }, error: { name: 'AuthApiError', code: 'refresh_token_not_found', message: 'Invalid Refresh Token', status: 400 } }
          // 서버 쪽 일시 실패
          case 'api500': return { data: { user: null }, error: { name: 'AuthApiError', code: 'unexpected_failure', message: 'internal', status: 500 } }
        }
      },
      async signOut() {},
    },
    from() { throw new Error('profile must go through the cache double') },
  }),
}))
vi.mock('@/lib/auth/profile-cache', () => ({
  loadAccountProfile: async () => ({ ok: true, profile: { role: 'user', status: 'active' } }),
}))
vi.mock('@/lib/auth/dev-bypass', () => ({ devAdminBypass: () => false, devLearnerLogin: () => null }))

process.env.NEXT_PUBLIC_SUPABASE_URL ??= 'http://127.0.0.1:1'
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??= 'test-anon'

async function run(mode: Mode, path = '/hub') {
  auth.mode = mode
  const { middleware } = (await import(/* @vite-ignore */ MW_SRC)) as typeof import('../../../middleware')
  const res = await middleware(new NextRequest(new URL(path, 'http://localhost:3000')))
  return {
    status: res.status,
    location: res.headers.get('location'),
    rotated: res.cookies.get('sb-test-auth-token')?.value ?? null,
    passedThrough: res.status === 200 && !res.headers.get('location'),
    noStore: res.headers.get('cache-control') === 'no-store',
  }
}

/**
 * 하류 페이지 대역 — 미들웨어가 통과시켰을 때만 실행된다. 페이지 자신의 getUser 는 (미들웨어 때와 달리)
 * 성공해 **정지 · 삭제된 계정**을 되찾고, 상태 검사 없이 개인 데이터를 읽는다고 가정한다(최악의 하류).
 */
async function composed(mode: Mode, path = '/hub') {
  const r = await run(mode, path)
  let personalReads = 0
  if (r.passedThrough) {
    const recovered = { id: 'u-suspended', status: 'suspended' }
    if (recovered) personalReads++ // 상태 검사 없는 페이지의 개인 조회
  }
  return { ...r, personalReads }
}

describe('미들웨어 인증 게이트 — 신원 미상과 비로그인 구별', () => {
  beforeEach(() => { auth.calls = 0 })

  it('(a) 일시적 인증 오류(AuthRetryableFetchError) · 보호 경로 → /login 아님 · 중립 503 · 회전 쿠키 실림', async () => {
    const r = await run('retryable')
    expect(r.location).toBeNull()
    expect(r.status).toBe(503)
    expect(r.noStore).toBe(true)
    expect(r.rotated).toBe('rotated-1')
  })

  it('(b) getUser 가 throw → 같은 503', async () => {
    const r = await run('throw')
    expect(r.location).toBeNull()
    expect(r.status).toBe(503)
    expect(r.rotated).toBe('rotated-1')
  })

  it('(k) 합성 반례 — 신원 미상이면 하류 페이지에 닿지 않는다(정지 · 삭제 계정을 되찾아도 개인 조회 0)', async () => {
    for (const m of ['retryable', 'throw', 'api500'] as const) {
      const r = await composed(m)
      expect(r.passedThrough, m).toBe(false)
      expect(r.personalReads, m).toBe(0)
    }
  })

  it('(c) AuthSessionMissingError → /login (되돌아올 경로 포함) · 쿠키 실림', async () => {
    const r = await run('missing', '/hub?x=1')
    expect(r.status).toBe(307)
    const loc = new URL(r.location!)
    expect(loc.pathname).toBe('/login')
    expect([...loc.searchParams.values()]).toContain('/hub?x=1')
    expect(r.rotated).toBe('rotated-1')
  })

  it('(d) 오류 없이 user=null → /login', async () => {
    const r = await run('none')
    expect(r.status).toBe(307)
    expect(new URL(r.location!).pathname).toBe('/login')
  })

  it('(e) 로그인 · 활성 학습자 → 통과', async () => {
    const r = await run('user')
    expect(r.location).toBeNull()
    expect(r.status).toBe(200)
    expect(r.rotated).toBe('rotated-1')
  })

  it('(g) 401 bad_jwt(위조 토큰) → /login · 쿠키 실림', async () => {
    const r = await run('bad_jwt')
    expect(r.status).toBe(307)
    expect(new URL(r.location!).pathname).toBe('/login')
    expect(r.rotated).toBe('rotated-1')
  })

  it('(h) refresh_token_not_found(폐기된 세션) → /login', async () => {
    const r = await run('refresh_missing')
    expect(r.status).toBe(307)
    expect(new URL(r.location!).pathname).toBe('/login')
  })

  it('(h2) AuthApiError status 500 → 중립 503(일시 실패) · /login 아님', async () => {
    const r = await run('api500')
    expect(r.location).toBeNull()
    expect(r.status).toBe(503)
    expect(r.rotated).toBe('rotated-1')
  })

  it('(i) /admin 은 신원 미상(일시 오류 · throw)이어도 막힌 채 /login', async () => {
    for (const m of ['retryable', 'throw'] as const) {
      const r = await run(m, '/admin')
      expect(r.status, m).toBe(307)
      expect(new URL(r.location!).pathname, m).toBe('/login')
    }
  })

  it('(f) 공개 경로는 신원 미상이어도 그대로 통과', async () => {
    const r = await run('retryable', '/library/books')
    expect(r.location).toBeNull()
    expect(r.status).toBe(200)
  })
})
