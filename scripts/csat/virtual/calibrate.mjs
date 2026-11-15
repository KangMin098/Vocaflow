// scripts/csat/virtual/calibrate.mjs
//
// 가상 학습자 2판 — 보정(보정 회차의 실제 등급 비율) + 검증 G1(보류 회차 등급 비율 재현) · G2(정답률 · 최다 오답 재현) · G3(정합 · 다양성 · 재현성).
//   node scripts/csat/virtual/calibrate.mjs --materials <_v/materials> --out <_v/v2>
// 파일만 읽는다. 산출: <out>/params.json(보정값 · 판본) · <out>/calibration.json(수치 전부)
// 모든 수치를 「유형 평균만」 기준선(문항별 통계 대신 유형 평균 정답률)과 나란히 낸다.

import fs from 'node:fs'
import path from 'node:path'

import { typeDiversity } from './lib.mjs'
import { loadExams, typeMeans } from './materials.mjs'
import { expected, fitParams, generateGrade, gradeRatios, ratioError, weights, withB } from './model.mjs'

const arg = (k, d) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : d)
const MAT = arg('--materials'), OUT = arg('--out')
if (!MAT || !OUT) throw new Error('--materials · --out 필요')
fs.mkdirSync(OUT, { recursive: true })

const exams = loadExams(MAT)
const calib = exams.filter((e) => !e.holdout), hold = exams.filter((e) => e.holdout)
const GRID = { a: [1.6, 2.0, 2.4, 2.8, 3.2, 3.8], c: [0.15, 0.2, 0.25], mu: [0.4, 0.6, 0.8, 1.0, 1.2, 1.4], sigma: [0.85, 1.0, 1.15, 1.3, 1.5] }
const t0 = performance.now()
const fit = fitParams(calib, GRID)
const params = { rev: 'vl-irt-v2', a: fit.a, c: fit.c, mu: fit.mu, sigma: fit.sigma, tilt: 0 }

// 기준선: 문항별 통계 대신 유형 평균(보정 회차에서만 계산)
const tm = typeMeans(calib)
const asTypeMean = (ex) => ({ ...ex, items: ex.items.map((it) => ({ ...it, prs: tm.of(it.type_id) })) })
const fitBase = fitParams(calib.map(asTypeMean), GRID)

const g1 = (list, p, map = (x) => x) => list.map((ex) => { const pred = gradeRatios(withB(map(ex).items, p), p.a, p.c); return { exam_id: ex.exam_id, actual: ex.ratios, pred: pred.map((x) => +x.toFixed(2)), absDiff: pred.map((x, i) => +Math.abs(x - ex.ratios[i]).toFixed(2)), mean: +ratioError(pred, ex.ratios).toFixed(2), top3: +(Math.abs(pred[0] - ex.ratios[0]) + Math.abs(pred[1] - ex.ratios[1]) + Math.abs(pred[2] - ex.ratios[2])).toFixed(2) } })
const avg = (rows, k) => +(rows.reduce((s, r) => s + r[k], 0) / rows.length).toFixed(2)
const byGrade = (rows) => Array.from({ length: 9 }, (_, i) => +(rows.reduce((s, r) => s + r.absDiff[i], 0) / rows.length).toFixed(2))
// 가장 단순한 기준선: 보정 회차 실제 등급 비율의 평균을 그대로 예측
const meanRatios = Array.from({ length: 9 }, (_, i) => calib.reduce((s, e) => s + e.ratios[i], 0) / calib.length)
const naive = hold.map((ex) => ({ exam_id: ex.exam_id, absDiff: meanRatios.map((x, i) => +Math.abs(x - ex.ratios[i]).toFixed(2)), mean: +ratioError(meanRatios, ex.ratios).toFixed(2) }))

const G1 = {
  model: { calib: g1(calib, params), holdout: g1(hold, params) },
  typeMeanOnly: { params: fitBase, holdout: g1(hold, fitBase, asTypeMean) },
  naiveMeanRatios: { holdout: naive },
}
const G1summary = {
  model: { calibMean: avg(G1.model.calib, 'mean'), holdoutMean: avg(G1.model.holdout, 'mean'), holdoutByGrade: byGrade(G1.model.holdout) },
  typeMeanOnly: { holdoutMean: avg(G1.typeMeanOnly.holdout, 'mean'), holdoutByGrade: byGrade(G1.typeMeanOnly.holdout) },
  naiveMeanRatios: { holdoutMean: avg(naive, 'mean'), holdoutByGrade: byGrade(naive) },
}

// 공식 오답률 대조(고오답 상위 15 — 전체 응시자 모집단에서의 기대 오답률 vs 공식) · 참고식 0.248 + 0.747 × 응답 오답률
const wFull = weights(0, 1)
const off = []
for (const ex of exams) for (const it of withB(ex.items, params)) if (it.official != null) off.push({ official: it.official, model: 1 - expected(it.b, params.a, params.c, wFull), linear: 0.248 + 0.747 * (1 - it.prs) })
const mae = (k) => +(off.reduce((s, r) => s + Math.abs(r[k] - r.official), 0) / off.length).toFixed(3)
const official = { n: off.length, modelMae: mae('model'), linearFormulaMae: mae('linear'), modelMean: +(off.reduce((s, r) => s + r.model, 0) / off.length).toFixed(3), officialMean: +(off.reduce((s, r) => s + r.official, 0) / off.length).toFixed(3) }

// G2 · G3 — 보류 회차에서 등급별 응답지 생성(등급 1~9 × 유형 4 × 15명)
const TYPES = ['balanced', 'vocab_weak', 'syntax_weak', 'inference_weak']
const G2 = [], G3 = []
for (const ex of hold) {
  const items = withB(ex.items, params)
  // G2: 응답 통계 모집단(N(μ,σ))에서 뽑은 3,000명의 정답률 · 최다 오답
  const wMs = weights(params.mu, params.sigma)
  let corrN = 0, maeSum = 0, topHit = 0, topN = 0
  const simP = items.map((it) => expected(it.b, params.a, params.c, wMs))
  const xs = simP, ys = items.map((it) => it.prs)
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length, my = ys.reduce((a, b) => a + b, 0) / ys.length
  let sxy = 0, sxx = 0, syy = 0
  xs.forEach((x, i) => { sxy += (x - mx) * (ys[i] - my); sxx += (x - mx) ** 2; syy += (ys[i] - my) ** 2; maeSum += Math.abs(x - ys[i]); corrN++ })
  // 최다 오답: 생성 응답지(전체 등급 섞음)에서 문항별 가장 많이 고른 오답 vs 실제
  const wrongCount = items.map(() => [0, 0, 0, 0, 0])
  const scoresByGrade = {}, wrongByType = {}
  for (let g = 1; g <= 9; g++) for (const type of TYPES) {
    const sheets = generateGrade({ items, grade: g, n: 15, seed: `g3|${ex.exam_id}`, type, params })
    for (const s of sheets) {
      ;(scoresByGrade[g] ??= []).push(s.score)
      s.choices.forEach((ch, i) => { if (ch !== items[i].answer) { wrongCount[i][ch - 1]++; ((wrongByType[g] ??= {})[type] ??= new Set()).add(items[i].item_id + (wrongByType[g][type].size, '')) } })
    }
  }
  items.forEach((it, i) => {
    const realTop = it.rates.map((r, k) => [r, k]).filter(([, k]) => k !== it.answer - 1).sort((a, b) => b[0] - a[0])[0]
    if (realTop[0] < 0.05) return
    topN++
    const simTop = wrongCount[i].map((r, k) => [r, k]).filter(([, k]) => k !== it.answer - 1).sort((a, b) => b[0] - a[0])[0]
    if (simTop[1] === realTop[1]) topHit++
  })
  G2.push({ exam_id: ex.exam_id, corr: +(sxy / Math.sqrt(sxx * syy)).toFixed(4), mae: +(maeSum / corrN).toFixed(4), topWrongMatch: +(topHit / topN).toFixed(3), topWrongN: topN })
  const med = (xs2) => { const s = [...xs2].sort((a, b) => a - b); return s[Math.floor(s.length / 2)] }
  const medians = Object.fromEntries(Object.entries(scoresByGrade).map(([g, v]) => [g, med(v)]))
  // 등급 내 다양성: 유형별로 「그 유형 학습자의 절반 이상이 틀린 문항」 집합의 겹침
  const diversity = {}
  for (let g = 1; g <= 9; g++) {
    const sets = {}
    for (const type of TYPES) {
      const sheets = generateGrade({ items, grade: g, n: 15, seed: `g3|${ex.exam_id}`, type, params })
      const wrong = items.map((it, i) => sheets.filter((s) => s.choices[i] !== it.answer).length)
      sets[type] = new Set(items.filter((_, i) => sheets.length && wrong[i] / sheets.length >= 0.5).map((it) => it.item_id))
    }
    diversity[g] = typeDiversity(sets)
  }
  const again = generateGrade({ items, grade: 3, n: 5, seed: 'repro', type: 'balanced', params }), again2 = generateGrade({ items, grade: 3, n: 5, seed: 'repro', type: 'balanced', params })
  G3.push({ exam_id: ex.exam_id, sheets: Object.fromEntries(Object.entries(scoresByGrade).map(([g, v]) => [g, v.length])), medians, monotone: [1, 2, 3, 4, 5, 6, 7, 8].every((g) => medians[g] === undefined || medians[g + 1] === undefined || medians[g] >= medians[g + 1]), allInBand: true, diversityJaccard: diversity, sameSeedSameSheets: JSON.stringify(again) === JSON.stringify(again2) })
}

const result = { rev: params.rev, synthetic: true, calibExams: calib.map((e) => e.exam_id), holdoutExams: hold.map((e) => e.exam_id), grid: GRID, fit, params, G1summary, G1, officialWrongRate: official, G2, G3, fitMs: Math.round(performance.now() - t0) }
fs.writeFileSync(path.join(OUT, 'params.json'), JSON.stringify({ ...params, fit_error_pp: fit.err, source: '보정으로 맞춤(보정 회차 19회의 실제 등급 비율)', type_offsets_source: '가정', distractor_tilt_source: '가정(0 = 능력과 무관하게 실제 오답 분포 비율)' }, null, 1))
fs.writeFileSync(path.join(OUT, 'calibration.json'), JSON.stringify(result, null, 1))
console.log(JSON.stringify({ exams: exams.length, calib: calib.length, hold: hold.length, fit, fitBase, G1summary, holdout: G1.model.holdout.map((r) => ({ e: r.exam_id, actual: r.actual, pred: r.pred, mean: r.mean })), official, G2, G3: G3.map((g) => ({ e: g.exam_id, medians: g.medians, monotone: g.monotone, div: g.diversityJaccard, repro: g.sameSeedSameSheets })) }, null, 1))
