// apps/web/src/lib/auth/__tests__/middleware-auth-gate-transient.test.ts
// T-0489 — 미들웨어 인증 게이트가 **신원 미상**(일시적 인증 오류 · getUser throw)을 「로그인 안 함」으로 접어
//   로그인한 학습자를 /login 으로 내쫓지 않는지, 그리고 확인된 비로그인은 그대로 /login 으로 보내는지 본다.
// 실제 middleware() 를 부른다. 대역: @supabase/ssr createServerClient(getUser 모드 + 토큰 회전 setAll 흉내) ·
//   프로필 캐시(활성 학습자) · 개발 우회(꺼짐). 실제 Auth · DB 0.
// MW_SRC 로 다른 원본(기준 커밋 사본)을 시험한다.
import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const MW_SRC = process.env.MW_SRC ?? '../../../middleware'

const auth: { mode: 'user' | 'none' | 'missing' | 'retryable' | 'throw'; calls: number } = { mode: 'user', calls: 0 }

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
vi.mock('@/lib/auth/dev-bypass', () => ({ devAdminBypass: () => false }))

process.env.NEXT_PUBLIC_SUPABASE_URL ??= 'http://127.0.0.1:1'
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??= 'test-anon'

async function run(mode: typeof auth.mode, path = '/hub') {
  auth.mode = mode
  const { middleware } = (await import(/* @vite-ignore */ MW_SRC)) as typeof import('../../../middleware')
  const res = await middleware(new NextRequest(new URL(path, 'http://localhost:3000')))
  return {
    status: res.status,
    location: res.headers.get('location'),
    rotated: res.cookies.get('sb-test-auth-token')?.value ?? null,
  }
}

describe('미들웨어 인증 게이트 — 신원 미상과 비로그인 구별', () => {
  beforeEach(() => { auth.calls = 0 })

  it('(a) 일시적 인증 오류(AuthRetryableFetchError) · 보호 경로 → /login 으로 보내지 않고 회전 쿠키를 실어 통과', async () => {
    const r = await run('retryable')
    expect(r.location).toBeNull()
    expect(r.status).toBe(200)
    expect(r.rotated).toBe('rotated-1')
  })

  it('(b) getUser 가 throw → 같은 통과', async () => {
    const r = await run('throw')
    expect(r.location).toBeNull()
    expect(r.status).toBe(200)
    expect(r.rotated).toBe('rotated-1')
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

  it('(f) 공개 경로는 신원 미상이어도 그대로 통과', async () => {
    const r = await run('retryable', '/library/books')
    expect(r.location).toBeNull()
  })
})
