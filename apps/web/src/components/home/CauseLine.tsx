// apps/web/src/components/home/CauseLine.tsx
'use client'
//
// `/hub` 「오늘」 자리의 반복 오답 원인 한 줄(2026-11-14 · 트랙 B 지시 #13).
// 구문 연습에서 최근 14일 같은 원인이 2회 이상이면 「지금 블록」과 상관없이 한 줄로 보인다. 문장 · 목적지는 lib/learner/today-blocks.causeLine 이 정한다.
// 처방 블록의 구성 · 순서 · 분량 · 완료 판정은 건드리지 않는다. 원인이 없으면 그리지 않는다.

import Link from 'next/link'
import { ArrowRight, Lightbulb } from 'lucide-react'

import { track } from '@/lib/analytics/client'
import type { CauseLine as Line } from '@/lib/learner/today-blocks'

export function CauseLine({ line }: { line: Line | null }) {
  if (!line) return null
  return (
    <Link
      href={line.href}
      data-testid="hub-cause-line"
      data-cause={line.cause}
      data-block={line.block}
      onClick={() => track({ name: 'hub_cause_clicked', props: { cause: line.cause, block: line.block } })}
      className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[var(--bd)] bg-[var(--bg)] px-4 text-[14px] text-[var(--t1)] transition-colors duration-[var(--dur-quick)] hover:border-[var(--t2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)]"
    >
      <Lightbulb size={15} aria-hidden />
      <span className="break-keep">{line.text}</span>
      <ArrowRight size={14} aria-hidden />
    </Link>
  )
}
