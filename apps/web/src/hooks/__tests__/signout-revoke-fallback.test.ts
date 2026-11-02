// apps/web/src/hooks/__tests__/signout-revoke-fallback.test.ts
// T-0491 — signOut(): 서버 revoke 가 { error } 를 돌려주거나 던지면 이 브라우저 세션이라도 지운다(signOut({ scope: 'local' }) 1회).
//   어느 경우든 로컬 저장소를 비우고 /login 으로 간다. 성공 경로(로컬 호출 없음)는 그대로. 로컬 정리마저 실패해도 비우고 이동한다.
// 대역: 브라우저 Supabase 클라이언트(signOut 호출 인자 기록) · window.location. 실제 Auth 없음.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  calls: [] as Array<unknown>,
  global: 'ok' as 'ok' | 'error' | 'throw',
  local: 'ok' as 'ok' | 'error' | 'throw',
}))
vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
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
  it('local 정리도 실패(error · 던짐) → 그래도 비우고 /login', async () => {
    for (const local of ['error', 'throw'] as const) {
      h.calls = []; h.global = 'error'; h.local = local; loc.href = '/settings'
      useAuthStore.setState({ user: { id: 'u1' } as never, profile: { id: 'u1' } as never })
      await expect(signOut()).resolves.toBeUndefined()
      expect(localCalls()).toBe(1)
      expect(cleared()).toBe(true)
      expect(loc.href).toBe('/login')
    }
  })
})

describe('회귀 — 성공 경로 그대로', () => {
  it('성공 → local 호출 없음 · 저장소 비움 · /login', async () => {
    await signOut()
    expect(h.calls).toEqual([null])
    expect(localCalls()).toBe(0)
    expect(cleared()).toBe(true)
    expect(loc.href).toBe('/login')
  })
})
