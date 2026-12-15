// apps/web/src/components/learner/VsPreviousLine.tsx
// 완료 화면 「지난번 대비」 — 같은 모듈 직전 세션 정확도(실측)와 이번 정확도를 두 막대로 나란히 보인다.
// 첫 세션 · 비로그인 · 읽기 실패에는 아무것도 그리지 않는다. 막대는 장식이라 수치를 글로도 말한다.
'use client'

import { useEffect, useState } from 'react'

import { compareToPrevious, usePreviousAccuracy } from '@/lib/scores/previous-score'
import type { ScoreModule } from '@/lib/scores/record-score'

export function VsPreviousLine({
  module,
  accuracy,
  downHint,
  since,
  className = '',
}: {
  module: ScoreModule
  /** 이번 정확도 0~100 — null 이면 비교하지 않는다(판정 0건 등) */
  accuracy: number | null
  /** 내려갔을 때 덧붙일 한 마디(없으면 수치만) */
  downHint?: string
  /** 이 시각 이전 기록만 비교(이미 이번 결과가 적재된 뒤 열리는 화면 — 세션 시작 시각). 없으면 화면이 열린 시각 */
  since?: string | number | Date | null
  className?: string
}) {
  const [openedAt] = useState(() => new Date())
  const sinceDate = since != null ? new Date(since) : null
  const cutoff = sinceDate && !Number.isNaN(sinceDate.getTime()) ? sinceDate : openedAt
  const previous = usePreviousAccuracy(module, cutoff)
  const c = accuracy === null ? null : compareToPrevious(accuracy, previous)
  if (!c) return null
  const nowColor = c.tone === 'up' ? 'var(--success)' : 'var(--p)'
  return (
    <figure
      data-completion-vs-previous={c.tone}
      className={`mx-auto w-full max-w-[360px] lg:max-w-none rounded-[var(--r-lg)] border border-[var(--bd)] bg-[var(--bg)] px-4 py-3 text-left ${className}`}
    >
      <figcaption className="mb-2 flex items-baseline justify-between gap-2 font-body text-[12px] font-[600] text-[var(--t2)]">
        <span>지난번 대비 정확도</span>
        {c.tone === 'up' && <span className="font-display text-[14px] font-[800] text-[var(--success)]">+{c.delta}</span>}
        {c.tone === 'down' && <span className="font-display text-[14px] font-[700] text-[var(--t2)]">{c.delta}</span>}
        {c.tone === 'same' && <span className="text-[var(--t2)]">그대로 유지</span>}
      </figcaption>
      <div aria-hidden className="flex flex-col gap-1.5">
        <Bar label="지난번" value={c.previous} color="color-mix(in srgb, var(--t2) 30%, var(--bg3))" />
        <Bar label="이번" value={c.current} color={nowColor} strong />
      </div>
      <p className="sr-only">
        지난번 {c.previous}퍼센트, 이번 {c.current}퍼센트
      </p>
      {c.tone === 'down' && downHint && (
        <p className="mt-2 break-keep font-body text-[12px] leading-relaxed text-[var(--t2)]">{downHint}</p>
      )}
    </figure>
  )
}

function Bar({ label, value, color, strong = false }: { label: string; value: number; color: string; strong?: boolean }) {
  // 처음엔 0 에서 시작해 다음 프레임에 실제 값으로 — 이번 막대가 차오르는 순간을 보인다(줄인 모션에서는 즉시)
  const [filled, setFilled] = useState(false)
  useEffect(() => {
    const id = requestAnimationFrame(() => setFilled(true))
    return () => cancelAnimationFrame(id)
  }, [])
  const w = filled ? Math.max(0, Math.min(100, value)) : 0
  return (
    <div className="flex items-center gap-2">
      <span className={`w-10 flex-shrink-0 font-body text-[12px] ${strong ? 'font-[700] text-[var(--t1)]' : 'text-[var(--t2)]'}`}>{label}</span>
      <div data-bar={label} className="h-2.5 flex-1 overflow-hidden rounded-full bg-[var(--bg3)]">
        <div
          className="h-full rounded-full motion-safe:transition-[width] motion-safe:duration-[900ms] motion-safe:ease-[var(--ease)]"
          style={{ width: `${w}%`, background: color }}
        />
      </div>
      <span className={`w-10 flex-shrink-0 text-right font-display text-[13px] tabular-nums ${strong ? 'font-[700] text-[var(--t1)]' : 'text-[var(--t2)]'}`}>{value}%</span>
    </div>
  )
}
