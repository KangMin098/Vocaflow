// scripts/csat/virtual/hardening.mjs
// 뼈대 강화(S3) — H4 난도대 신뢰도 · H5 필요 수준표 견고성. 파일만 읽는다. 합성 응답지를 쓴다.
//   node scripts/csat/virtual/hardening.mjs --materials <_v/materials> --v2 <_v/v2> --listening <_v/listening> --req docs/csat-learner/v5/grade-requirements-v2.json --out <_v/v2/hardening.json>
import fs from 'node:fs'
import path from 'node:path'
import { loadExams, loadListeningTasks } from './materials.mjs'
import { expected, generateGrade, gradeRatios, groupOf, ratioError, solveB, weights, withB } from './model.mjs'

const arg = (k, d) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : d)
const MAT = arg('--materials'), params = JSON.parse(fs.readFileSync(path.join(arg('--v2'), 'params.json'), 'utf8'))
const exams = loadExams(MAT), LT = loadListeningTasks(arg('--listening')), req = JSON.parse(fs.readFileSync(arg('--req'), 'utf8'))
const CUTS = [0.15, 0.35, 0.55], band = (w) => (w < CUTS[0] ? 1 : w < CUTS[1] ? 2 : w < CUTS[2] ? 3 : 4)
const nearCut = (w) => CUTS.some((c) => Math.abs(w - c) <= 0.03)
const cellGroup = (it) => (it.section === 'listening' ? LT.get(it.item_id)?.task ?? 'LISTEN' : groupOf(it))

// ── H4-1 회차 간 보정: 회차마다 응답 통계 모집단의 치우침 μ_e 를 그 회차 실제 등급 비율로 맞춘다 → 표준 모집단(μ0 · σ0)에서의 오답률로 환산 ──
const wStd = weights(params.mu, params.sigma)
const perExam = [], kice = []
for (const ex of exams) {
  let best = null
  for (let mu = 0.2; mu <= 1.6001; mu += 0.1) {
    const p = { ...params, mu }
    const err = ratioError(gradeRatios(withB(ex.items, p), p.a, p.c), ex.ratios)
    if (!best || err < best.err) best = { mu: +mu.toFixed(1), err }
  }
  const wE = weights(best.mu, params.sigma)
  let changed = 0
  for (const it of ex.items) {
    const a = params.aByGroup?.[groupOf(it)] ?? params.a
    const std = 1 - expected(solveB(it.prs, a, params.c, wE), a, params.c, wStd)
    const raw = 1 - it.prs
    if (band(std) !== band(raw)) changed++
    kice.push({ item_id: it.item_id, cell: cellGroup(it), raw, std, bandRaw: band(raw), bandStd: band(std), boundary: nearCut(raw) || nearCut(std) })
  }
  perExam.push({ exam_id: ex.exam_id, mu: best.mu, errFixedMu: +ratioError(gradeRatios(withB(ex.items, params), params.a, params.c), ex.ratios).toFixed(2), errOwnMu: +best.err.toFixed(2), bandChanged: changed })
}
const cells = {}
for (const r of kice) { const c = (cells[`${r.cell}-D${r.bandRaw}`] ??= { n: 0, sum: 0, sq: 0, boundary: 0, moved: 0 }); c.n++; c.sum += r.raw; c.sq += r.raw * r.raw; if (r.boundary) c.boundary++; if (r.bandRaw !== r.bandStd) c.moved++ }
const cellTable = Object.fromEntries(Object.entries(cells).sort().map(([k, c]) => { const m = c.sum / c.n, sd = Math.sqrt(Math.max(0, c.sq / c.n - m * m)); const half = c.n > 1 ? 1.96 * sd / Math.sqrt(c.n) : null; return [k, { n: c.n, meanWrong: +m.toFixed(3), ci95: half === null ? null : [+(m - half).toFixed(3), +(m + half).toFixed(3)], boundary: c.boundary, movedByAdjust: c.moved }] }))

// ── H4-2 학평 문항 난도대(응답 통계 그대로 · 회차 보정 없음 — 등급 비율 자료 없음) ──
const kiceIds = new Set(exams.map((e) => e.exam_id))
const hak = {}
let hakN = 0, hakBoundary = 0, hakNoTask = 0
for (const line of fs.readFileSync(path.join(MAT, 'items.jsonl'), 'utf8').split('\n')) {
  if (!line.trim()) continue
  const r = JSON.parse(line)
  if (!/^H/.test(r.exam_id) || !r.observed?.choice_rates || r.section !== 'reading') continue
  const w = 1 - r.observed.choice_rates[r.answer - 1]
  hakN++
  if (nearCut(w)) hakBoundary++
  if (!r.primary_task) { hakNoTask++; continue }
  const c = (hak[`${r.primary_task}-D${band(w)}`] ??= 0); hak[`${r.primary_task}-D${band(w)}`] = c + 1
}

// ── H5 보류 회차마다: 필요 수준표(딱 맞춘 판)의 안정 칸이 그 회차에서도 안정인가 · 목표 점수가 범위 안인가 ──
const H5 = []
for (const ex of exams.filter((e) => e.holdout)) {
  const items = withB(ex.items, params)
  const cellOf = items.map((it) => `${cellGroup(it)}-D${it.level}`)
  const row = { exam_id: ex.exam_id, grades: {} }
  for (let g = 1; g <= 5; g++) {
    const sheets = generateGrade({ items, grade: g, n: 300, seed: `h5|${ex.exam_id}`, type: 'balanced', params })
    const acc = {}, rs = [], ls = []
    for (const s of sheets) { let r = 0, l = 0; s.choices.forEach((ch, i) => { const ok = ch === items[i].answer ? 1 : 0; const c = (acc[cellOf[i]] ??= [0, 0]); c[0] += ok; c[1]++; if (items[i].section === 'reading') r += ok * items[i].points; else l += ok * items[i].points }); rs.push(r); ls.push(l) }
    const med = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]
    const t = req.grades[g].target
    const need = req.grades[g].exact.cells.filter((c) => acc[c])
    const fail = need.filter((c) => acc[c][0] / acc[c][1] < 0.75).map((c) => `${c} ${(acc[c][0] / acc[c][1]).toFixed(2)}(${acc[c][1] / sheets.length}문항)`)
    const rMed = med(rs), lMed = med(ls)
    row.grades[g] = { cellsInExam: need.length, cellsStable: need.length - fail.length, failing: fail, reading: rMed, readingRange: [t.readingP25, t.readingP75], readingIn: rMed >= t.readingP25 && rMed <= t.readingP75, listening: lMed, listeningRange: [t.listeningP25, t.listeningP75], listeningIn: lMed >= t.listeningP25 && lMed <= t.listeningP75 }
  }
  H5.push(row)
}

const out = {
  H4: { source: '민간 채점 서비스 응답 통계(megastudy) 하나 · 문항별 응답자 수는 자료에 없다(신뢰 구간은 칸 평균에만)', cuts: CUTS, kiceExams: exams.length, kiceItems: kice.length, perExam, bandChangedByAdjust: kice.filter((r) => r.bandRaw !== r.bandStd).length, boundaryItems: kice.filter((r) => r.boundary).length, cellTable, g1WithOwnMu: +(perExam.reduce((s, r) => s + r.errOwnMu, 0) / perExam.length).toFixed(2), g1FixedMu: +(perExam.reduce((s, r) => s + r.errFixedMu, 0) / perExam.length).toFixed(2), muRange: [Math.min(...perExam.map((r) => r.mu)), Math.max(...perExam.map((r) => r.mu))], hakpyeong: { readingItemsWithStats: hakN, withTask: hakN - hakNoTask, boundary: hakBoundary, cells: Object.fromEntries(Object.entries(hak).sort()), note: '회차 보정 없음(학평은 등급 비율 · 모집단 자료가 없다) · 학년(고1 · 고2 · 고3)이 섞여 있어 평가원 난도대와 그대로 비교할 수 없다' } },
  H5,
}
fs.writeFileSync(arg('--out'), JSON.stringify(out, null, 1))
console.log(JSON.stringify({ muRange: out.H4.muRange, g1Fixed: out.H4.g1FixedMu, g1Own: out.H4.g1WithOwnMu, bandChanged: out.H4.bandChangedByAdjust, boundary: out.H4.boundaryItems, items: out.H4.kiceItems, perExam: perExam.map((r) => `${r.exam_id}:${r.mu}/${r.bandChanged}`).join(' '), hak: out.H4.hakpyeong }, null, 1))
console.log(Object.entries(cellTable).map(([k, v]) => `${k} n${v.n} ${v.meanWrong} [${v.ci95?.join('~')}] 경계 ${v.boundary} 이동 ${v.movedByAdjust}`).join('\n'))
for (const r of H5) console.log(r.exam_id, Object.entries(r.grades).map(([g, v]) => `g${g} 칸 ${v.cellsStable}/${v.cellsInExam} 독해 ${v.reading}${v.readingIn ? '✓' : '✗'} 듣기 ${v.listening}${v.listeningIn ? '✓' : '✗'}${v.failing.length ? ' [' + v.failing.join(', ') + ']' : ''}`).join(' | '))
