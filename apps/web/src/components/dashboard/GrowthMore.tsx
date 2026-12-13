// apps/web/src/components/dashboard/GrowthMore.tsx
//
// Growth 보조 구획 접기 — 「오늘 할 일」과 경쟁하지 않도록 덜 자주 보는 블록(어휘 무게중심 · 최근 학습)을
// 기본으로 접어 둔다. 내용은 서버가 이미 그려 넘기며(추가 조회 0), 여기서는 펼침만 맡는다.

'use client'

import { ChevronDown } from 'lucide-react'

import { track } from '@/lib/analytics/client'

export function GrowthMore({ summary, children }: { summary: string; children: React.ReactNode }) {
  return (
    <details
      data-testid="dashboard-more"
      className="group mt-12 rounded-[var(--r-xl)] border border-[var(--bd)] bg-[var(--bg)]"
      onToggle={(e) => track({ name: 'growth_more_toggled', props: { open: (e.currentTarget as HTMLDetailsElement).open } })}
    >
      <summary className="flex min-h-[48px] cursor-pointer list-none items-center justify-between gap-3 rounded-[var(--r-xl)] px-5 font-display text-[15px] font-[700] text-[var(--t1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] [&::-webkit-details-marker]:hidden">
        <span className="break-keep">{summary}</span>
        <ChevronDown size={18} aria-hidden className="shrink-0 text-[var(--t2)] motion-safe:transition-transform group-open:rotate-180" />
      </summary>
      <div className="flex flex-col gap-4 px-5 pb-5">{children}</div>
    </details>
  )
}
