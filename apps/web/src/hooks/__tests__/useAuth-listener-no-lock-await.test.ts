// apps/web/src/hooks/__tests__/useAuth-listener-no-lock-await.test.ts
// E03 합성 코호트(2026-11-13) 실측 결함 회귀 — 랜딩 헤더 「로그인」 링크로 클라이언트 이동한 /login 에서
//   setSession 이 끝나지 않아 「로그인 중…」 무한 대기. 원인: useUser 의 onAuthStateChange 콜백이 인증 잠금 안에서
//   supabase 조회(fetchProfile)를 await 했다(auth-js 는 구독자를 await 한다 → 같은 잠금을 기다리는 교착).
// 계약: 콜백은 동기적으로 끝나야 하고(Promise 를 돌려주지 않음), 프로필 조회는 콜백 반환 뒤에 시작한다.
import { afterEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  listener: null as null | ((event: string, session: unknown) => unknown),
  profileCalls: 0,
}))
vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    auth: {
      onAuthStateChange: (cb: (event: string, session: unknown) => unknown) => {
        h.listener = cb
        return { data: { subscription: { unsubscribe() {} } } }
      },
      getUser: async () => ({ data: { user: null }, error: null }),
    },
    from: () => ({
      select: () => ({
        eq: () => ({
          single: async () => {
            h.profileCalls += 1
            return { data: { user_id: 'u1', role: 'user' }, error: null }
          },
        }),
      }),
    }),
  }),
}))

import { ensureAuthListener } from '../useAuth'
import { useAuthStore } from '@/stores/authStore'

afterEach(() => {
  vi.useRealTimers()
})

describe('useAuth listener — no supabase await inside the auth lock', () => {
  it('returns synchronously on SIGNED_IN and fetches the profile only after the callback', async () => {
    vi.useFakeTimers()
    ensureAuthListener()
    expect(h.listener).not.toBeNull()
    const ret = h.listener!('SIGNED_IN', { user: { id: 'u1' } })
    expect(ret instanceof Promise).toBe(false)
    expect(h.profileCalls).toBe(0)
    expect(useAuthStore.getState().user?.id).toBe('u1')
    await vi.runAllTimersAsync()
    expect(h.profileCalls).toBe(1)
    expect(useAuthStore.getState().profile).toMatchObject({ user_id: 'u1' })
  })

  it('계정이 바뀌면 프로필 조회가 끝날 때까지 profile=null · loading=true', async () => {
    vi.useFakeTimers()
    ensureAuthListener()
    useAuthStore.getState().setUser({ id: 'u1' } as never)
    useAuthStore.getState().setProfile({ user_id: 'u1', role: 'admin' } as never)
    useAuthStore.getState().setLoading(false)
    h.listener!('SIGNED_IN', { user: { id: 'u2' } })
    expect(useAuthStore.getState().user?.id).toBe('u2')
    expect(useAuthStore.getState().profile).toBeNull()
    expect(useAuthStore.getState().isLoading).toBe(true)
    await vi.runAllTimersAsync()
    expect(useAuthStore.getState().isLoading).toBe(false)
    expect(useAuthStore.getState().profile).not.toBeNull()
  })
})
