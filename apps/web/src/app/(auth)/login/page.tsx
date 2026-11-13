// apps/web/src/app/(auth)/login/page.tsx
// 로그인 — Parts Kit + Linear/Vercel 미니멀
// v5: 복귀 경로·에러 매핑·입력 검증을 lib/auth/* 공유 모듈로 이관 (중복 3벌 제거).
//     소셜 버튼은 Supabase provider 전원 미설정이라 제거 — provider 설정 시 git 이력 복원.

'use client'

import { AlertCircle, ArrowRight, Lock, Mail } from 'lucide-react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useEffect, useRef, useState } from 'react'

import { Card } from '@/components/ui/Card'
import { FormField } from '@/components/ui/FormField'
import { Input } from '@/components/ui/Input'
import { blockedReasonCode, isUsableAccount } from '@/lib/auth/account'
import {
  DELETED_MESSAGE,
  SUSPENDED_MESSAGE,
  mapAuthError,
  mapCallbackError,
} from '@/lib/auth/errors'
import { loginUrlWithReturn, resolveReturnTo } from '@/lib/auth/redirect'
import { isValidEmail } from '@/lib/auth/validation'
import { createClient as createAttemptClient } from '@supabase/supabase-js'

import { createClient } from '@/lib/supabase/client'

/** 계정 상태를 읽지 못함(T-0513) — 정지 · 해지와 다르다(확인하지 못했을 뿐) */
const STATUS_UNVERIFIED_MESSAGE = '계정 상태를 지금 확인하지 못했어요. 잠시 뒤 다시 로그인해 주세요.'

// ══════════════════════════════════════════════════════════════
// Form — useSearchParams 를 쓰므로 Suspense 안쪽에 둔다
// ══════════════════════════════════════════════════════════════
function LoginForm() {
  const router = useRouter()
  const searchParams = useSearchParams()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  // handleSubmit 안에서는 제출 순간의 실제 입력값과 구분한다
  const emailState = email
  const passwordState = password
  const [loading, setLoading] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  /** 인증 실패 인라인 배너 메시지 — null 이면 미표시 */
  const [authError, setAuthError] = useState<string | null>(() => {
    // /api/auth/callback 에서 ?error=... 코드로 redirect 됨
    // 미들웨어가 정지 계정을 되돌려보낼 때도 같은 파라미터를 쓴다
    const code = searchParams.get('error')
    if (code === 'suspended') return SUSPENDED_MESSAGE
    if (code === 'deleted') return DELETED_MESSAGE
    return mapCallbackError(code)
  })

  const emailError =
    submitted && (!email || !isValidEmail(email))
      ? !email
        ? '이메일을 입력해주세요'
        : '올바른 이메일 형식이 아닙니다'
      : undefined

  const passwordError = submitted && !password ? '비밀번호를 입력해주세요' : undefined

  // 진행 중인 로그인 — 같은 프레임의 두 번째 Enter 는 loading state 가 바뀌기 전에 들어온다(T-0468)
  const inflight = useRef(false)

  // 상태 조회 실패 분기의 결속(T-0513 F01) — 이 화면의 수명 · 인증 세대. 조회가 걸린 사이 다른 탭에서 B 가 로그인하면
  //   전역 signOut 이 B 를 내보냈다. 늦게 온 A 의 실패는 지금 신원 · 세대 · 수명이 그대로일 때만 처리한다.
  const mountedRef = useRef(true)
  const authGenRef = useRef(0)
  // 하이드레이션 전에는 onSubmit 이 붙지 않아 기본 POST 제출이 화면을 새로 띄우고 입력을 지웠다(E03 · 재방문 5회 중 4회).
  //   연결 전에는 제출 단추를 비활성(aria-busy)으로 둔다 — 비활성 기본 단추는 Enter 암묵 제출도 막는다.
  //   연결 직전에 친 글자 · 자동 완성은 DOM 에만 있다 — 첫 재렌더가 제어 값('')으로 덮기 전에 state 로 옮긴다(실측: updateInput 이 지웠다).
  const [ready, setReady] = useState(false)
  const formRef = useRef<HTMLFormElement>(null)
  useEffect(() => {
    mountedRef.current = true
    const fields = formRef.current?.elements
    const typedEmail = (fields?.namedItem('email') as HTMLInputElement | null)?.value
    const typedPassword = (fields?.namedItem('password') as HTMLInputElement | null)?.value
    if (typedEmail) setEmail(typedEmail)
    if (typedPassword) setPassword(typedPassword)
    setReady(true)
    const { data } = createClient().auth.onAuthStateChange((event) => {
      if (event !== 'INITIAL_SESSION' && event !== 'TOKEN_REFRESHED') authGenRef.current += 1
    })
    return () => {
      mountedRef.current = false
      data.subscription.unsubscribe()
    }
  }, [])

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (inflight.current) return
    // 제출 시점의 실제 입력값 — 하이드레이션 전에 친 글자 · 자동 완성은 DOM 에만 있고 onChange 가 오지 않을 수 있다.
    //   표준 FormData 로 같은 순간에 읽어 검증과 이번 시도 하나에 똑같이 쓴다(기록 · 저장 안 함).
    const form = new FormData(e.currentTarget)
    const formEmail = form.get('email')
    const formPassword = form.get('password')
    // 제출된 값이 정본이다 — 칸이 없거나(비활성 · 누락) 문자열이 아니면 빈 값으로 검증한다(낡은 state 로 대신하지 않는다)
    const email = typeof formEmail === 'string' ? formEmail : ''
    const password = typeof formPassword === 'string' ? formPassword : ''
    if (email !== emailState) setEmail(email)
    if (password !== passwordState) setPassword(password)
    setSubmitted(true)
    setAuthError(null)

    if (!email || !password || !isValidEmail(email)) return

    inflight.current = true
    setLoading(true)

    // 이 시도의 인증 세대 — 제출 시점에 고정한다. 그 뒤 공유 브라우저의 인증 사건(다른 탭 로그인 · 로그아웃)이 있으면 이 시도는 낡았다.
    const generation = authGenRef.current
    const current = () => mountedRef.current && authGenRef.current === generation
    // 시도 전용 클라이언트(T-0513 계약 변경 2026-11-03) — 기억 저장소 · 자동 갱신 없음 · 주소 세션 감지 없음 · 공유 쿠키 없음.
    //   로그인과 상태 확인을 여기서 먼저 한다. 확인되기 전에는 공유 브라우저 세션(다른 탭의 B 포함)을 바꾸지도 지우지도 않는다.
    const attempt = createAttemptClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } },
    )
    /**
     * 실패 · 차단 — 시도 전용 세션만 정리한다. 공유 signOut 은 부르지 않는다.
     * 시도 클라이언트의 signOut({ scope: 'local' }) 은 그 시도의 토큰으로 /logout?scope=local 을 한 번 부르고(그 세션만 끊긴다)
     * 시도 클라이언트의 기억 저장소만 비운다 — 공유 쿠키 · 다른 탭의 B 는 건드리지 않는다.
     */
    const discardAttempt = async () => {
      try {
        await attempt.auth.signOut({ scope: 'local' })
      } catch {
        /* 시도 전용 기억 저장소 — 지우기 실패여도 공유 브라우저에는 실린 적이 없다 */
      }
    }

    try {
      const { data, error } = await attempt.auth.signInWithPassword({
        email: email.trim(),
        password,
      })

      if (error) {
        if (current()) setAuthError(mapAuthError(error.message))
        return
      }

      // 로그인 응답에 신원 · 세션이 없으면 확인할 수 없다 — 공유 세션에 싣지 않는다
      const owner = data.user?.id
      const session = data.session
      if (!owner || !session) {
        await discardAttempt()
        if (current()) setAuthError(STATUS_UNVERIFIED_MESSAGE)
        return
      }

      // ── 계정 상태 확인 — 정지·해지 계정은 자격증명이 맞아도 들여보내지 않는다 ──
      // (미들웨어도 매 요청 검사하지만, 여기서 막아야 사용자가 사유를 즉시 본다)
      // 상태를 읽지 못했으면(오류 · 예외) 들여보내지 않는다(T-0513) — 예전엔 오류를 버려 status=undefined 가 「사용 가능」으로
      //   통과했다(fail-open). 정지 · 해지 문구는 쓰지 않는다(그건 확인된 사실일 때만). 다시 묻기(자동 재시도)는 없다.
      let profile: unknown = null
      let statusReadFailed = false
      try {
        const res = await attempt
          .from('user_profiles')
          .select('status')
          .eq('user_id', owner)
          .maybeSingle()
        profile = res.data
        statusReadFailed = !!res.error
      } catch {
        statusReadFailed = true
      }
      if (statusReadFailed) {
        await discardAttempt()
        // 낡은 시도(화면이 내려감 · 그 사이 다른 인증 사건)는 문구도 남기지 않는다
        if (current()) setAuthError(STATUS_UNVERIFIED_MESSAGE)
        return
      }

      const status = (profile as { status?: string | null } | null)?.status
      if (!isUsableAccount(status)) {
        await discardAttempt()
        if (current()) setAuthError(blockedReasonCode(status) === 'deleted' ? DELETED_MESSAGE : SUSPENDED_MESSAGE)
        return
      }

      // 확인된 세션만 공유 브라우저에 싣는다 — 기존 공유 클라이언트의 공개 API(setSession). 낡은 시도는 싣지도 이동하지도 않는다.
      if (!current()) {
        await discardAttempt()
        return
      }
      // ⚠️ 여기서 시도 클라이언트를 signOut 하지 않는다 — 그 호출은 같은 세션을 서버에서 끊는다(auth-js _signOut 은 scope 와 무관하게
      //   /logout 을 부른다). 시도 클라이언트는 기억 저장소 · 자동 갱신 없음이라 이 함수가 끝나면 버려진다.
      const published = await createClient().auth.setSession({
        access_token: session.access_token,
        refresh_token: session.refresh_token,
      })
      if (published.error || published.data.session?.user?.id !== owner) {
        if (current()) setAuthError(STATUS_UNVERIFIED_MESSAGE)
        return
      }
      // setSession 자신의 SIGNED_IN 이 세대를 올린다 — 이 시도가 낸 사건이므로 화면 수명만 다시 본다
      if (!mountedRef.current) return

      // 로그인 성공 → 복귀 경로 (next·returnTo·redirect 별칭 모두 수용, open redirect 차단)
      //
      // ⚠️ `push` 가 아니라 `replace` 다 — 히스토리에서 로그인 화면을 지운다.
      //    `push` 였을 때는 복귀 직후 **뒤로가기 한 번**이면 `/login?next=…` 가 다시 떴다:
      //    이미 로그인한 사람에게 로그인 폼이 보이고(미들웨어는 인증 사용자를 인증 화면에서
      //    내보내지 않는다), 거기서 다시 제출하면 무의미한 재인증이다.
      //    같은 저장소의 `reset-password/page.tsx` 는 이 자리에서 이미 `replace` 를 쓴다.
      router.replace(resolveReturnTo(searchParams))
      router.refresh() // Server Component 재실행 (인증 컨텍스트 갱신)
    } catch (err) {
      await discardAttempt()
      if (current()) setAuthError(mapAuthError(err instanceof Error ? err.message : null))
    } finally {
      inflight.current = false
      setLoading(false)
    }
  }

  return (
    <Card variant="elevated" padding="lg" className="rounded-xl">
      {/* ── 헤더 ── */}
      <div className="mb-s-8 text-center">
        <p className="mb-s-3 font-display text-[11px] font-[600] tracking-[0.04em] text-t3">
          다시 만나서 반가워요
        </p>

        <h1 className="mb-s-2 font-editorial text-2xl font-[600] leading-[1.1] tracking-[-0.02em] text-t1 sm:text-3xl">
          로그인
        </h1>
        <p className="font-body text-sm text-t2">
          처음 오셨나요?{' '}
          <Link href={loginUrlWithReturn(resolveReturnTo(searchParams), '/signup')} className="inline-flex min-h-[44px] items-center font-semibold text-p underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)]">
            회원가입
          </Link>
        </p>
      </div>

      {/* ── 인증 에러 배너 (인라인) ── */}
      {authError && (
        <div
          role="alert"
          aria-live="assertive"
          // Next 의 __next-route-announcer__ 도 role=alert 라 테스트에서 충돌한다 — 고유 훅을 준다
          data-testid="auth-error"
          className="mb-s-4 flex items-start gap-s-2 rounded-md border border-error/30 bg-error-light px-s-3 py-s-3 font-body text-sm text-error"
        >
          <AlertCircle size={16} className="mt-px shrink-0" aria-hidden />
          <span>{authError}</span>
        </div>
      )}

      {/* ── 폼 ── */}
      {/* method="post" — 하이드레이션 전 기본 제출이 GET 이면 이메일 · 비밀번호가 주소창 · 기록에 남는다 */}
      <form ref={formRef} method="post" onSubmit={handleSubmit} className="space-y-s-4">
        {/* 이메일 */}
        <FormField label="이메일" required error={emailError}>
          {(props) => (
            <Input
              type="email"
              placeholder="user@vocaflow.com"
              prefix={<Mail size={16} />}
              state={emailError ? 'error' : 'default'}
              name="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              {...props}
            />
          )}
        </FormField>

        {/* 비밀번호 + 로그인 — 「비밀번호 찾기」는 DOM 상 로그인 단추 뒤에 두고(탭 순서: 이메일 → 비밀번호 → 로그인 → 비밀번호 찾기),
            보이는 자리는 예전처럼 비밀번호 라벨 줄 오른쪽이다(E03: 라벨 옆 DOM 이라 이메일 다음 Tab 이 재설정 링크로 갔다). */}
        <div className="relative space-y-s-4">
          {/* 비밀번호 */}
          <FormField
            label="비밀번호"
            required
            error={passwordError}
          >
            {(props) => (
              <Input
                type="password"
                placeholder="비밀번호 입력"
                prefix={<Lock size={16} />}
                showPasswordToggle
                state={passwordError ? 'error' : 'default'}
                name="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                {...props}
              />
            )}
          </FormField>
          <button
            type="submit"
            // disabled 는 누른 버튼에서 키보드 초점을 빼앗아 body 로 떨어뜨린다(T-0468) — 중복 제출은 handleSubmit 의 inflight 가 막는다
            aria-disabled={loading || undefined}
            // 하이드레이션 전에만 진짜 disabled — 이때는 누를 초점도 없고, 기본 POST 제출(입력 소실)을 막는 것이 목적이다
            disabled={!ready}
            aria-busy={!ready || undefined}
            className={`group relative mt-s-2 flex h-12 w-full items-center justify-center gap-s-2 rounded-md bg-p font-display text-sm font-semibold tracking-[-0.005em] text-[var(--on-p)] shadow-sm transition-all duration-normal hover:bg-p-hover hover:shadow-md active:scale-[0.99] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] aria-disabled:cursor-not-allowed aria-disabled:opacity-60 disabled:cursor-wait disabled:opacity-60`}
          >
            {!ready ? (
              <>
                <span className="border-current/30 h-3.5 w-3.5 animate-spin rounded-full border-[1.5px] border-t-current" aria-hidden />
                <span>준비 중...</span>
              </>
            ) : loading ? (
              <>
                <span className="border-current/30 h-3.5 w-3.5 animate-spin rounded-full border-[1.5px] border-t-current" />
                <span>로그인 중...</span>
              </>
            ) : (
              <>
                <span>로그인</span>
                <ArrowRight
                  size={16}
                  className="transition-transform duration-normal group-hover:translate-x-0.5"
                />
              </>
            )}
          </button>
          <Link
            href="/reset-password"
            /* 44px 탭 대상 유지(CLAUDE.md 절대 금지 · 실측 390px). 라벨 줄(약 20px) 가운데에 맞춰 위로 12px 올린다. */
            className="absolute right-0 top-[-12px] !mt-0 inline-flex min-h-[44px] items-center font-display text-[11px] font-[600] tracking-[0.04em] text-t3 transition-colors duration-normal hover:text-p focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)]"
          >
            비밀번호 찾기
          </Link>
        </div>

        {/* 푸터 — 세션은 Supabase refresh token 이 자동 연장한다 (별도 "로그인 유지" 토글 없음) */}
        <p className="pt-s-2 text-center font-display text-[11px] font-[600] tracking-[0.04em] text-t3">
          안전한 인증 · 산업 표준 암호화
        </p>
      </form>
    </Card>
  )
}

/** useSearchParams 사용 컴포넌트를 감싸는 로딩 골격 (Suspense fallback). */
function LoginSkeleton() {
  return (
    <Card variant="elevated" padding="lg" className="rounded-xl">
      <div className="flex h-72 items-center justify-center">
        <span
          className="border-current/30 h-5 w-5 animate-spin rounded-full border-2 border-t-current text-t3"
          role="status"
          aria-label="로그인 화면 준비 중"
        />
      </div>
    </Card>
  )
}

// ══════════════════════════════════════════════════════════════
// Page
// ══════════════════════════════════════════════════════════════
export default function LoginPage() {
  // useSearchParams 는 Suspense 경계가 없으면 페이지 전체가 CSR 로 이탈한다 (Next 14).
  return (
    <Suspense fallback={<LoginSkeleton />}>
      <LoginForm />
    </Suspense>
  )
}
