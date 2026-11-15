// scripts/csat/virtual/fit-groups.mjs
// 가상 학습자 2판 — 유형(1층 과제 9 + 듣기)별 변별도 확장 시도. 보정 회차로 맞추고 보류 5회 G1 로 채택 여부를 정한다. 파일만 읽는다.
//   node scripts/csat/virtual/fit-groups.mjs --materials <_v/materials> --v2 <_v/v2>
import fs from 'node:fs'
import path from 'node:path'
import { loadExams } from './materials.mjs'
import { gradeRatios, groupOf, ratioError, withB } from './model.mjs'

const arg = (k, d) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : d)
const exams = loadExams(arg('--materials')), V2 = arg('--v2')
const base = JSON.parse(fs.readFileSync(path.join(V2, 'params.json'), 'utf8'))
const calib = exams.filter((e) => !e.holdout), hold = exams.filter((e) => e.holdout)
const err = (list, p) => list.reduce((s, ex) => s + ratioError(gradeRatios(withB(ex.items, p), p.a, p.c), ex.ratios), 0) / list.length
const groups = [...new Set(exams.flatMap((e) => e.items.map(groupOf)))].sort()
const GRID = [1.2, 1.6, 2.0, 2.4, 2.8, 3.4, 4.0, 5.0]
let p = { ...base, aByGroup: Object.fromEntries(groups.map((g) => [g, base.a])) }
let cur = err(calib, p)
const trace = [{ round: 0, calib: +cur.toFixed(3) }]
for (let round = 1; round <= 3; round++) {
  for (const g of groups) {
    let best = p.aByGroup[g], bestErr = cur
    for (const a of GRID) { const q = { ...p, aByGroup: { ...p.aByGroup, [g]: a } }; const e = err(calib, q); if (e < bestErr - 1e-9) { best = a; bestErr = e } }
    p = { ...p, aByGroup: { ...p.aByGroup, [g]: best } }; cur = bestErr
  }
  trace.push({ round, calib: +cur.toFixed(3) })
}
const byGrade = (list, q) => Array.from({ length: 9 }, (_, i) => +(list.reduce((s, ex) => s + Math.abs(gradeRatios(withB(ex.items, q), q.a, q.c)[i] - ex.ratios[i]), 0) / list.length).toFixed(2))
const out = { groups, baseline: { calib: +err(calib, base).toFixed(3), holdout: +err(hold, base).toFixed(3), holdoutByGrade: byGrade(hold, base) }, extended: { aByGroup: p.aByGroup, calib: +cur.toFixed(3), holdout: +err(hold, p).toFixed(3), holdoutByGrade: byGrade(hold, p) }, trace }
out.adopt = out.extended.holdout < out.baseline.holdout
fs.writeFileSync(path.join(V2, 'fit-groups.json'), JSON.stringify(out, null, 1))
console.log(JSON.stringify(out, null, 1))
