// apps/web/src/middleware.ts
// Next.js 미들웨어 — Supabase 세션 갱신 + 계정 상태 게이트 + /admin/* RBAC 가드.
//
// v06.140 수정 3건:
//   1) 복귀 파라미터를 ?next= 로 고정하고 **쿼리스트링까지** 싣는다.
//      (로그인 화면은 ?returnTo= 를 읽고 있어 예전엔 복귀가 전부 /hub 로 떨어졌다.
//       이름 계약은 lib/auth/redirect.ts 가 단독 소유한다.)
//   2) /admin 통과 역할을 admin|curator 로 맞춘다.
//      미들웨어만 role==='admin' 을 요구해서 **curator 는 어떤 admin 화면에도
//      들어갈 수 없었다** — RSC 가드(requireAdmin)는 curator 를 허용하는데 그 앞에서 막혔다.
//   3) user_profiles.status 게이트 추가.
//      정지·해지 계정을 검사하는 코드가 어디에도 없어, 정지시켜도 그대로 전 기능을 썼다.

import { NextResponse, type NextRequest } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import type { Database } from '@vocaflow/types'

import { blockedReasonCode, canAccessAdminConsole, isUsableAccount } from '@/lib/auth/account'
import { loadAccountProfile } from '@/lib/auth/profile-cache'
import { requiresAuth } from '@/lib/auth/protected-routes'
import { RETURN_PARAM, safeInternalPath } from '@/lib/auth/redirect'
import { devAdminBypass, devLearnerLogin } from '@/lib/auth/dev-bypass'
import { LEGACY_PLAY_PATH, LEGACY_PLAY_PROFILE_COOKIE, PLAY_APP_PATH, PLAY_PROFILE_COOKIE } from '@/lib/brand'

/**
 * 계정 상태 조회를 건너뛰는 경로 — 공개 화면과 인증 화면.
 * (여기서 정지 검사를 하면 정지 사용자가 로그인 화면조차 못 열어 무한 리다이렉트가 된다.)
 */
const STATUS_CHECK_SKIP_PREFIXES = [
  '/login',
  '/signup',
  '/reset-password',
  '/verify-email',
  '/api/auth',
  '/terms',
  '/privacy',
  '/about',
  '/pricing',
]

function skipsStatusCheck(pathname: string): boolean {
  if (pathname === '/') return true
  return STATUS_CHECK_SKIP_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))
}

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request })

  // 세션 갱신 (모든 요청)
  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => {
            request.cookies.set(name, value)
          })
          response = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) => {
            response.cookies.set(name, value, options)
          })
        },
      },
    },
  )

  // 신원을 **모르는 것**과 **로그인 안 한 것**을 가른다(T-0489). 세션이 없을 뿐(AuthSessionMissingError)이거나
  // 오류가 없거나 4xx 확정 거절이면 비로그인이다. 일시적 실패(네트워크 · 5xx)나 호출 자체의 throw 만 신원 미상 —
  // 로그인한 학습자를 /login 으로 내쫓지 않고 통과시켜 페이지의 「신원 확인 불가」 상태가 뜨게 한다.
  // 데이터는 여전히 RLS 가 막는다(여기서 여는 데이터 경로는 없다).
  let user: Awaited<ReturnType<typeof supabase.auth.getUser>>['data']['user'] = null
  let identityUnknown = false
  try {
    const { data, error } = await supabase.auth.getUser()
    user = data?.user ?? null
    // 미상은 **일시적** 실패만: AuthRetryableFetchError · status 0(네트워크) · 5xx. 4xx(위조 토큰 bad_jwt ·
    // 폐기된 세션 refresh_token_not_found 등)는 확정 거절이라 비로그인과 같이 /login 으로 보낸다.
    if (!user && error) {
      const e = error as { name?: unknown; status?: unknown }
      const status = typeof e.status === 'number' ? e.status : null
      identityUnknown = e.name === 'AuthRetryableFetchError' || status === 0 || (status !== null && status >= 500)
    }
  } catch {
    user = null
    identityUnknown = true
  }

  // 리다이렉트 응답에도 getUser 가 갱신/회전시킨 세션 쿠키를 반드시 실어 보낸다.
  //   (누락 시 토큰 회전이 리다이렉트와 겹치면 새 쿠키 유실 → 옛 refresh 토큰 무효 →
  //    세션이 끊겨 "갑자기 로그아웃" 발생. Supabase SSR 미들웨어 필수 패턴.)
  const redirectTo = (pathname: string, params?: Record<string, string>): NextResponse => {
    const url = request.nextUrl.clone()
    url.pathname = pathname
    url.search = ''
    for (const [key, value] of Object.entries(params ?? {})) url.searchParams.set(key, value)
    const redirect = NextResponse.redirect(url)
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie)
    return redirect
  }

  /** 신원 확인 불가(일시 실패) — 갱신 쿠키를 실은 중립 503. 캐시하지 않는다. */
  const identityUnavailable = (): NextResponse => {
    const res = new NextResponse(
      '<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><title>잠시 확인할 수 없어요</title></head>' +
        '<body><main><h1>지금은 로그인 상태를 확인할 수 없어요</h1>' +
        '<p>로그아웃된 것은 아니에요. 잠시 뒤 이 페이지를 다시 열어 주세요.</p></main></body></html>',
      { status: 503, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } },
    )
    for (const cookie of response.cookies.getAll()) res.cookies.set(cookie)
    return res
  }

  /** 현재 요청 경로 + 쿼리 — 로그인 후 여기로 되돌린다. */
  const currentPath =
    safeInternalPath(`${request.nextUrl.pathname}${request.nextUrl.search}`) ?? null

  const pathname = request.nextUrl.pathname
  const isAdminRoute = pathname.startsWith('/admin')

  // ── 로그인한 사람에게 `/` 는 랜딩이 아니다 ─────────────────────────────
  // 랜딩은 검색이 도착하는 정문이라 **익명에게 맞춰** 만들어졌다(가입 CTA · 무료 근거 · 소개).
  // 로그인한 사람이 주소만 치고 들어오면 그 화면은 이미 내린 결정을 다시 묻는다.
  //
  // 페이지 안에서 세션을 읽어 갈라 놓지 않는 이유: `/` 는 `revalidate = 86400` 인 ISR 이라
  // 페이지가 auth 를 조회하는 순간 **캐시가 깨져** 크롤러가 받는 화면까지 매 요청 렌더된다.
  // 미들웨어는 캐시 앞에서 돌기 때문에 익명 요청은 그대로 캐시된 랜딩을 받는다.
  // 세션 조회(getUser)는 위에서 이미 했으니 왕복이 늘지도 않는다.
  //
  // ⚠️ 이 리다이렉트를 먼저 넣었으면 **모바일에서 `/teacher` 로 가는 마지막 길이 끊겼다** —
  //    랜딩 CTA 가 그때까지 유일한 통로였다. `MobileUtilityBar` 가 생긴 뒤에야 안전하다.
  if (user && pathname === '/') return redirectTo('/hub')

  // 개발 전용 자동 로그인 (DEV_AUTO_LOGIN=1, 프로덕션 무효 — lib/auth/dev-bypass.ts)
  // 로그인이 필요한 화면 · /login 에 비로그인으로 오면 개발 계정으로 실제 로그인한 뒤 같은 주소로 다시 보낸다
  // (세션 쿠키는 이번 응답에 실리고, 페이지의 getUser 는 다음 요청부터 그 쿠키를 읽는다).
  if (!user && !identityUnknown && (pathname === '/login' || requiresAuth(pathname))) {
    const creds = devLearnerLogin()
    if (creds) {
      const { error } = await supabase.auth.signInWithPassword(creds)
      if (!error) {
        if (pathname !== '/login') return redirectTo(pathname, Object.fromEntries(request.nextUrl.searchParams))
        const next = safeInternalPath(request.nextUrl.searchParams.get(RETURN_PARAM) ?? '') ?? '/hub'
        const url = new URL(next, request.nextUrl.origin)
        return redirectTo(url.pathname, Object.fromEntries(url.searchParams))
      }
    }
  }

  // 개발 전용 우회 (DEV_ADMIN_BYPASS=1, 프로덕션 무효) — 상태·역할 검사 생략
  if (isAdminRoute && devAdminBypass()) {
    return response
  }

  // ── 프로필 1회 조회로 상태·역할을 함께 판정 (admin 경로는 어차피 필요했다) ──
  const needsProfile = !!user && (isAdminRoute || !skipsStatusCheck(pathname))

  let profileRole: string | null = null
  let profileStatus: string | null = null

  if (needsProfile) {
    // ── 요청마다 다시 읽지 않는다 (2026-09-06 장애, 발견 #43) ──────────
    // 36분에 프로필 조회 **3,482건**이 여기서 나갔고 그것이 읽기 포화의 단일 최대
    // 기여자였다. 역할·상태는 요청마다 바뀌는 값이 아니다 — 겹치는 요청은 합치고
    // 짧은 TTL 안에서는 다시 쓴다. 무엇이 늦어지는지는 `profile-cache.ts` 머리말에 적혀 있다.
    //
    // ⚠️ **조회 실패를 "프로필 없음" 으로 뭉개지 않는다.** 예전에는 error 를 버리고
    //   data 만 봐서 둘이 같은 결과(role/status = null)로 떨어졌다. 그대로 캐시하면
    //   순간적 오류가 TTL 동안 굳어 관리자를 비관리자로 만든다.
    const result = await loadAccountProfile(user!.id, async () => {
      const { data, error } = await supabase
        .from('user_profiles')
        .select('role, status')
        .eq('user_id', user!.id)
        .maybeSingle()
      if (error) return { ok: false as const }
      const row = data as { role?: string | null; status?: string | null } | null
      return { ok: true as const, profile: row ? { role: row.role ?? null, status: row.status ?? null } : null }
    })

    // 못 읽었으면 **막지도 통과시키지도 않는다** — 예전과 같은 자리에 선다
    // (역할 없음 → /admin 은 막히고, 상태 없음 → 정지로 오인해 내쫓지 않는다).
    profileRole = result.ok ? (result.profile?.role ?? null) : null
    profileStatus = result.ok ? (result.profile?.status ?? null) : null

    // 정지·해지 계정은 세션을 끊고 사유와 함께 로그인 화면으로
    if (result.ok && !isUsableAccount(profileStatus)) {
      await supabase.auth.signOut()
      return redirectTo('/login', { error: blockedReasonCode(profileStatus) ?? 'suspended' })
    }
  }

  const toLogin = () =>
    redirectTo('/login', currentPath ? { [RETURN_PARAM]: currentPath } : undefined)

  // ── /admin/* 가드 ──
  if (isAdminRoute) {
    if (!user) return toLogin()
    if (!canAccessAdminConsole(profileRole)) {
      return redirectTo('/hub')
    }
    return response
  }

  // ── 개인 화면 가드 (lib/auth/protected-routes.ts 가 목록의 단독 소유자) ──
  // 예전엔 페이지마다 손으로 붙인 getUser→redirect 뿐이라 48 중 32 라우트가 열려 있었다.
  // 도서·만화 카탈로그는 공개로 남긴다 (발견·SEO).
  if (!user && requiresAuth(pathname)) {
    // 신원 미상이면 **페이지로 보내지 않는다** — 하류 페이지의 getUser 가 성공하면 정지 · 해지 계정이
    // 위의 상태 검사를 건너뛰고 들어간다. 로그인으로 내쫓지도 않는다(로그인한 학습자일 수 있다).
    // 갱신 쿠키를 실은 중립 503 만 낸다 — signOut · 재시도 · 추가 Auth 조회 없음.
    if (identityUnknown) return identityUnavailable()
    return toLogin()
  }

  // Old bookmarks retain the selected child when crossing the cookie path boundary.
  // Account status and authentication gates above still run before this redirect.
  if ([LEGACY_PLAY_PATH, `${LEGACY_PLAY_PATH}/course`, `${LEGACY_PLAY_PATH}/complete`].includes(pathname) && request.method === 'GET') {
    const url = request.nextUrl.clone()
    url.pathname = PLAY_APP_PATH + pathname.slice(LEGACY_PLAY_PATH.length)
    const renamed = NextResponse.redirect(url)
    for (const cookie of response.cookies.getAll()) renamed.cookies.set(cookie)
    const selected = request.cookies.get(LEGACY_PLAY_PROFILE_COOKIE)?.value
    // This is a selection hint, not authentication. The page validates ownership
    // after sign-in, including when a bookmark was opened while signed out.
    if (!request.cookies.has(PLAY_PROFILE_COOKIE) && selected && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(selected)) {
      renamed.cookies.set(PLAY_PROFILE_COOKIE, selected, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 60 * 60 * 24 * 365 })
    }
    return renamed
  }
  return response
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
}
