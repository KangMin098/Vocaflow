// apps/web/src/components/learner/VsPreviousLine.tsx
// 완료 화면 「지난번 대비」 한 줄 — 같은 모듈 직전 세션 정확도(실측)와 이번 정확도.
// 첫 세션 · 비로그인 · 읽기 실패에는 아무것도 그리지 않는다.
'use client'

import { useState } from 'react'

import { compareToPrevious, usePreviousAccuracy } from '@/lib/scores/previous-score'
import type { ScoreModule } from '@/lib/scores/record-score'

export function VsPreviousLine({
  module,
  accuracy,
  downHint,
  className = '',
}: {
  module: ScoreModule
  /** 이번 정확도 0~100 — null 이면 비교하지 않는다(판정 0건 등) */
  accuracy: number | null
  /** 내려갔을 때 덧붙일 한 마디(없으면 수치만) */
  downHint?: string
  className?: string
}) {
  const [openedAt] = useState(() => new Date())
  const previous = usePreviousAccuracy(module, openedAt)
  const c = accuracy === null ? null : compareToPrevious(accuracy, previous)
  if (!c) return null
  return (
    <p data-completion-vs-previous={c.tone} className={`break-keep font-body text-[14px] text-[var(--t2)] ${className}`}>
      지난번 {c.previous}% → 이번 <strong className="font-[700] text-[var(--t1)]">{c.current}%</strong>
      {c.tone === 'up' && <span className="ml-1.5 font-[700] text-[var(--success)]">+{c.delta}</span>}
      {c.tone === 'down' && (
        <span className="ml-1.5 text-[var(--t2)]">
          ({c.delta}){downHint ? ` · ${downHint}` : ''}
        </span>
      )}
      {c.tone === 'same' && <span className="ml-1.5">· 그대로 유지</span>}
    </p>
  )
}
