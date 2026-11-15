// scripts/csat/skeleton/followup-select.mjs
//
// 종이 시험 응답지에서 「오답 확인」 할 문항 5~8개를 고르는 규칙(v5-proposal-4 §4 · 순수 함수 · 화면/엔진 미연결).
// 오답 전부를 묻지 않는다 — 정보가 큰 문항만. 점수가 같으면 문항 번호 순(결정적).
//   +3  목표 등급으로 가려면 새로 맞혀야 하는 칸의 오답(needCells)
//   +2  지금 등급의 안정 칸인데 틀린 오답(stableCells — 맞혔어야 할 문항이라 원인이 드러나기 쉽다)
//   +1  최다 오답이 아닌 선지를 골랐다(다들 틀리는 방식이 아니다)
//   +1  미니 문항을 3종 이상 만들 수 있다(원인 후보를 가를 수 있다)
//   −2  오답률 0.55 이상(D4)인데 목표 칸이 아니다(누구나 틀려 정보가 적다)
//   제외 미니 문항을 하나도 만들 수 없는 문항 · 「찍음」 이라고 답한 문항(확신도를 먼저 받은 경우)
//   다양성: 같은 과제에서 최대 2문항. 5개까지는 채우고, 6~8번째는 점수 2 이상일 때만.
export const FOLLOWUP = { min: 5, max: 8, perTask: 2, extraMinScore: 2 }

export function scoreWrongItem(w, { needCells = [], stableCells = [] } = {}) {
  let s = 0
  const reasons = []
  if (needCells.includes(w.cell)) { s += 3; reasons.push('need') }
  if (stableCells.includes(w.cell)) { s += 2; reasons.push('stable') }
  if (w.chosenIsTopWrong === false) { s += 1; reasons.push('rare-choice') }
  if ((w.minis ?? []).length >= 3) { s += 1; reasons.push('separable') }
  if (w.wrongRate >= 0.55 && !needCells.includes(w.cell)) { s -= 2; reasons.push('too-hard') }
  return { score: s, reasons }
}

/** @param wrong [{ item_id, no, task, cell, wrongRate, chosenIsTopWrong, minis: ['vocab','sentence','locus','contrast'], confidence? }] */
export function selectFollowups(wrong, ctx = {}, rule = FOLLOWUP) {
  const pool = wrong.filter((w) => (w.minis ?? []).length > 0 && w.confidence !== 'guess').map((w) => ({ ...w, ...scoreWrongItem(w, ctx) })).sort((a, b) => b.score - a.score || a.no - b.no)
  const picked = [], perTask = new Map()
  for (const w of pool) {
    if (picked.length >= rule.max) break
    if ((perTask.get(w.task) ?? 0) >= rule.perTask) continue
    if (picked.length >= rule.min && w.score < rule.extraMinScore) continue
    picked.push(w); perTask.set(w.task, (perTask.get(w.task) ?? 0) + 1)
  }
  // 다양성 제한 때문에 5개를 못 채웠으면 제한을 풀고 채운다
  if (picked.length < rule.min) for (const w of pool) { if (picked.length >= rule.min) break; if (!picked.includes(w)) picked.push(w) }
  return picked.sort((a, b) => a.no - b.no)
}
