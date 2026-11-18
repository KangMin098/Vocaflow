// scripts/csat/lib-held-sources.mjs
//
// **사용자 결정 전에는 검수 · 발행 드레인이 집지 않는 분석 출처**(S39 · 작업 F R-6).
// 작업 F 가 넣은 새 판(`a2-fix-20261117` · 304행 · 2차 `a2-fix2-20261117` · 38행)과 A-4 초안(`a4-fill-20261117` · 12판)은 in_review 로 들어 있다.
// (2차 출처는 S39 지시서에 없던 것 — 같은 위험이라 함께 뺀다 · STATUS_A S39 ③ 에 정할 것으로 적음)
// 드레인이 「검수 대기 판」 으로 이 행을 집어 발행하면 그 문항에 묶인 오답 따라가 보기(csat_cause_probe)가
// analysis_version 불일치로 닫힌다 — 학습자 기능이 사라진다. 그래서 export · publish 는 기본으로 빼고,
// `--include-source <출처,…>` 로 명시했을 때만 넣는다. 기존 행은 바꾸지 않는다(거르기만).

export const HELD_SOURCES = Object.freeze(['a2-fix-20261117', 'a2-fix2-20261117', 'a4-fill-20261117'])

/** `--include-source a,b` 의 값 → 집합. 없으면 빈 집합 */
export function parseIncludeSources(value) {
  return new Set(String(value ?? '').split(',').map((s) => s.trim()).filter(Boolean))
}

/**
 * 분석 행을 가른다 — held = 기본으로 빼는 출처이면서 include 에 없는 것.
 * @param {{ source?: string | null }[]} rows
 * @param {Set<string>} include
 */
export function splitHeldSources(rows, include = new Set()) {
  const kept = []
  const held = []
  for (const r of rows) {
    if (r?.source && HELD_SOURCES.includes(r.source) && !include.has(r.source)) held.push(r)
    else kept.push(r)
  }
  return { kept, held }
}

/** 뺀 행의 한 줄 요약(출처별 수) — 조용히 빼지 않는다 */
export function heldSummary(held) {
  const by = {}
  for (const r of held) by[r.source] = (by[r.source] ?? 0) + 1
  const parts = Object.entries(by).map(([s, n]) => `${s} ${n}`)
  return parts.length ? `사용자 결정 전 출처 ${held.length}행을 뺐다(${parts.join(' · ')}) — 넣으려면 --include-source <출처>` : ''
}
