// apps/web/src/components/csat/home/CsatTodayLine.tsx
'use client'
//
// Today(`/hub`)의 기출 한 줄 — 서버가 센 「할 차례인 기출 일」이 있으면 그 줄을, 없으면 기존 「기출 이어서」(이 기기의 멈춘 세트 · 복습)를 세운다.
// 문장과 주소는 lib/learner/today-blocks.csatTodayLine 이 정한다(화면에서 짓지 않는다). 누르면 `/csat` 의 「오늘 할 일」로 간다.

import Link from 'next/link'
import { ArrowRight, Target } from 'lucide-react'

import { track } from '@/lib/analytics/client'
import type { CsatTodayLine as Line } from '@/lib/learner/today-blocks'

import { CsatContinueLine } from './CsatContinueLine'

export function CsatTodayLine({ line }: { line: Line | null }) {
  if (!line) return <CsatContinueLine />
  return (
    <Link
      href={line.href}
      data-testid="today-csat-line"
      data-kind={line.kind}
      onClick={() => track({ name: 'csat_resume_clicked', props: { kind: line.kind, from: 'today' } })}
      className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[var(--bd)] bg-[var(--bg)] px-4 text-[14px] text-[var(--t1)] transition-colors duration-[var(--dur-quick)] hover:border-[var(--t2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)]"
    >
      <Target size={15} aria-hidden />
      <span className="break-keep">{line.headline}</span>
      <ArrowRight size={14} aria-hidden />
    </Link>
  )
}
