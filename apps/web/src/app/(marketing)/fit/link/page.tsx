// apps/web/src/app/(marketing)/fit/link/page.tsx
// `/fit` 고정 예시 체험 → 계정 연결 동의 화면(T-0359). 로그인 · 가입의 `next` 가 돌아오는 곳.
//
// GET · RSC 렌더 · prefetch 는 읽기 전용이다(S01) — 서버 컴포넌트에서 쿠키를 바꾸거나 prepare 를 부르지 않는다.
//   모든 변경(prepare · claim · decline · abandon)은 화면의 명시적 버튼 → POST /api/fit/trial 로만.
// 기본 꺼짐 — NEXT_PUBLIC_FIT_TRIAL_LINK 가 '1' 이 아니면 404(지금의 공개 경로는 그대로).
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { TrialLinkConsent } from '@/components/textfit/TrialLinkConsent'
import { TRIAL_LINK_PUBLIC_ENABLED } from '@/lib/textfit/trial-link-contract'

export const metadata: Metadata = {
  title: '체험 기록 연결',
  robots: { index: false, follow: false },
}

export const dynamic = 'force-dynamic'

export default function FitTrialLinkPage() {
  if (!TRIAL_LINK_PUBLIC_ENABLED) notFound()
  return (
    // 레이아웃((marketing)/layout.tsx)이 이미 <main> 을 그린다 — 여기서 또 그리면 main 랜드마크가 둘이 된다.
    <div className="mx-auto flex w-full max-w-[720px] flex-col gap-4 px-6 py-10">
      <TrialLinkConsent />
    </div>
  )
}
