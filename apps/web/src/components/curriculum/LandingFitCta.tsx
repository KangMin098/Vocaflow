// apps/web/src/components/curriculum/LandingFitCta.tsx
// 대문 첫 화면의 주 행동 하나 — 「내 칸 진단하기」(/fit). 띠의 「진단 해보기」와 같은 이벤트로 센다(target 'fit').
'use client'

import { ArrowRight } from 'lucide-react'
import Link from 'next/link'

import { track } from '@/lib/analytics/client'

export function LandingFitCta() {
  return (
    <Link
      href="/fit"
      onClick={() => track({ name: 'landing_cta_clicked', props: { target: 'fit' } })}
      className="inline-flex min-h-[52px] items-center gap-2 rounded-full bg-[var(--p)] px-7 font-display text-[16px] font-[700] text-[var(--on-p)] no-underline shadow-[var(--sh-md)] transition-transform duration-[var(--dur-fast)] hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] focus-visible:ring-offset-2 motion-reduce:hover:translate-y-0"
    >
      내 칸 진단하기
      <ArrowRight size={18} aria-hidden />
    </Link>
  )
}
