// apps/web/src/components/explainer-video/LadderScenes.tsx
// ① 열두 칸의 사다리 — 장면 부품. 진행도 p(0~1)와 실측 입력만 받아 그린다(시계·DB 없음).
// 동작 줄이기에서는 재생기가 p=1(끝 상태)을 넘긴다 — 이동 없이 장면만 바뀐다.

import type { CSSProperties } from 'react'

import { BANDS } from '@/lib/curriculum/bands'

import type { SceneProps } from './scene-types'

const clamp = (n: number) => Math.max(0, Math.min(1, n))

export function LadderScene({ sceneId, p, input }: SceneProps) {
  const rungs = [...input.rungs].sort((a, b) => a.level - b.level)
  const max = Math.max(1, ...rungs.map((r) => r.published ?? 0))
  const peak = input.slots.peakLevel
  const bandIndex = Math.min(BANDS.length - 1, Math.floor(p * BANDS.length))
  const band = sceneId === 'bands' ? BANDS[bandIndex] : null
  const ruleLevel = typeof peak === 'number' ? peak : 4
  const meLevel = 3
  const meAt = sceneId === 'you' ? Math.round(clamp(p * 1.4) * meLevel) : null

  return (
    <div className="flex h-full w-full flex-col-reverse gap-[3px] p-4 sm:p-6" aria-hidden="true">
      {rungs.map((r, i) => {
        const shown = sceneId === 'rise' ? clamp(p * rungs.length * 1.2 - i) : 1
        const inBand = band ? r.level >= band.min && r.level <= band.max : false
        const lit =
          (sceneId === 'rule' && r.level === ruleLevel) ||
          (sceneId === 'peak' && r.level === peak) ||
          (meAt !== null && r.level === meAt)
        const bar =
          sceneId === 'supply' || sceneId === 'peak'
            ? ((r.published ?? 0) / max) * (sceneId === 'supply' ? clamp(p * 1.3) : 1)
            : sceneId === 'rule' && r.level === ruleLevel
              ? clamp(p * 1.4) * 0.95
              : 0
        const style: CSSProperties = {
          opacity: shown,
          transform: `translateY(${(1 - shown) * 8}px)`,
          transition: 'background-color var(--dur-normal) var(--ease)',
        }
        return (
          <div
            key={r.level}
            style={style}
            className={`relative flex min-h-0 flex-1 items-center gap-2 rounded-[var(--r-sm)] border px-2 ${
              lit
                ? 'border-[var(--p)] bg-[color-mix(in_srgb,var(--p)_14%,transparent)]'
                : inBand
                  ? 'border-[var(--ju)] bg-[color-mix(in_srgb,var(--ju)_10%,transparent)]'
                  : 'border-[var(--bd)] bg-[var(--bg)]'
            }`}
          >
            <span className="w-8 shrink-0 font-mono text-[11px] font-[700] text-[var(--t1)]">V{r.level}</span>
            <span className="relative h-[6px] flex-1 overflow-hidden rounded-full bg-[var(--bg2)]">
              <span
                className="absolute inset-y-0 left-0 rounded-full bg-[var(--p)]"
                style={{ width: `${bar * 100}%` }}
              />
            </span>
            {(sceneId === 'supply' || sceneId === 'peak') && r.published !== null && (
              <span className="w-12 shrink-0 text-right font-mono text-[11px] tabular-nums text-[var(--t2)]">
                {Math.round(r.published * (sceneId === 'supply' ? clamp(p * 1.3) : 1)).toLocaleString('ko-KR')}
              </span>
            )}
            {meAt !== null && r.level === meAt && (
              <span className="shrink-0 rounded-full bg-[var(--p)] px-2 font-display text-[11px] font-[700] text-[var(--on-p)]">내 칸</span>
            )}
            {inBand && band && r.level === band.max && (
              <span className="shrink-0 font-display text-[11px] font-[700] text-[var(--ju)]">{band.label}</span>
            )}
          </div>
        )
      })}
    </div>
  )
}
