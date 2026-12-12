// apps/web/src/components/explainer-video/ReadableScenes.tsx
// ② 읽히는 칸이란 — 장면 부품. 실제 발행 글 토막(사전 칸이 붙은 낱말)을 그대로 쓴다.
// 새 낱말은 색만이 아니라 밑줄·굵기로도 구분한다(색만으로 정보 전달 금지).

import type { SceneProps } from './scene-types'

const clamp = (n: number) => Math.max(0, Math.min(1, n))

export function ReadableScene({ sceneId, p, input }: SceneProps) {
  const ex = input.excerpt
  if (!ex) return null
  const coverage = input.slots.coverage ?? 0
  const words = ex.tokens.filter((t) => t.state !== 'plain').length
  let wordIdx = -1
  const markUpTo = sceneId === 'text' ? -1 : sceneId === 'mark' ? clamp(p * 1.2) * words : words
  const gauge = sceneId === 'count' ? clamp(p * 1.3) * (ex.knownPct ?? 0) : (ex.knownPct ?? 0)
  const showGauge = sceneId === 'count' || sceneId === 'rule'
  const emphasizeNew = sceneId === 'new'

  if (sceneId === 'place') {
    const rungs = [...input.rungs].sort((a, b) => a.level - b.level)
    return (
      <div className="flex h-full w-full items-end justify-center gap-[4px] p-6" aria-hidden="true">
        {rungs.map((r, i) => {
          const lit = r.level === ex.level
          return (
            <div key={r.level} className="flex flex-1 flex-col items-center gap-1">
              <span
                className={`w-full rounded-[var(--r-sm)] ${lit ? 'bg-[var(--p)]' : 'bg-[var(--bg2)]'}`}
                style={{ height: `${18 + i * 9}px`, opacity: lit ? 1 : 0.4 + 0.6 * (1 - clamp(p)) }}
              />
              <span className={`font-mono text-[10px] ${lit ? 'font-[700] text-[var(--p)]' : 'text-[var(--t3)]'}`}>V{r.level}</span>
            </div>
          )
        })}
      </div>
    )
  }

  return (
    <div className="flex h-full w-full flex-col justify-center gap-4 p-4 sm:p-6" aria-hidden="true">
      <p className="font-display text-[12px] font-[700] text-[var(--ju)]">
        V{ex.level} · <span lang="en">{ex.title}</span>
      </p>
      <p lang="en" className="font-serif text-[14px] leading-[1.6] text-[var(--t1)] sm:text-[16px]" style={{ opacity: sceneId === 'text' ? 0.3 + 0.7 * clamp(p * 1.5) : 1 }}>
        {ex.tokens.map((t, i) => {
          if (t.state === 'plain') return <span key={i}>{t.text}</span>
          wordIdx += 1
          const marked = wordIdx < markUpTo
          if (!marked) return <span key={i}>{t.text}</span>
          if (t.state === 'known') {
            return (
              <span key={i} className={emphasizeNew ? 'text-[var(--t3)]' : 'text-[var(--success-ink)]'}>
                {t.text}
              </span>
            )
          }
          return (
            <span
              key={i}
              className={`font-[700] underline decoration-2 underline-offset-4 text-[var(--error-ink)] ${emphasizeNew ? 'bg-[color-mix(in_srgb,var(--ju)_22%,transparent)]' : ''}`}
            >
              {t.text}
            </span>
          )
        })}
      </p>
      {showGauge && (
        <div className="relative h-[12px] w-full overflow-visible rounded-full bg-[var(--bg2)]">
          <span className="absolute inset-y-0 left-0 rounded-full bg-[var(--p)]" style={{ width: `${gauge}%` }} />
          {sceneId === 'rule' && (
            <span
              className="absolute -top-2 h-[28px] w-[2px] bg-[var(--t1)]"
              style={{ left: `${coverage}%`, opacity: clamp(p * 2) }}
            />
          )}
        </div>
      )}
    </div>
  )
}
