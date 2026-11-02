// apps/web/src/lib/dictation/__tests__/session-summary.test.ts
// T-0429 — 완주 집계: 저장된 시도와 이 기기 문항을 번호로 한 번씩 합친다 · 저장된 사실이 이긴다 · 힌트 단계를 모르는 타깃은 FSRS 에서 뺀다.
import { describe, expect, it } from 'vitest'

import type { RestoredAttempt } from '../restored-attempts'
import { summarizeDictationSession } from '../session-summary'
import type { DictationItem, ScoringResult } from '../types'

const TEXTS = ['Alpha is here now.', 'Beta came.', 'Alpha and beta.']
const TARGETS = [['alpha'], ['beta'], ['alpha', 'beta']]
const correct = (t: string): ScoringResult => ({
  accuracy: 100, feedback: '', errorPatterns: [], wordResults: t.split(' ').map((w) => ({ expected: w, actual: w, status: 'correct' as const, similarity: 1 })),
})
const item = (i: number, o: Partial<DictationItem> = {}): DictationItem => ({
  index: i, expectedText: TEXTS[i]!, targetWords: TARGETS[i]!, targetForms: {}, attemptCount: 0, hintsUsed: 0, maxHintLevel: 0, replayCount: 1, ...o,
})
const saved = (i: number, o: Partial<RestoredAttempt> = {}): RestoredAttempt => ({
  itemIdx: i, userInput: TEXTS[i]!, accuracy: 100, skipped: false, hintsUsed: 0, replayCount: 1, wordResults: correct(TEXTS[i]!).wordResults,
  errorTags: [], targetWords: TARGETS[i]!, targetHits: TARGETS[i]!, ...o,
})

describe('summarizeDictationSession', () => {
  it('저장 0 + 새 100 → 2 / 50', () => {
    const s = summarizeDictationSession([item(0), item(1, { result: correct(TEXTS[1]!) })], 0, [saved(0, { accuracy: 0, wordResults: [] })])
    expect(s).toMatchObject({ completedItems: 2, avgAccuracy: 50, restoredCount: 1 })
  })

  it('저장된 사실이 같은 번호의 메모리 표현을 이긴다(한 번만 센다)', () => {
    const s = summarizeDictationSession([item(0, { result: { ...correct(TEXTS[0]!), accuracy: 100 } }), item(1)], 0, [saved(0, { accuracy: 40 })])
    expect(s).toMatchObject({ completedItems: 1, avgAccuracy: 40 })
  })

  it('저장 건너뜀 = 0점 · Again · 힌트 합 · 가장 긴 힌트 없는 100% 문장', () => {
    const s = summarizeDictationSession(
      [item(0), item(1), item(2, { result: correct(TEXTS[2]!), hintsUsed: 1, maxHintLevel: 1 })],
      1,
      [saved(0), saved(1, { skipped: true, accuracy: 0, hintsUsed: 2 })],
    )
    expect(s.completedItems).toBe(3)
    expect(s.avgAccuracy).toBeCloseTo(200 / 3)
    expect(s.totalHints).toBe(3)
    expect(s.longestPerfectWords).toBe(4)
    expect(s.targetRatings.get('beta')).toBe(1)
  })

  it('힌트 쓴 저장 시도의 타깃은 뒤에서 높게 맞아도 뺀다', () => {
    const s = summarizeDictationSession([item(0), item(1), item(2, { result: correct(TEXTS[2]!) })], 0, [saved(0, { hintsUsed: 1 }), saved(1)])
    expect([...s.targetRatings.entries()]).toEqual([['beta', 4]])
    expect(s.excludedTargets).toBe(1)
  })

  it('저장 시도 없음 → 기존 집계(세션 힌트 카운터 그대로)', () => {
    const s = summarizeDictationSession([item(0, { result: correct(TEXTS[0]!) }), item(1, { skipped: true })], 5, undefined)
    expect(s).toMatchObject({ completedItems: 2, avgAccuracy: 50, totalHints: 5, longestPerfectWords: 4, restoredCount: 0, excludedTargets: 0 })
    expect(Object.fromEntries(s.targetRatings)).toEqual({ alpha: 4, beta: 1 })
  })
})
