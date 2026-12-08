// apps/web/src/hooks/useAuth.ts
//
// 인증 훅 + signOut 함수.
//
// 제공 API:
//   - useUser()         — 현재 user / profile / role / isLoading / isAuthenticated 반환
//   - signOut()         — 로그아웃 후 '/' 로 hard reload (서버 캐시 무효화)
//
// 동작:
//   - 첫 useUser() 호출 시 모듈 단일 리스너 초기화 (다중 컴포넌트가 호출해도 1번만)
//   - supabase.auth.onAuthStateChange 로 SIGNED_IN/SIGNED_OUT/TOKEN_REFRESHED 추적
//   - 인증 후 user_profiles 자동 fetch (없으면 profile=null 유지)
//
// ⚠️ 보안:
//   - 토큰은 Supabase ssr 가 httpOnly 쿠키로 관리 (브라우저 JS 접근 X)
//   - 본 훅은 user 객체 (id/email/metadata) 만 노출
//   - console.log 시 user.id 만 (전체 객체 출력 금지)

'use client'

import { useEffect } from 'react'
import { loginUrlWithReturn } from '@/lib/auth/redirect'

import type { UserRole } from '@vocaflow/types'
import { useAuthStore, type UserProfile } from '@/stores/authStore'
import { createClient } from '@/lib/supabase/client'

// ────────────────────────────────────────────────────────────
// 모듈 single-shot 리스너 초기화
// ────────────────────────────────────────────────────────────

let initialized = false
let unsubscribe: (() => void) | null = null

async function fetchProfile(userId: string): Promise<UserProfile | null> {
  const supabase = createClient()
  const { data, error } = await supabase
    .from('user_profiles')
    .select('*')
    .eq('user_id', userId)
    .single()

  if (error) {
    // 프로필 미존재 = 신규 사용자 (auth 가입 직후 / 트리거 미설정 등) — null 로 유지
    return null
  }
  return data
}

export function ensureAuthListener() {
  if (initialized) return
  initialized = true

  const supabase = createClient()
  const store = useAuthStore.getState()

  // 초기 사용자 로드 (페이지 첫 mount 시)
  void supabase.auth.getUser().then(async ({ data: { user } }) => {
    if (user) {
      store.setUser(user)
      const profile = await fetchProfile(user.id)
      store.setProfile(profile)
    }
    store.setLoading(false)
  })

  // 인증 이벤트 리스너 — 로그인/로그아웃/토큰 갱신
  // ⚠️ 콜백 안에서 supabase 호출을 await 하지 않는다. auth-js 는 인증 잠금을 쥔 채 구독자를 await 하므로,
  //   여기서 fetchProfile(내부 getSession 이 같은 잠금을 기다림)을 기다리면 setSession 이 영영 끝나지 않는다.
  //   실측(E03 합성 코호트 2026-11-13): 랜딩 헤더 「로그인」 링크로 클라이언트 이동한 /login 에서 「로그인 중…」 무한 대기.
  //   프로필 조회는 잠금이 풀린 다음 틱으로 미룬다(Supabase 문서 권고 패턴).
  const { data: { subscription } } = supabase.auth.onAuthStateChange(
    (event, session) => {
      if (event === 'SIGNED_OUT' || !session) {
        useAuthStore.getState().clear()
        return
      }
      if (session.user) {
        const user = session.user
        const prevId = useAuthStore.getState().user?.id
        useAuthStore.getState().setUser(user)
        if (prevId !== user.id) {
          // 계정이 바뀌면 이전 계정의 프로필·role 을 새 사용자 몫으로 보이지 않게 한다 — 조회가 끝날 때까지 로딩.
          useAuthStore.getState().setProfile(null)
          useAuthStore.getState().setLoading(true)
        }
        setTimeout(() => {
          void fetchProfile(user.id).then((profile) => {
            if (useAuthStore.getState().user?.id !== user.id) return
            useAuthStore.getState().setProfile(profile)
            useAuthStore.getState().setLoading(false)
          })
        }, 0)
      }
    },
  )

  unsubscribe = () => subscription.unsubscribe()
}

// ────────────────────────────────────────────────────────────
// useUser — 현재 인증 상태를 반환하는 hook
// ────────────────────────────────────────────────────────────

export interface UseUserResult {
  user: ReturnType<typeof useAuthStore.getState>['user']
  profile: UserProfile | null
  /** user_profiles.role — 로딩/미인증 시 'user' (안전 기본값) */
  role: UserRole | string
  isLoading: boolean
  isAuthenticated: boolean
}

/**
 * 클라이언트 컴포넌트에서 현재 인증 사용자 정보를 구독합니다.
 *
 * @example
 *   'use client'
 *   import { useUser } from '@/hooks/useAuth'
 *
 *   export function Header() {
 *     const { user, role, isLoading } = useUser()
 *     if (isLoading) return <Skeleton />
 *     if (!user) return <LoginCTA />
 *     return <span>{role === 'admin' ? '👑 ' : ''}{user.email}</span>
 *   }
 */
export function useUser(): UseUserResult {
  // 첫 호출 시 단일 리스너 셋업 (서버에서는 useEffect 가 안 돌아 안전)
  useEffect(() => {
    ensureAuthListener()
    // 모듈 unmount 시 unsubscribe — Next.js dev fast refresh 대응
    return () => {
      // 다른 사용자도 구독 중일 수 있으니 명시적 unmount 시에만 정리
      // (앱 종료 시 자동으로 GC 됨)
    }
  }, [])

  const user = useAuthStore((s) => s.user)
  const profile = useAuthStore((s) => s.profile)
  const isLoading = useAuthStore((s) => s.isLoading)

  return {
    user,
    profile,
    role: profile?.role ?? 'user',
    isLoading,
    isAuthenticated: !!user,
  }
}

// ────────────────────────────────────────────────────────────
// signOut — 로그아웃 + 메인 진입점으로 이동
// ────────────────────────────────────────────────────────────

/**
 * Supabase 세션을 종료하고 `/login` 으로 hard reload 합니다.
 *
 * hard reload 이유:
 *   - Server Component 캐시 무효화 (`supabase/server.ts` 가 새 세션으로 재실행)
 *   - 다른 탭/브라우저의 세션도 onAuthStateChange 로 자동 SIGNED_OUT
 *
 * ⚠️ 서버 호출이 실패해도 **로컬 세션은 반드시 정리하고 이동한다**.
 *    (네트워크 오류로 로그아웃이 중간에 멈추면 사용자는 로그인된 채 갇힌다.)
 *
 * @example
 *   import { signOut } from '@/hooks/useAuth'
 *   <button onClick={() => signOut()}>로그아웃</button>
 */
export async function signOut(returnTo?: string): Promise<{ ok: boolean }> {
  // T-0491 — 서버 revoke 가 실패하면({ error } 반환 · 예외) 이 브라우저의 세션이라도 지운다(scope: 'local').
  // R2 — 그 local 정리도 서버를 부른다(auth-js 2.104.1 _signOut: 네트워크 · 500 이면 세션을 지우기 **전에** error 를 돌려준다).
  //   둘 다 실패하면 세션이 그대로 남는다 — 그때 저장소만 비우고 /login 으로 가면 「로그아웃됨」 이라는 거짓말이다.
  //   그래서 둘 다 실패(또는 클라이언트 생성 실패)면 아무것도 비우지 않고 이동하지 않으며 { ok: false } 를 돌려준다.
  //   호출부(설정)가 사실대로 알리고 학습자가 직접 다시 누른다(자동 재시도 없음). 성공 경로는 그대로다.
  let signedOut = false
  try {
    const supabase = createClient()
    try {
      const { error } = await supabase.auth.signOut()
      signedOut = !error
    } catch {
      signedOut = false
    }
    if (!signedOut) {
      try {
        const { error } = await supabase.auth.signOut({ scope: 'local' })
        signedOut = !error
      } catch {
        signedOut = false
      }
    }
  } catch {
    signedOut = false
  }
  if (!signedOut) return { ok: false }
  useAuthStore.getState().clear()
  if (typeof window !== 'undefined') {
    window.location.href = loginUrlWithReturn(returnTo)
  }
  return { ok: true }
}

// ────────────────────────────────────────────────────────────
// 정리 헬퍼 (테스트용)
// ────────────────────────────────────────────────────────────

/** @internal — 단위 테스트에서 모듈 상태 리셋용 */
export function __resetAuthListener() {
  if (unsubscribe) unsubscribe()
  unsubscribe = null
  initialized = false
}
