// scripts/csat/virtual/evaluate.mjs
//
// 가상 학습자 2판 — G4(새 문항 난도 예측: 유형 평균 기준선 대비) + K7 재검증(등급별 필요 수준표를 생성 응답지로).
//   node scripts/csat/virtual/evaluate.mjs --materials <_v/materials> --v2 <_v/v2> --pilot <_v/pilot> --req docs/csat-learner/v5/grade-requirements.json
// 파일만 읽는다. 산출: <v2>/evaluation.json

import fs from 'node:fs'
import path from 'node:path'

import { pearson } from './lib.mjs'
import { loadExams, typeMeans } from './materials.mjs'
import { generateGrade, withB } from './model.mjs'

const arg = (k, d) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : d)
const MAT = arg('--materials'), V2 = arg('--v2'), PILOT = arg('--pilot'), REQ = arg('--req')
const exams = loadExams(MAT)
const params = JSON.parse(fs.readFileSync(path.join(V2, 'params.json'), 'utf8'))
const calib = exams.filter((e) => !e.holdout), hold = exams.filter((e) => e.holdout)
const tm = typeMeans(calib)
const reading = (list) => list.flatMap((e) => e.items.filter((it) => it.section === 'reading').map((it) => ({ ...it, exam_id: e.exam_id })))

// ── 특징 ──
const markers = new Map()
const mp = path.join(V2, 'markers.txt')
if (fs.existsSync(mp)) for (const pair of fs.readFileSync(mp, 'utf8').trim().split(',')) { const i = pair.lastIndexOf(':'); const v = pair.slice(i + 1); markers.set(pair.slice(0, i), [...v].map(Number)) }
const DRIVERS = ['VOCAB', 'SENTENCE', 'CONTENT', 'LOCUS', 'PARAPHRASE', 'DISTRACTOR', 'LOGIC', 'STEM', 'LOAD', 'GRAMMAR', 'DATA', 'OTHER']
const fIndex = (it) => { const x = it.index ?? {}; return [x.sentence_level ?? 2.5, x.vocab_req_level ?? 2.5, x.vocab_level ?? 2.5, x.sent_words_mean ?? 20, x.clause_per_sent ?? 1, x.sent_long_share ?? 0.2] }
const fDrivers = (it) => DRIVERS.map((d) => ((it.index?.driver_categories ?? []).includes(d) ? 1 : 0))
const fMarkers = (it) => markers.get(it.item_id) ?? [2, 1, 2, 0, 0]

/** 릿지 회귀(표준화 뒤 정규방정식) — 잔차 y 를 특징으로 */
function ridge(X, y, lambda = 1) {
  const n = X.length, p = X[0].length
  const mean = Array.from({ length: p }, (_, j) => X.reduce((s, r) => s + r[j], 0) / n)
  const sd = Array.from({ length: p }, (_, j) => Math.sqrt(X.reduce((s, r) => s + (r[j] - mean[j]) ** 2, 0) / n) || 1)
  const Z = X.map((r) => r.map((v, j) => (v - mean[j]) / sd[j]))
  const A = Array.from({ length: p }, (_, i) => Array.from({ length: p }, (_, j) => Z.reduce((s, r) => s + r[i] * r[j], 0) + (i === j ? lambda : 0)))
  const b = Array.from({ length: p }, (_, i) => Z.reduce((s, r, k) => s + r[i] * y[k], 0))
  for (let i = 0; i < p; i++) { // 가우스 소거
    let piv = i
    for (let r = i + 1; r < p; r++) if (Math.abs(A[r][i]) > Math.abs(A[piv][i])) piv = r
    ;[A[i], A[piv]] = [A[piv], A[i]]; [b[i], b[piv]] = [b[piv], b[i]]
    for (let r = i + 1; r < p; r++) { const f = A[r][i] / A[i][i]; for (let c2 = i; c2 < p; c2++) A[r][c2] -= f * A[i][c2]; b[r] -= f * b[i] }
  }
  const w = Array(p).fill(0)
  for (let i = p - 1; i >= 0; i--) { let s = b[i]; for (let c2 = i + 1; c2 < p; c2++) s -= A[i][c2] * w[c2]; w[i] = s / A[i][i] }
  return (x) => x.reduce((s, v, j) => s + w[j] * (v - mean[j]) / sd[j], 0)
}
const mae = (a, b) => a.reduce((s, x, i) => s + Math.abs(x - b[i]), 0) / a.length
function evalModel(train, test, feat) {
  const res = (it) => it.prs - tm.of(it.type_id)
  const predict = feat ? ridge(train.map(feat), train.map(res), 5) : () => 0
  const predRes = test.map((it) => predict(feat ? feat(it) : []))
  const trueRes = test.map(res)
  const pred = test.map((it, i) => Math.min(0.99, Math.max(0.05, tm.of(it.type_id) + predRes[i])))
  return { n: test.length, corr: +pearson(pred, test.map((it) => it.prs)).toFixed(3), mae: +mae(pred, test.map((it) => it.prs)).toFixed(4), withinTypeCorr: feat ? +pearson(predRes, trueRes).toFixed(3) : 0, withinTypeMae: +mae(predRes, trueRes).toFixed(4) }
}
const trainR = reading(calib), testR = reading(hold)
const G4 = {
  target: '응답 통계 정답률(평가원 독해 문항) · 보정 회차로 맞추고 보류 5회로 측정',
  typeMeanOnly: evalModel(trainR, testR, null),
  plusIndex: evalModel(trainR, testR, (it) => fIndex(it)),
  plusIndexDrivers: evalModel(trainR, testR, (it) => [...fIndex(it), ...fDrivers(it)]),
  plusIndexDriversMarkers: markers.size ? evalModel(trainR, testR, (it) => [...fIndex(it), ...fDrivers(it), ...fMarkers(it)]) : null,
  markersLoaded: markers.size,
}

// 모델 풀이(Codex 계열 등급별) — 시범 140문항만(보정 3회 84 · 보류 2회 56)
const key = JSON.parse(fs.readFileSync(path.join(PILOT, 'key', 'key.json'), 'utf8'))
function solveRates(dir, family) {
  const acc = new Map()
  if (!fs.existsSync(dir)) return acc
  for (const f of fs.readdirSync(dir)) {
    if (!f.endsWith('.json')) continue
    let o
    try { o = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) } catch { continue }
    if (o.solver?.family !== family) continue
    for (const a of o.answers ?? []) { if (!key[a.item_id]) continue; const v = acc.get(a.item_id) ?? [0, 0]; v[0] += key[a.item_id].answer === a.choice ? 1 : 0; v[1]++; acc.set(a.item_id, v) }
  }
  return new Map([...acc].map(([k, v]) => [k, v[0] / v[1]]))
}
const codexLimited = solveRates(path.join(PILOT, 'out'), 'codex'), codexRole = solveRates(path.join(PILOT, 'out-baseline'), 'codex'), claudeRole = solveRates(path.join(PILOT, 'out-baseline'), 'claude')
const pilotIds = new Set(Object.keys(key))
const pTrain = trainR.filter((it) => pilotIds.has(it.item_id)), pTest = testR.filter((it) => pilotIds.has(it.item_id))
const G4solver = {
  scope: `시범 문항만 — 보정 ${pTrain.length} · 보류 ${pTest.length}`,
  typeMeanOnly: evalModel(pTrain, pTest, null),
  plusCodexRoleOnly: evalModel(pTrain, pTest, (it) => [codexRole.get(it.item_id) ?? 0.8]),
  plusCodexLimitedInput: evalModel(pTrain, pTest, (it) => [codexLimited.get(it.item_id) ?? 0.9]),
  plusClaudeRoleOnly: evalModel(pTrain, pTest, (it) => [claudeRole.get(it.item_id) ?? 0.85]),
  plusCodexRoleAndIndex: evalModel(pTrain, pTest, (it) => [codexRole.get(it.item_id) ?? 0.8, ...fIndex(it)]),
}

// ── K7 재검증 — 생성 응답지(보류 5회 · 등급 1~5 · 균형형 200명)로 필요 수준표를 본다 ──
const req = JSON.parse(fs.readFileSync(REQ, 'utf8'))
const TARGET = req.target_fraction
const K7 = {}
for (const g of [1, 2, 3, 4, 5]) {
  const agg = { reqOk: 0, reqN: 0, restOk: 0, restN: 0, readFrac: [], cells: {} }
  for (const ex of hold) {
    const items = withB(ex.items, params)
    const sheets = generateGrade({ items, grade: g, n: 200, seed: `k7|${ex.exam_id}`, type: 'balanced', params })
    const rIdx = items.map((it, i) => (it.section === 'reading' && it.task ? i : -1)).filter((i) => i >= 0)
    const rTotal = rIdx.reduce((s, i) => s + items[i].points, 0)
    for (const s of sheets) {
      let rScore = 0
      for (const i of rIdx) {
        const it = items[i], ok = s.choices[i] === it.answer ? 1 : 0
        rScore += ok * it.points
        const need = it.level <= (req.required_level[g][it.task] ?? 0)
        if (need) { agg.reqOk += ok; agg.reqN++ } else { agg.restOk += ok; agg.restN++ }
        const c = (agg.cells[`${it.task}-L${it.level}`] ??= { ok: 0, n: 0, need })
        c.ok += ok; c.n++
      }
      agg.readFrac.push(rScore / rTotal)
    }
  }
  const sorted = [...agg.readFrac].sort((a, b) => a - b)
  const cells = Object.entries(agg.cells).map(([k, v]) => ({ cell: k, need: v.need, rate: +(v.ok / v.n).toFixed(3), n: v.n }))
  K7[g] = {
    sheets: agg.readFrac.length,
    readingMedian: +sorted[Math.floor(sorted.length / 2)].toFixed(3), targetUsedBefore: TARGET[g],
    requiredCellsCorrect: +(agg.reqOk / agg.reqN).toFixed(3), otherCellsCorrect: agg.restN ? +(agg.restOk / agg.restN).toFixed(3) : null,
    requiredCellsBelow70: cells.filter((c) => c.need && c.rate < 0.7).map((c) => `${c.cell} ${c.rate}`),
    otherCellsAbove70: cells.filter((c) => !c.need && c.rate >= 0.7).map((c) => `${c.cell} ${c.rate}`),
  }
}
const result = { synthetic: true, params_rev: params.rev, G4, G4solver, K7 }
fs.writeFileSync(path.join(V2, 'evaluation.json'), JSON.stringify(result, null, 1))
console.log(JSON.stringify(result, null, 1))
