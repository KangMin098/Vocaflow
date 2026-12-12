// packages/library-pipeline/src/story/coverage-gate.ts
// 판본 합격 기준 — 「대상 칸 학습자가 낱말의 95% 이상을 안다」.
// 정의 정본: apps/web/src/lib/library/readable-level.ts (READABLE_THRESHOLD 95, DB readable_from_cov 와 같은 정의).
// 커버리지 계산(사전 v_level·굴절 기반)은 주입한다 — 패키지 안에서 DB 를 부르지 않는다.
// 웹/스크립트는 DB article_coverage_from_words(p_words, p_freqs) 를 provider 로 넘긴다.
// 독서의 재미 기준은 기존 검수(requiredChecks)가 그대로 맡는다. 이 검사는 그와 별개인 어휘 관문이다.
import { measurementTokens } from './measure-lexicon'
import type { EditionArtifact } from './schema'

export const STORY_READABLE_THRESHOLD = 95

/** { "1": 누적%, …, "10": 누적% } — V 칸 학습자가 아는 토큰 비율(%) */
export type CumulativeCoverage = Record<string, number>

export interface SurfaceFrequency { word: string; frequency: number }

/** words·freqs → 누적 커버리지. DB 구현은 article_coverage_from_words. */
export type CoverageProvider = (words: readonly SurfaceFrequency[]) => Promise<CumulativeCoverage | null> | CumulativeCoverage | null

export interface TargetCoverageResult {
  check: 'target_rung_coverage'
  target_v: number
  threshold: number
  /** 대상 칸에서의 누적 커버리지(%) — 계산 불가면 null */
  coverage_at_target: number | null
  /** 95% 에 처음 닿는 칸(1~10), 10칸에서도 못 닿으면 11, 계산 불가면 null */
  readable_from_v: number | null
  passed: boolean
  reason: 'ok' | 'below_threshold' | 'no_coverage' | 'empty_text'
}

/** 판본 본문의 표면형 빈도. 문장 첫머리가 아닌 대문자 낱말(고유명사 후보)은 뺀다. */
export function editionSurfaceFrequencies(edition: Pick<EditionArtifact, 'units'>): SurfaceFrequency[] {
  const counts = new Map<string, number>()
  for (const token of measurementTokens(edition.units.map((unit) => unit.text)).tokens) {
    if (token.capitalized && !token.sentenceFirst && token.surface !== 'i') continue
    counts.set(token.surface, (counts.get(token.surface) ?? 0) + 1)
  }
  return [...counts].map(([word, frequency]) => ({ word, frequency })).sort((a, b) => a.word.localeCompare(b.word))
}

export function readableFromCoverage(cov: CumulativeCoverage | null, threshold = STORY_READABLE_THRESHOLD): number | null {
  if (!cov) return null
  let any = false
  for (let g = 1; g <= 10; g++) {
    const v = cov[String(g)]
    if (typeof v !== 'number') continue
    any = true
    if (v >= threshold) return g
  }
  return any ? 11 : null
}

/** 순수 판정 — 이미 계산된 누적 커버리지로 대상 칸 합격 여부. V0 은 0%, V11 이상은 V10 값. */
export function judgeTargetCoverage(cov: CumulativeCoverage | null, targetV: number, threshold = STORY_READABLE_THRESHOLD): TargetCoverageResult {
  if (!Number.isInteger(targetV) || targetV < 0 || targetV > 11) throw new Error('Invalid target V-Level')
  const base = { check: 'target_rung_coverage' as const, target_v: targetV, threshold }
  if (!cov) return { ...base, coverage_at_target: null, readable_from_v: null, passed: false, reason: 'no_coverage' }
  const at = targetV <= 0 ? 0 : cov[String(Math.min(targetV, 10))]
  const coverageAt = typeof at === 'number' ? at : null
  const passed = coverageAt !== null && coverageAt >= threshold
  return {
    ...base,
    coverage_at_target: coverageAt,
    readable_from_v: readableFromCoverage(cov, threshold),
    passed,
    reason: coverageAt === null ? 'no_coverage' : passed ? 'ok' : 'below_threshold',
  }
}

/** 판본 → 표면형 빈도 → provider 커버리지 → 대상 칸 판정. */
export async function checkEditionTargetCoverage(
  edition: Pick<EditionArtifact, 'units'>,
  targetV: number,
  provider: CoverageProvider,
  threshold = STORY_READABLE_THRESHOLD,
): Promise<TargetCoverageResult> {
  const words = editionSurfaceFrequencies(edition)
  if (words.length === 0) {
    return { check: 'target_rung_coverage', target_v: targetV, threshold, coverage_at_target: null, readable_from_v: null, passed: false, reason: 'empty_text' }
  }
  return judgeTargetCoverage(await provider(words), targetV, threshold)
}
