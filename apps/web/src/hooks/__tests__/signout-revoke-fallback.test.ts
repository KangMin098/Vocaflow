// apps/web/src/hooks/__tests__/signout-revoke-fallback.test.ts
// T-0491 — signOut(): 서버 revoke 가 { error } 를 돌려주거나 던지면 이 브라우저 세션이라도 지운다(signOut({ scope: 'local' }) 1회).
//   한쪽이라도 성공하면 저장소를 비우고 /login. 성공 경로(로컬 호출 없음)는 그대로. R2: 로컬 정리마저 실패하면 { ok: false } — 비우지도 이동하지도 않는다.
// 대역: 브라우저 Supabase 클라이언트(signOut 호출 인자 기록) · window.location. 실제 Auth 없음.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  calls: [] as Array<unknown>,
  global: 'ok' as 'ok' | 'error' | 'throw',
  local: 'ok' as 'ok' | 'error' | 'throw',
  /** R2 — 설정하면 대역 대신 실제 SDK 클라이언트를 돌려준다 */
  real: null as unknown,
}))
vi.mock('@/lib/supabase/client', () => ({
  createClient: () => h.real ?? ({
    auth: {
      signOut: async (opts?: { scope?: string }) => {
        h.calls.push(opts ?? null)
        const mode = opts?.scope === 'local' ? h.local : h.global
        if (mode === 'throw') throw new Error(`controlled ${opts?.scope ?? 'global'} signOut throw`)
        return { error: mode === 'error' ? { name: 'AuthApiError', message: 'revoke failed', status: 500 } : null }
      },
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      getUser: async () => ({ data: { user: null }, error: null }),
    },
  }),
}))

import { signOut } from '../useAuth'
import { useAuthStore } from '@/stores/authStore'

const loc = { href: '/settings' }
beforeEach(() => {
  h.calls = []
  h.global = 'ok'
  h.local = 'ok'
  loc.href = '/settings'
  vi.stubGlobal('window', { location: loc })
  useAuthStore.setState({ user: { id: 'u1' } as never, profile: { id: 'u1' } as never, isLoading: false })
})
afterEach(() => { vi.unstubAllGlobals() })

const localCalls = () => h.calls.filter((c) => (c as { scope?: string } | null)?.scope === 'local').length
const cleared = () => { const s = useAuthStore.getState(); return s.user === null && s.profile === null }

describe('서버 revoke 실패 → 로컬 세션이라도 지운다', () => {
  it('preserves a safe Play return after signout without changing revocation behavior', async () => {
    await expect(signOut('/everyen/play')).resolves.toEqual({ ok: true })
    expect(loc.href).toBe('/login?next=%2Feveryen%2Fplay'); expect(h.calls).toEqual([null]); expect(cleared()).toBe(true)
  })
  it.each(['https://outside.test', '//outside.test', '/login', '/api/private'])('drops unsafe return target %s', async target => {
    await signOut(target); expect(loc.href).toBe('/login')
  })
  it('{ error } 반환 → local 1회 · 저장소 비움 · /login', async () => {
    h.global = 'error'
    await signOut()
    expect(h.calls).toEqual([null, { scope: 'local' }])
    expect(localCalls()).toBe(1)
    expect(cleared()).toBe(true)
    expect(loc.href).toBe('/login')
  })
  it('던짐 → local 1회 · 저장소 비움 · /login', async () => {
    h.global = 'throw'
    await signOut()
    expect(localCalls()).toBe(1)
    expect(cleared()).toBe(true)
    expect(loc.href).toBe('/login')
  })
  it('R2 — local 정리도 실패(error · 던짐) → 로그아웃된 척하지 않는다: { ok: false } · 저장소 그대로 · 이동 없음', async () => {
    for (const local of ['error', 'throw'] as const) {
      h.calls = []; h.global = 'error'; h.local = local; loc.href = '/settings'
      useAuthStore.setState({ user: { id: 'u1' } as never, profile: { id: 'u1' } as never })
      await expect(signOut()).resolves.toEqual({ ok: false })
      expect(localCalls()).toBe(1)
      expect(cleared()).toBe(false)
      expect(loc.href).toBe('/settings')
    }
  })
})

describe('회귀 — 성공 경로 그대로', () => {
  it('성공 → local 호출 없음 · 저장소 비움 · /login', async () => {
    await expect(signOut()).resolves.toEqual({ ok: true })
    expect(h.calls).toEqual([null])
    expect(localCalls()).toBe(0)
    expect(cleared()).toBe(true)
    expect(loc.href).toBe('/login')
  })
})

// ── R2 — 설치된 실제 SDK(@supabase/supabase-js · auth-js 2.104.1) · 격리 저장소 · fetch 대역 ─────────────
// 리뷰 반례: 저장된 유효 세션 · 전역 revoke 500 · local 정리도 500 → SDK 세션이 그대로 남는다(auth-js _signOut 은
//   서버 오류면 _removeSession 전에 error 를 돌려준다). 그때 signOut 은 { ok: false } · 저장소 · 위치를 건드리지 않아야 한다.
//   대조: 전역 실패 · local 성공(204) → 세션 지움 · { ok: true } · /login. 실제 Auth · DB 없음(fetch 는 이 대역만).
describe('R2 — 실제 SDK(격리 저장소 · fetch 대역)', () => {
  const STORAGE_KEY = 'sb-unit-auth-token'
  let storage: Map<string, string>
  let fetchLog: string[]
  let reply: (url: string, n: number) => Response

  async function realClient() {
    const { createClient: realCreate } = await vi.importActual<typeof import('@supabase/supabase-js')>('@supabase/supabase-js')
    return realCreate('http://auth.unit.test', 'anon-key', {
      auth: {
        storageKey: STORAGE_KEY,
        storage: { getItem: (k: string) => storage.get(k) ?? null, setItem: (k: string, v: string) => void storage.set(k, v), removeItem: (k: string) => void storage.delete(k) },
        persistSession: true,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
      global: {
        fetch: async (input: RequestInfo | URL) => {
          const url = String(input)
          fetchLog.push(url)
          return reply(url, fetchLog.length)
        },
      },
    })
  }
  const nowSec = () => Math.floor(Date.now() / 1000)
  const seedSession = () => {
    storage.set(STORAGE_KEY, JSON.stringify({
      // 토큰 값은 런타임에 조립한다 — `token: '<8자+>'` 리터럴은 secret-scan(추적 파일 전체 검사)이 비밀값으로 잡는다
      access_token: ['access', 'unit'].join('-'), refresh_token: ['refresh', 'unit'].join('-'), token_type: 'bearer', expires_in: 3600, expires_at: nowSec() + 3600,
      user: { id: 'u1', aud: 'authenticated', role: 'authenticated', email: 'u1@example.test', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' },
    }))
  }
  const status = (code: number) => new Response(code === 204 ? null : JSON.stringify({ code, msg: 'controlled' }), { status: code, headers: { 'content-type': 'application/json' } })

  beforeEach(() => {
    storage = new Map()
    fetchLog = []
    seedSession()
    useAuthStore.setState({ user: { id: 'u1' } as never, profile: { id: 'u1' } as never, isLoading: false })
  })

  it('전역 500 · local 500 → { ok: false } · SDK 세션 남음 · 저장소 · 위치 그대로', async () => {
    const client = await realClient()
    h.real = client
    reply = () => status(500)
    const res = await signOut()
    expect(fetchLog.filter((u) => u.includes('/logout'))).toEqual([
      'http://auth.unit.test/auth/v1/logout?scope=global',
      'http://auth.unit.test/auth/v1/logout?scope=local',
    ])
    expect(storage.has(STORAGE_KEY)).toBe(true) // SDK 세션은 실제로 남아 있다 — 그래서 로그아웃이라고 말하면 안 된다
    // 행동부터 본다(기준선은 여기서 실패한다: 저장소를 비우고 /login 으로 갔다)
    expect({ cleared: cleared(), href: loc.href }).toEqual({ cleared: false, href: '/settings' })
    expect(res).toEqual({ ok: false })
    h.real = null
  })

  it('대조: 전역 500 · local 204 → SDK 세션 지움 · { ok: true } · 저장소 비움 · /login', async () => {
    const client = await realClient()
    h.real = client
    reply = (url) => (url.includes('scope=local') ? status(204) : status(500))
    await expect(signOut()).resolves.toEqual({ ok: true })
    expect(storage.has(STORAGE_KEY)).toBe(false)
    expect(cleared()).toBe(true)
    expect(loc.href).toBe('/login')
    h.real = null
  })
})
