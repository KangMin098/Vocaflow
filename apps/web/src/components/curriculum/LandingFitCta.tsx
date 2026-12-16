// apps/web/src/components/curriculum/LandingFitCta.tsx
// 대문 커리큘럼 섹션의 진단 입구 — 히어로가 주 행동이라 여기는 보조(테두리) 버튼. 띠·히어로와 같은 이벤트(target 'fit').
'use client'

import { ArrowRight } from 'lucide-react'
import Link from 'next/link'

import { track } from '@/lib/analytics/client'

export function LandingFitCta() {
  return (
    <Link
      href="/fit"
      onClick={() => track({ name: 'landing_cta_clicked', props: { target: 'fit' } })}
      className="inline-flex min-h-[48px] items-center gap-2 rounded-full border border-[var(--t1)] bg-[var(--bg)] px-6 font-display text-[15px] font-[700] text-[var(--t1)] no-underline transition-colors duration-[var(--dur-fast)] hover:bg-[var(--bg2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] focus-visible:ring-offset-2 "
    >
      내 칸 진단하기
      <ArrowRight size={18} aria-hidden />
    </Link>
  )
}
