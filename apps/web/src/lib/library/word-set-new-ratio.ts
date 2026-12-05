// apps/web/src/lib/library/word-set-new-ratio.ts
// 단어장 「새 단어 비율」 — 학습자 칸보다 높은 칸의 낱말이 몇 %인가(구간 설계 §0-2-3).
// 입력은 shared_word_sets.set_v_hist({"0":n,…,"11":n}) — DB 가 낱말 v_level 로 센 값이다.
// 칸을 모르는 학습자·칸별 수가 없는 세트는 null(추정하지 않는다).

export type WordSetVHist = Record<string, number> | null | undefined

/** 학습자 칸 v 보다 높은 낱말의 비율(0~100 정수). 셀 수 없으면 null. */
export function newWordRatio(hist: WordSetVHist, learnerV: number | null | undefined): number | null {
  if (hist == null || learnerV == null || !Number.isFinite(learnerV)) return null
  let total = 0
  let above = 0
  for (const [k, raw] of Object.entries(hist)) {
    const lv = Number(k)
    const n = Number(raw)
    if (!Number.isInteger(lv) || !Number.isFinite(n) || n <= 0) continue
    total += n
    if (lv > learnerV) above += n
  }
  if (total === 0) return null
  return Math.round((above / total) * 100)
}
