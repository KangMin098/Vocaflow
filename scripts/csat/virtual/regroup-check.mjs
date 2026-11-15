// scripts/csat/virtual/regroup-check.mjs
// 1층 분리 후보(제안본 3 §0 가~라)를 응답 통계로 재확인한다. 파일만 읽는다. ②③ 은 합성 모형 위의 비교다.
//   node scripts/csat/virtual/regroup-check.mjs --materials <_v/materials> --v2 <_v/v2> --listening <_v/listening> --out <_v/v2/regroup-check.json>
//   ① 난도 분포: 옮길 유형 · 지금 묶음(나머지) · 옮길 묶음의 오답률 평균 · 표준편차 · 난도대 분포, 회차 간 같이 움직임(회차별 평균 오답률의 상관 — 회차 전체 난도를 뺀 값으로)
//   ② G1: 묶음을 바꾸고 유형별 변별도를 보정 회차로 다시 맞춘 뒤 보류 5회 등급 비율 평균 절대차(%p)
//   ③ H5: 그 묶음으로 필요 수준표(안정 칸)를 다시 만들고 보류 5회 × 1~5등급에서 안정 칸이 전부 충족되는 조합 수
import fs from 'node:fs'
import path from 'node:path'
import { pearson } from './lib.mjs'
import { loadExams, loadListeningTasks } from './materials.mjs'
import { generateGrade, gradeRatios, groupOf, ratioError, withB } from './model.mjs'

const arg = (k, d) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : d)
const exams = loadExams(arg('--materials')), LT = loadListeningTasks(arg('--listening'))
const saved = JSON.parse(fs.readFileSync(path.join(arg('--v2'), 'params.json'), 'utf8'))
const base = { a: saved.a, c: saved.c, mu: saved.mu, sigma: saved.sigma, tilt: saved.tilt ?? 0 }
const calib = exams.filter((e) => !e.holdout), hold = exams.filter((e) => e.holdout)

/** 후보 = 유형 → 새 과제 */
export const CANDIDATES = {
  base: { label: '지금 묶음', map: {} },
  ga: { label: '가: 함축(21번)을 빈칸 묶음에서 떼어 제목이 든 묶음으로', map: { 'R-IMPLY': 'R3' }, moved: ['R-IMPLY'], from: 'R4', to: 'R3', toTypes: ['R-TITLE', 'X-TITLE'] },
  na: { label: '나: 주장(20번)을 주제 묶음에서 떼어 목적 · 심경 묶음으로', map: { 'R-CLAIM': 'R5' }, moved: ['R-CLAIM'], from: 'R3', to: 'R5', toTypes: ['R-PURPOSE'] },
  da: { label: '다: 목적(18번)과 심경(19번)을 가르기', map: { 'R-PURPOSE': 'R5a', 'R-MOOD': 'R5b' }, moved: ['R-MOOD'], from: 'R5', to: null, toTypes: [] },
  ra: { label: '라: 요약(40번)을 주제 묶음에서 떼어 순서 · 삽입 묶음으로', map: { 'R-SUMMARY': 'R2' }, moved: ['R-SUMMARY'], from: 'R3', to: 'R2', toTypes: ['R-ORDER', 'R-INSERT', 'X-ORDER'] },
  all: { label: '가 + 나 + 라 함께', map: { 'R-IMPLY': 'R3', 'R-CLAIM': 'R5', 'R-SUMMARY': 'R2' } },
}
const regroup = (list, map) => list.map((ex) => ({ ...ex, items: ex.items.map((it) => (map[it.type_id] ? { ...it, task: map[it.type_id] } : it)) }))

// ── ① 난도 분포 ──
const band = (w) => (w < 0.15 ? 1 : w < 0.35 ? 2 : w < 0.55 ? 3 : 4)
const stat = (xs) => { const n = xs.length, m = xs.reduce((a, b) => a + b, 0) / n, sd = Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / Math.max(1, n - 1)); const b = [0, 0, 0, 0]; for (const x of xs) b[band(x) - 1]++; return { n, mean: +m.toFixed(3), sd: +sd.toFixed(3), bands: b } }
const wrongOf = (pred) => exams.flatMap((ex) => ex.items.filter(pred).map((it) => 1 - it.prs))
/** 회차별 평균 오답률(그 회차 독해 전체 평균을 뺀 값) 두 줄의 상관 */
function coMove(predA, predB) {
  const a = [], b = []
  for (const ex of exams) {
    const rd = ex.items.filter((it) => it.section === 'reading'), all = rd.reduce((s, it) => s + 1 - it.prs, 0) / rd.length
    const xa = rd.filter(predA), xb = rd.filter(predB)
    if (!xa.length || !xb.length) continue
    a.push(xa.reduce((s, it) => s + 1 - it.prs, 0) / xa.length - all); b.push(xb.reduce((s, it) => s + 1 - it.prs, 0) / xb.length - all)
  }
  return { exams: a.length, r: a.length >= 5 ? +pearson(a, b).toFixed(2) : null }
}
function distribution(c) {
  if (!c.moved) return null
  const isMoved = (it) => c.moved.includes(it.type_id)
  const fromRest = (it) => it.task === c.from && !isMoved(it)
  const toAll = (it) => c.to && it.task === c.to
  const toNear = (it) => c.toTypes.includes(it.type_id)
  const o = { moved: stat(wrongOf(isMoved)), fromRest: stat(wrongOf(fromRest)), coMoveFrom: coMove(isMoved, fromRest) }
  if (c.to) Object.assign(o, { toGroup: stat(wrongOf(toAll)), toNearest: stat(wrongOf(toNear)), coMoveTo: coMove(isMoved, toAll), coMoveNearest: coMove(isMoved, toNear) })
  o.gapFrom = +Math.abs(o.moved.mean - o.fromRest.mean).toFixed(3)
  if (c.to) { o.gapTo = +Math.abs(o.moved.mean - o.toGroup.mean).toFixed(3); o.gapNearest = +Math.abs(o.moved.mean - o.toNearest.mean).toFixed(3) }
  return o
}

// ── ② G1: 유형별 변별도를 다시 맞춘다(fit-groups.mjs 와 같은 절차) ──
const err = (list, p) => list.reduce((s, ex) => s + ratioError(gradeRatios(withB(ex.items, p), p.a, p.c), ex.ratios), 0) / list.length
const GRID = [1.2, 1.6, 2.0, 2.4, 2.8, 3.4, 4.0, 5.0]
function refit(cal) {
  const groups = [...new Set(cal.flatMap((e) => e.items.map(groupOf)))].sort()
  let p = { ...base, aByGroup: Object.fromEntries(groups.map((g) => [g, base.a])) }
  let cur = err(cal, p)
  for (let round = 1; round <= 3; round++) for (const g of groups) {
    let best = p.aByGroup[g], bestErr = cur
    for (const a of GRID) { const q = { ...p, aByGroup: { ...p.aByGroup, [g]: a } }; const e = err(cal, q); if (e < bestErr - 1e-9) { best = a; bestErr = e } }
    p = { ...p, aByGroup: { ...p.aByGroup, [g]: best } }; cur = bestErr
  }
  return { params: p, calib: cur }
}

// ── ③ H5: 필요 수준표(안정 칸)를 그 묶음으로 다시 만들고 보류 회차마다 확인 ──
const cellGroup = (it) => (it.section === 'listening' ? LT.get(it.item_id)?.task ?? 'LISTEN' : groupOf(it))
function h5(all, params) {
  const acc = {}, perCell = {}
  for (const ex of all) {
    const items = withB(ex.items, params), cellOf = items.map((it) => `${cellGroup(it)}-D${it.level}`)
    for (const c of cellOf) perCell[c] = (perCell[c] ?? 0) + 1
    for (let g = 1; g <= 5; g++) for (const s of generateGrade({ items, grade: g, n: 120, seed: `rg|${ex.exam_id}`, type: 'balanced', params })) s.choices.forEach((ch, i) => { const c = ((acc[g] ??= {})[cellOf[i]] ??= [0, 0]); c[0] += ch === items[i].answer ? 1 : 0; c[1]++ })
  }
  const cells = Object.keys(perCell).filter((c) => perCell[c] >= 10 && !c.startsWith('OTHER'))
  const stable = (g) => cells.filter((c) => acc[g][c] && acc[g][c][0] / acc[g][c][1] >= 0.75)
  let full = 0, cellOk = 0, cellAll = 0
  const failing = {}
  for (const ex of all.filter((e) => e.holdout)) {
    const items = withB(ex.items, params), cellOf = items.map((it) => `${cellGroup(it)}-D${it.level}`)
    for (let g = 1; g <= 5; g++) {
      const a2 = {}
      for (const s of generateGrade({ items, grade: g, n: 300, seed: `rgh|${ex.exam_id}`, type: 'balanced', params })) s.choices.forEach((ch, i) => { const c = (a2[cellOf[i]] ??= [0, 0]); c[0] += ch === items[i].answer ? 1 : 0; c[1]++ })
      const need = stable(g).filter((c) => a2[c]), bad = need.filter((c) => a2[c][0] / a2[c][1] < 0.75)
      cellAll += need.length; cellOk += need.length - bad.length
      if (!bad.length) full++
      for (const c of bad) failing[c] = (failing[c] ?? 0) + 1
    }
  }
  return { stableCellsByGrade: Object.fromEntries([1, 2, 3, 4, 5].map((g) => [g, stable(g).length])), fullCombos: full, of: 25, cellsOk: cellOk, cellsChecked: cellAll, failing }
}

const out = {}
for (const [key, c] of Object.entries(CANDIDATES)) {
  const cal = regroup(calib, c.map), hd = regroup(hold, c.map), all = regroup(exams, c.map)
  const fit = refit(cal)
  out[key] = { label: c.label, distribution: distribution(c), aByGroup: fit.params.aByGroup, calibG1: +fit.calib.toFixed(3), holdoutG1: +err(hd, fit.params).toFixed(3), h5: h5(all, fit.params) }
  console.log(key, c.label, '| 보정', out[key].calibG1, '보류 G1', out[key].holdoutG1, '| H5', `${out[key].h5.fullCombos}/25 칸 ${out[key].h5.cellsOk}/${out[key].h5.cellsChecked}`, JSON.stringify(out[key].h5.failing))
  if (out[key].distribution) console.log('   ', JSON.stringify(out[key].distribution))
}
fs.writeFileSync(arg('--out'), JSON.stringify({ note: '①은 응답 통계 그대로. ②③은 합성 모형 위의 비교(같은 절차로 다시 맞춤). 기준 줄(base)과의 차이만 읽는다.', holdoutExams: hold.map((e) => e.exam_id), candidates: out }, null, 1))
