// apps/web/src/lib/library/readable-level.ts
// 「읽히는 칸」 정의의 단일 출처 — 그 칸에 서면 낱말의 95%(편한 칸 98%)를 안다.
// lexical_coverage = { "1": 누적%, …, "10": 누적% } (DB readable_from_cov 와 같은 정의)

export const READABLE_THRESHOLD = 95
export const COMFORTABLE_THRESHOLD = 98

export type LexicalCoverage = Record<string, number> | null | undefined

export function firstLevelReaching(cov: LexicalCoverage, threshold: number): number | null {
  if (!cov) return null
  for (let g = 1; g <= 10; g++) {
    const v = cov[String(g)]
    if (typeof v === 'number' && v >= threshold) return g
  }
  return null
}

export function readableFromV(cov: LexicalCoverage): number | null {
  return firstLevelReaching(cov, READABLE_THRESHOLD)
}

export function comfortableFromV(cov: LexicalCoverage): number | null {
  return firstLevelReaching(cov, COMFORTABLE_THRESHOLD)
}

/** 학습자 칸에서의 누적 커버리지(%). V0 은 0, V11 이상은 V10 값. */
export function coverageAt(cov: LexicalCoverage, learnerV: number): number | null {
  if (!cov) return null
  if (learnerV <= 0) return 0
  const v = cov[String(Math.min(learnerV, 10))]
  return typeof v === 'number' ? v : null
}

export type ReadableFit = 'comfortable' | 'readable' | 'stretch' | 'hard' | 'unknown'

/** stretch = 95% 미만이지만 90% 이상(한 칸 위 도전) */
export const STRETCH_THRESHOLD = 90

export function judgeReadable(
  cov: LexicalCoverage,
  learnerV: number | null,
): { fit: ReadableFit; coverage: number | null; readableFromV: number | null; comfortableFromV: number | null } {
  const r = readableFromV(cov)
  const c = comfortableFromV(cov)
  const coverage = learnerV == null ? null : coverageAt(cov, learnerV)
  let fit: ReadableFit = 'unknown'
  if (coverage != null) {
    if (coverage >= COMFORTABLE_THRESHOLD) fit = 'comfortable'
    else if (coverage >= READABLE_THRESHOLD) fit = 'readable'
    else if (coverage >= STRETCH_THRESHOLD) fit = 'stretch'
    else fit = 'hard'
  }
  return { fit, coverage, readableFromV: r, comfortableFromV: c }
}

/** 저장된 readable_from_v 만 있을 때(커버리지 jsonb 를 안 읽는 목록) 칸 차이로 판정 */
export function judgeByReadableLevel(readableV: number | null, learnerV: number | null): ReadableFit {
  if (readableV == null || learnerV == null) return 'unknown'
  if (learnerV >= readableV + 1) return 'comfortable'
  if (learnerV >= readableV) return 'readable'
  if (learnerV === readableV - 1) return 'stretch'
  return 'hard'
}

export function readableLabel(v: number | null | undefined): string {
  return v == null ? '읽히는 칸 미측정' : `V${v}부터 읽혀요`
}
