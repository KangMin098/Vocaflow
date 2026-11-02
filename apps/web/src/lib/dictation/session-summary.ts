// apps/web/src/lib/dictation/session-summary.ts
//
// 완주 집계 — 이 기기에서 푼 문항과 **이미 저장된 시도**(restored-attempts.ts)를 문항 번호로 한 번씩 합친다(T-0429).
//
//   - 같은 번호에 둘 다 있으면 저장된 사실이 이긴다(첫 적재 = 정본 · ignoreDuplicates 와 같은 의미). 다시 적재하지 않는다.
//   - 완료 문항 수 · 평균 정확도(건너뜀 = 0) · 힌트 합 · 힌트 없이 100% 로 쓴 가장 긴 문장은 합친 전체로 센다.
//   - FSRS: 힌트를 쓴 저장 시도는 최대 힌트 단계를 모른다 — 0 으로 가정하지 않는다. 그 타깃 낱말은 같은 세션의 다른
//     문항에서 높게 맞혔어도 **통째로 뺀다**(최저 등급을 알 수 없다). 저장된 건너뜀은 기존 의미(Again) 그대로.
//   - 저장된 시도가 없으면(새 세션 · 이 기기 캐시) 기존 집계와 똑같다.

import { countWords } from './source'
import { evaluateTargets, reduceTargetRatings, type TargetOutcome } from './targets'
import { unknownHintTargets, type RestoredAttempt } from './restored-attempts'
import type { DictationItem } from './types'

export interface SessionSummary {
  completedItems: number
  avgAccuracy: number
  totalHints: number
  longestPerfectWords: number
  targetRatings: Map<string, 1 | 2 | 3 | 4>
  /** 합친 저장 시도 수 */
  restoredCount: number
  /** 힌트 단계를 몰라 FSRS 에서 뺀 타깃 낱말 수 */
  excludedTargets: number
}

const skippedOutcomes = (words: string[]): TargetOutcome[] =>
  // 건너뛴 문항은 **채점된 것이 맞다** — 학습자가 못 쓴 것이므로 Again 이 정당하다.
  words.map((w) => ({ word: w, hit: false, partial: false, rating: 1 as const, graded: true }))

export function summarizeDictationSession(
  items: DictationItem[],
  /** 세션의 힌트 카운터 — 저장된 시도가 없을 때만 그대로 쓴다(기존 의미) */
  sessionHints: number,
  restored: RestoredAttempt[] | undefined,
): SessionSummary {
  const saved = new Map((restored ?? []).map((a) => [a.itemIdx, a]))
  let count = 0
  let accSum = 0
  let hintSum = 0
  let span = 0
  const outcomes: TargetOutcome[] = []

  items.forEach((it, idx) => {
    const a = saved.get(it.index) ?? saved.get(idx)
    if (a) {
      count += 1
      accSum += a.skipped ? 0 : a.accuracy
      hintSum += a.hintsUsed
      if (!a.skipped && a.hintsUsed === 0 && a.accuracy >= 100) span = Math.max(span, countWords(it.expectedText))
      if (a.skipped) outcomes.push(...skippedOutcomes(it.targetWords))
      else if (a.hintsUsed === 0)
        outcomes.push(
          ...evaluateTargets({
            expected: it.expectedText,
            targetWords: it.targetWords,
            targetForms: it.targetForms,
            wordResults: a.wordResults,
            hintsUsed: 0,
            maxHintLevel: 0,
            replayCount: a.replayCount,
            skipped: false,
          }),
        )
      return
    }
    if (it.result == null && !it.skipped) return
    count += 1
    accSum += it.result?.accuracy ?? 0
    hintSum += it.hintsUsed
    if (it.result && it.hintsUsed === 0 && !it.skipped && it.result.accuracy >= 100) {
      span = Math.max(span, countWords(it.expectedText))
    }
    if (it.result) {
      outcomes.push(
        ...evaluateTargets({
          expected: it.expectedText,
          targetWords: it.targetWords,
          targetForms: it.targetForms,
          wordResults: it.result.wordResults,
          hintsUsed: it.hintsUsed,
          maxHintLevel: it.maxHintLevel,
          replayCount: it.replayCount,
          skipped: !!it.skipped,
        }),
      )
    } else outcomes.push(...skippedOutcomes(it.targetWords))
  })

  const ratings = reduceTargetRatings(outcomes)
  const unknown = unknownHintTargets(restored)
  for (const w of unknown) ratings.delete(w)
  const excluded = unknown.size

  return {
    completedItems: count,
    avgAccuracy: count > 0 ? accSum / count : 0,
    totalHints: saved.size > 0 ? hintSum : sessionHints,
    longestPerfectWords: span,
    targetRatings: ratings,
    restoredCount: saved.size,
    excludedTargets: excluded,
  }
}
