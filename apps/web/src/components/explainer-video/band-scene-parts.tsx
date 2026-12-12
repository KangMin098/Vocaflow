// apps/web/src/components/explainer-video/band-scene-parts.tsx
// ③~⑦ 구간 편 장면 부품이 함께 쓰는 조각 — 진행도 계산 · 이동량(동작 줄이기면 0) · 구간 칸 띠.
// 시계·DB·음성 없음. 모든 값은 p(0~1)와 입력에서만 계산한다.

import type { CSSProperties } from 'react'

import { bandBySlug, type BandSlug } from '@/lib/curriculum/bands'
import type { ExplainerInput } from '@/lib/explainer-video/types'

export const clamp = (n: number) => Math.max(0, Math.min(1, n))

/** 장면 안 구간 [a, b] 의 진행도 0~1 */
export const seg = (p: number, a: number, b: number) => clamp((p - a) / (b - a))

/** 나타나기 — 동작 줄이기에서는 이동 없이 페이드만 남긴다 */
export function appear(t: number, reduced: boolean, dy = 10): CSSProperties {
  return { opacity: clamp(t), transform: reduced ? undefined : `translateY(${(1 - clamp(t)) * dy}px)` }
}

/** 구간이 흔히 서는 칸 — 슬롯이 있으면 슬롯, 없으면 구간 정의 */
export function typicalRange(slug: BandSlug, input: ExplainerInput): { min: number; max: number } | null {
  const from = input.slots[`${slug}From`]
  const to = input.slots[`${slug}To`]
  if (typeof from === 'number' && typeof to === 'number') return { min: from, max: to }
  return bandBySlug(slug)?.typical ?? null
}

/**
 * 마지막 장면 공통 — 사다리 칸을 가로로 세우고 그 구간이 흔히 서는 칸에 차례로 불을 켠다.
 * 켜진 칸은 색 + 굵은 테두리 + 위로 솟음(동작 줄이기면 솟음 없이 높이만)으로 구분한다.
 */
export function BandRungs({ slug, p, input, reduced }: { slug: BandSlug; p: number; input: ExplainerInput; reduced: boolean }) {
  const range = typicalRange(slug, input)
  const def = bandBySlug(slug)
  const levels = [...input.rungs].map((r) => r.level).sort((a, b) => a - b)
  const span = range ? range.max - range.min + 1 : 1
  return (
    <div className="flex h-full w-full flex-col justify-end gap-3 p-4 sm:p-6" aria-hidden="true">
      <div className="flex items-end gap-[4px]">
        {levels.map((l, i) => {
          const on = range !== null && l >= range.min && l <= range.max
          const lit = on ? seg(p, 0.15 + ((l - range!.min) / span) * 0.5, 0.25 + ((l - range!.min + 1) / span) * 0.5) : 0
          const inBand = def ? l >= def.min && l <= def.max : false
          return (
            <div key={l} className="flex flex-1 flex-col items-center gap-1">
              <span
                className={`w-full rounded-[var(--r-sm)] border ${
                  lit > 0
                    ? 'border-2 border-[var(--p)] bg-[var(--p)]'
                    : inBand
                      ? 'border-[var(--ju)] bg-[color-mix(in_srgb,var(--ju)_14%,transparent)]'
                      : 'border-[var(--bd)] bg-[var(--bg2)]'
                }`}
                style={{
                  height: `${22 + i * 8}px`,
                  opacity: lit > 0 ? 0.35 + 0.65 * lit : 1,
                  transform: reduced || lit === 0 ? undefined : `translateY(${-6 * lit}px)`,
                }}
              />
              <span className={`font-mono text-[10px] ${lit > 0 ? 'font-[700] text-[var(--p)]' : 'text-[var(--t3)]'}`}>V{l}</span>
            </div>
          )
        })}
      </div>
      {def && (
        <p className="break-keep text-center font-display text-[13px] font-[700] text-[var(--ju)]" style={{ opacity: seg(p, 0.6, 0.9) }}>
          {def.label}
        </p>
      )}
    </div>
  )
}
