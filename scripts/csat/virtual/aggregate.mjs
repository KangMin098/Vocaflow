// scripts/csat/virtual/aggregate.mjs
//
// 가상 학습자 — 풀이 출력 검사 · 보정 · 검증(V1~V6) · 응답지 생성. DB · 비밀값에 접근하지 않는다(묶음 폴더의 파일만 읽는다).
//   node scripts/csat/virtual/aggregate.mjs --dir <묶음 폴더> --real <items.jsonl> --calib 2025,M2606,M2706 --holdout 2026,M2609 [--sheets 40] [--check-only]
//   --real : 트랙 A 의 보정 재료(_v/materials/items.jsonl — 실제 선지 선택 분포). 읽기만.
// 산출: <dir>/result.json(보정값 · V1~V6) · <dir>/sheets.json(생성 응답지 요약) · <dir>/load/*.txt(DB 적재용 압축 줄)
// 합성 자료다 — 실제 통계 · 학습자 기록과 섞지 않는다.

import fs from 'node:fs'
import path from 'node:path'

import { fitLambda, generateSheet, guessChoice, median, missingSources, mixtureByItem, scoreSheet, typeDiversity, validateMixture } from './lib.mjs'

const arg = (k, d) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : d)
const DIR = arg('--dir')
if (!DIR) throw new Error('--dir 필요')
const CALIB = arg('--calib', '').split(',').filter(Boolean), HOLD = arg('--holdout', '').split(',').filter(Boolean)
const N_SHEETS = Number(arg('--sheets', '40'))
const profile = JSON.parse(fs.readFileSync(new URL('./profile-v1.json', import.meta.url), 'utf8'))
const manifest = JSON.parse(fs.readFileSync(path.join(DIR, 'manifest.json'), 'utf8'))
const key = new Map(Object.entries(JSON.parse(fs.readFileSync(path.join(DIR, 'key', 'key.json'), 'utf8'))))
const sheetOf = new Map(manifest.sheets.map((s) => [s.sheet_id, s]))

// ── 출력 검사 ──
const problems = [], rows = [], solvers = {}
const outDir = path.join(DIR, 'out')
const files = fs.existsSync(outDir) ? fs.readdirSync(outDir).filter((f) => f.endsWith('.json')) : []
const seen = new Set()
for (const f of files) {
  let o
  try { o = JSON.parse(fs.readFileSync(path.join(outDir, f), 'utf8')) } catch { problems.push(`${f}: JSON 아님`); continue }
  const s = sheetOf.get(o.sheet_id)
  if (o.format !== 'vl-out-1' || !s) { problems.push(`${f}: 형식 · sheet_id`); continue }
  const input = JSON.parse(fs.readFileSync(path.join(DIR, 'in', `${o.sheet_id}.json`), 'utf8'))
  const want = input.items.map((x) => x.item_id)
  const got = (o.answers ?? []).map((a) => a.item_id)
  if (want.join(',') !== got.join(',')) { problems.push(`${f}: 문항 누락 · 순서(${got.length}/${want.length})`); continue }
  const bad = o.answers.find((a) => ![1, 2, 3, 4, 5].includes(a.choice) || typeof a.confidence !== 'number' || Object.keys(a).sort().join(',') !== 'choice,confidence,evidence,guessed,item_id,tempted')
  if (bad) { problems.push(`${f}: 답 형식(${bad.item_id})`); continue }
  const solver = `${o.solver?.family}-${o.solver?.model}`
  if (seen.has(o.sheet_id + '|' + solver)) { problems.push(`${f}: 중복`); continue }
  seen.add(o.sheet_id + '|' + solver)
  solvers[solver] = (solvers[solver] ?? 0) + 1
  for (const a of o.answers) rows.push({ sheet_id: o.sheet_id, exam_id: s.exam_id, grade: s.grade, type: s.type, seed: s.seed, item_id: a.item_id, choice: a.choice, source: 'solver', solver, confidence: a.confidence, guessed: !!a.guessed })
  for (const id of input.timeouts) rows.push({ sheet_id: o.sheet_id, exam_id: s.exam_id, grade: s.grade, type: s.type, seed: s.seed, item_id: id, choice: guessChoice(s.seed, id), source: 'timeout_guess', solver, confidence: 0, guessed: true })
}
const solvedSheets = new Set(rows.map((r) => r.sheet_id))
console.log(`풀이 출력 ${files.length}개 · 통과 ${seen.size} · 문제 ${problems.length} · 응답지 ${solvedSheets.size}/${manifest.sheets.length} · 풀이자 ${JSON.stringify(solvers)}`)
for (const p of problems.slice(0, 20)) console.log('  ✗', p)
if (process.argv.includes('--check-only')) process.exit(problems.length ? 1 : 0)

// ── 실제 분포(보정 재료) ──
const real = new Map()
for (const line of fs.readFileSync(arg('--real'), 'utf8').split('\n')) {
  if (!line.trim()) continue
  const r = JSON.parse(line)
  if (key.has(r.item_id) && r.observed?.choice_rates?.length === 5) real.set(r.item_id, { answer: r.answer, rates: r.observed.choice_rates })
}
const mix = profile.grade_mix_pilot.value
const inExams = (list) => rows.filter((r) => list.includes(r.exam_id))

// ── 보정(λ) — 보정 회차만 ──
const fit = fitLambda(inExams(CALIB), real, mix)
const lambdaOf = (g) => Math.min(0.95, fit.base + fit.step * (g - 1))
const zero = () => 0
const v = (list, lam) => validateMixture(mixtureByItem(inExams(list), lam, mix), real)
const V1V2 = { calib: { raw: v(CALIB, zero), fitted: v(CALIB, lambdaOf) }, holdout: { raw: v(HOLD, zero), fitted: v(HOLD, lambdaOf) } }

// ── 등급별 풀이 정답률(풀이자 그대로) ──
const byGrade = {}
for (const r of rows) { const k = key.get(r.item_id); const g = (byGrade[r.grade] ??= { n: 0, ok: 0, guessed: 0, timeout: 0 }); g.n++; if (k.answer === r.choice) g.ok++; if (r.guessed) g.guessed++; if (r.source === 'timeout_guess') g.timeout++ }
const solverAcc = Object.fromEntries(Object.entries(byGrade).map(([g, x]) => [g, { n: x.n, correct: +(x.ok / x.n).toFixed(3), guessed: +(x.guessed / x.n).toFixed(3), timeout: +(x.timeout / x.n).toFixed(3), lambda: +lambdaOf(Number(g)).toFixed(3) }]))

// ── V3 등급 정합 · 응답지 생성(보류 회차) ──
const BAND = { 1: [0.9, 1.01], 2: [0.8, 0.9], 3: [0.7, 0.8], 4: [0.6, 0.7], 5: [0.5, 0.6], 6: [0.4, 0.5], 7: [0.3, 0.4], 8: [0.2, 0.3], 9: [0, 0.2] }
const V3 = {}, sheetsOut = []
const keyPts = new Map([...key].map(([id, k]) => [id, { answer: k.answer, points: k.points }]))
for (const exam of HOLD) {
  const items = [...key].filter(([, k]) => k.exam_id === exam).map(([id]) => ({ item_id: id }))
  const total = items.reduce((s, it) => s + keyPts.get(it.item_id).points, 0)
  for (const grade of manifest.grades) {
    const scores = []
    for (let i = 0; i < N_SHEETS; i++) {
      const type = manifest.types[i % manifest.types.length]
      const solved = new Map(rows.filter((r) => r.exam_id === exam && r.grade === grade && r.type === type).map((r) => [r.item_id, r.choice]))
      const seed = `gen|${exam}|g${grade}|${type}|${i}`
      const sheet = generateSheet({ seed, items, solved, lambda: lambdaOf(grade) })
      const score = scoreSheet(sheet, keyPts)
      scores.push(score / total)
      sheetsOut.push({ exam_id: exam, grade, type, seed, score, total, choices: sheet.map((x) => x.choice).join('') })
    }
    const med = median(scores)
    ;(V3[exam] ??= {})[grade] = { median: +med.toFixed(3), band: BAND[grade], inBand: med >= BAND[grade][0] && med < BAND[grade][1], min: +Math.min(...scores).toFixed(3), max: +Math.max(...scores).toFixed(3) }
  }
}
const monotone = Object.fromEntries(Object.entries(V3).map(([exam, g]) => [exam, manifest.grades.every((x, i) => i === 0 || g[x].median <= g[manifest.grades[i - 1]].median)]))

// ── V4 등급 내 다양성 — 유형별 틀린 문항 집합의 자카드(낮을수록 다르다) ──
const V4 = {}
for (const grade of manifest.grades) {
  const sets = {}
  for (const type of manifest.types) sets[type] = new Set(rows.filter((r) => r.grade === grade && r.type === type && key.get(r.item_id).answer !== r.choice).map((r) => r.item_id))
  V4[grade] = { jaccard: typeDiversity(sets), wrong: Object.fromEntries(Object.entries(sets).map(([t, s]) => [t, s.size])) }
}

// ── V5 재현성 · V6 표기 ──
const again = generateSheet({ seed: 'repro', items: [...key.keys()].slice(0, 28).map((id) => ({ item_id: id })), solved: new Map(), lambda: 0.2 })
const again2 = generateSheet({ seed: 'repro', items: [...key.keys()].slice(0, 28).map((id) => ({ item_id: id })), solved: new Map(), lambda: 0.2 })
const V5 = { sameSeedSameSheet: JSON.stringify(again) === JSON.stringify(again2) }
const V6 = { profileMissingSources: missingSources(profile), manifestSynthetic: manifest.synthetic === true }

const result = { profile_rev: profile.rev, synthetic: true, calib: CALIB, holdout: HOLD, solvers, sheetsSolved: solvedSheets.size, responses: rows.length, problems: problems.length, grade_mix: mix, fit, solverAcc, V1V2, V3: { byExam: V3, monotone }, V4, V5, V6 }
fs.writeFileSync(path.join(DIR, 'result.json'), JSON.stringify(result, null, 1))
fs.writeFileSync(path.join(DIR, 'sheets.json'), JSON.stringify(sheetsOut))
fs.mkdirSync(path.join(DIR, 'load'), { recursive: true })
for (const exam of [...CALIB, ...HOLD]) fs.writeFileSync(path.join(DIR, 'load', `responses-${exam}.txt`), rows.filter((r) => r.exam_id === exam).map((r) => [r.item_id, r.grade, r.type, r.seed.split('|').pop(), r.choice, r.source === 'solver' ? 's' : 't', r.solver, r.confidence, r.guessed ? 1 : 0].join(',')).join(';'))
console.log(JSON.stringify({ fit, solverAcc, V1V2, V3: { monotone, byExam: V3 }, V4, V5, V6 }, null, 1))
