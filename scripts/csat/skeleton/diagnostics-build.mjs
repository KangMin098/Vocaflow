// scripts/csat/skeleton/diagnostics-build.mjs
//
// 직접 진단 4종(S3 H9) — 3 검수 결과로 통과 문항만 추려 최종 세트를 만들고, 가상 학습자 2.1판의 등급별 θ 로 예상 점수 분포를 낸다.
//   node scripts/csat/skeleton/diagnostics-build.mjs --dir <_s/diagnostics> --materials <_v/materials> --v2 <_v/v2>
// 파일만 읽고 쓴다(화면 · DB 적재 없음). 예상 점수는 **합성**이다: 등급별 기대 수준(수준표 profile-v1 — 가정)에 맞춘 문항 난도를 쓴다.
// 통과 규칙: 문항마다 세 검수자 가운데 2명 이상이 세 항목(정답 유일성 · 수준 적합 · 진단 목적 적합)을 각각 통과 + 「정답 유일성」을 떨어뜨린 검수자가 없을 것.

import fs from 'node:fs'
import path from 'node:path'

import { rng } from '../virtual/lib.mjs'
import { loadExams } from '../virtual/materials.mjs'
import { generateGrade, pCorrect, withB } from '../virtual/model.mjs'

const arg = (k, d) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : d)
const DIR = arg('--dir')
const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8'))
const profile = read(new URL('../virtual/profile-v1.json', import.meta.url))
const params = read(path.join(arg('--v2'), 'params.json'))

// ── 검수 집계 ──
// 보충 문항(탈락분을 메우려고 따로 쓰고 같은 세 검수자가 본 것)은 <key>-supp.json · <r>-supp.json 으로 함께 읽는다
const opt = (p) => (fs.existsSync(p) ? read(p) : null)
const reviews = ['r1', 'r2', 'r3'].map((r) => new Map([...read(path.join(DIR, 'review', `${r}.json`)), ...(opt(path.join(DIR, 'review', `${r}-supp.json`)) ?? [])].map((x) => [x.id, x])))
const verdict = (id) => {
  const rs = reviews.map((m) => m.get(id)).filter(Boolean)
  const count = (k) => rs.filter((r) => r[k] === true || r[k] === 'pass').length // 검수자에 따라 true 또는 'pass' 로 적는다
  const pass = rs.length === 3 && ['unique', 'level', 'purpose'].every((k) => count(k) >= 2) && count('unique') === 3
  return { reviewers: rs.length, unique: count('unique'), level: count('level'), purpose: count('purpose'), pass, unanimous: rs.length === 3 && ['unique', 'level', 'purpose'].every((k) => count(k) === 3), notes: rs.map((r) => r.note).filter(Boolean) }
}
// 최종 구성(codebook.proposal-2 §5): 종류 · 수준별 목표 수
const TARGET = {
  vd: { polysemy: 8, collocation: 6, derivation: 6 },
  sp: { 1: 4, 2: 4, 3: 4, 4: 4 },
  rs: 2,
  lb: { sentence: 6, number: 4, detail: 5 },
}
const out = { rule: '2/3 이상이 세 항목 통과 + 정답 유일성은 3/3', sets: {}, summary: {} }
for (const key of ['vd', 'sp', 'rs', 'lb']) {
  const items = [...read(path.join(DIR, 'draft', `${key}.json`)).items, ...(opt(path.join(DIR, 'draft', `${key}-supp.json`))?.items ?? [])]
  const rows = items.map((it) => {
    let v = verdict(it.id)
    if (key === 'rs') { // 지문 + 두 확인 문항이 모두 통과해야 한다
      const qs = [1, 2].map((n) => verdict(`${it.id}-q${n}`))
      v = { ...v, pass: v.pass && qs.every((q) => q.pass), unanimous: v.unanimous && qs.every((q) => q.unanimous), questions: qs }
    }
    return { it, v }
  })
  const passed = rows.filter((r) => r.v.pass)
  // 수준을 고르게: 종류(또는 수준) 안에서 수준 1~4 를 돌아가며 뽑는다 · 만장일치 문항 먼저
  const pick = (pool, n) => {
    const byLevel = new Map()
    for (const r of [...pool].sort((a, b) => Number(b.v.unanimous) - Number(a.v.unanimous))) (byLevel.get(r.it.level) ?? byLevel.set(r.it.level, []).get(r.it.level)).push(r)
    const chosen = []
    for (let round = 0; chosen.length < n && round < 20; round++) for (const lv of [1, 2, 3, 4]) { const q = byLevel.get(lv); if (q?.length && chosen.length < n) chosen.push(q.shift()) }
    return chosen
  }
  let chosen = []
  if (key === 'vd' || key === 'lb') for (const [kind, n] of Object.entries(TARGET[key])) chosen.push(...pick(passed.filter((r) => r.it.kind === kind), n))
  else if (key === 'sp') for (const [lv, n] of Object.entries(TARGET.sp)) chosen.push(...passed.filter((r) => r.it.level === Number(lv)).sort((a, b) => Number(b.v.unanimous) - Number(a.v.unanimous)).slice(0, n))
  else chosen = passed.slice(0, TARGET.rs)
  const want = key === 'rs' ? TARGET.rs : Object.values(TARGET[key]).reduce((a, b) => a + b, 0)
  out.sets[key] = chosen.map((r) => r.it)
  const levels = [1, 2, 3, 4].map((lv) => chosen.filter((r) => r.it.level === lv).length)
  out.summary[key] = { written: items.length, passed: passed.length, unanimous: rows.filter((r) => r.v.unanimous).length, rejected: rows.filter((r) => !r.v.pass).map((r) => ({ id: r.it.id, unique: r.v.unique, level: r.v.level, purpose: r.v.purpose, note: r.v.notes[0]?.slice(0, 120) ?? '' })), chosen: chosen.length, target: want, short: want - chosen.length, levelsChosen: levels, fromInventory: chosen.filter((r) => String(r.it.source ?? '').startsWith('inventory')).length }
  fs.writeFileSync(path.join(DIR, `${key}.final.json`), JSON.stringify({ diagnostic: key, status: 'file-only · 화면/DB 미적재 · 사람 검수 없음(AI 3 검수)', expected_levels_source: '가정(profile-v1)', items: chosen.map((r) => ({ ...r.it, review: { unique: r.v.unique, level: r.v.level, purpose: r.v.purpose, unanimous: r.v.unanimous } })) }, null, 1))
}

// ── 등급별 예상 점수(합성) ──
// 등급 g 의 θ 표본: 2.1판으로 2026 수능에서 등급별 300명. 문항 수준별 난도 b: 수준표의 등급별 기대 정답 확률에 가장 잘 맞는 값(변별도 2.4 고정).
const ex = loadExams(arg('--materials')).find((e) => e.exam_id === '2026')
const exItems = withB(ex.items, params)
const thetas = {}
for (let g = 1; g <= 9; g++) thetas[g] = generateGrade({ items: exItems, grade: g, n: 300, seed: 'diag', type: 'balanced', params }).map((s) => s.theta)
const A = 2.4
const fitB = (expectByGrade, c) => { // 등급별 기대 정답률 배열(1~9) → b
  let best = null
  for (let b = -4; b <= 4.001; b += 0.05) {
    let se = 0
    for (let g = 1; g <= 9; g++) { const m = thetas[g].reduce((s, t) => s + pCorrect(t, b, A, c), 0) / thetas[g].length; se += (m - expectByGrade[g - 1]) ** 2 }
    if (!best || se < best.se) best = { b: +b.toFixed(2), se }
  }
  return best.b
}
const G = Object.keys(profile.grades)
const expect = {
  // 문장 처리: 수준표 parse_ok_by_sentence_level(3지 → 찍기 바닥 1/3)
  sp: [0, 1, 2, 3].map((i) => fitB(G.map((g) => profile.grades[g].parse_ok_by_sentence_level.value[i]), 1 / 3)),
  // 어휘 깊이: 수준표 multiword_known 을 수준 2 의 기대로 두고 수준 1 · 3 · 4 는 어휘 대역 값으로(4지 → 0.25) — 가정
  vd: [0, 1, 2, 3].map((i) => fitB(G.map((g) => profile.grades[g].vocab_known_by_band.value[i] * (i === 0 ? 1 : profile.grades[g].multiword_known.value ** 0.5)), 0.25)),
  // 듣기 기초: 듣기 기대 점수 비율을 수준 2 의 기대로, 수준별 ±(가정)
  lb: [0.12, 0, -0.12, -0.25].map((d) => fitB(G.map((g) => Math.min(0.99, Math.max(0.26, profile.grades[g].listening_expected_score.value / 37 + d))), 0.25)),
}
const sim = {}
const auc = (a, b) => { let w = 0; for (const x of a) for (const y of b) w += x > y ? 1 : x === y ? 0.5 : 0; return w / (a.length * b.length) }
for (const key of ['vd', 'sp', 'lb']) {
  const items = out.sets[key], c = key === 'sp' ? 1 / 3 : 0.25
  const scores = {}
  for (let g = 1; g <= 9; g++) scores[g] = thetas[g].map((t, i) => { const r = rng(`diag|${key}|${g}|${i}`); return items.reduce((s, it) => s + (r() < pCorrect(t, expect[key][it.level - 1], A, c) ? 1 : 0), 0) })
  const q = (xs, p) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length * p)]
  sim[key] = { items: items.length, bByLevel: expect[key], byGrade: Object.fromEntries(Object.entries(scores).map(([g, xs]) => [g, { median: q(xs, 0.5), p25: q(xs, 0.25), p75: q(xs, 0.75) }])), adjacentAuc: Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((g) => [`${g}vs${g + 1}`, +auc(scores[g], scores[g + 1]).toFixed(3)])), twoApartAuc: Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((g) => [`${g}vs${g + 2}`, +auc(scores[g], scores[g + 2]).toFixed(3)])) }
}
// 읽기 속도: 수준표의 분당 낱말 수에 개인차(변동계수 0.15 — 가정)를 준 분포
const rsScores = {}
for (let g = 1; g <= 9; g++) rsScores[g] = thetas[g].map((_, i) => { const r = rng(`diag|rs|${g}|${i}`); const z = Math.sqrt(-2 * Math.log(Math.max(1e-9, r()))) * Math.cos(2 * Math.PI * r()); return Math.round(profile.grades[g].reading_wpm.value * (1 + 0.15 * z)) })
sim.rs = { passages: out.sets.rs.length, byGrade: Object.fromEntries(Object.entries(rsScores).map(([g, xs]) => { const s = [...xs].sort((a, b) => a - b); return [g, { median: s[150], p25: s[75], p75: s[225] }] })), adjacentAuc: Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((g) => [`${g}vs${g + 1}`, +auc(rsScores[g], rsScores[g + 1]).toFixed(3)])), note: '개인차 변동계수 0.15 는 가정 — 이 분포는 수준표 값을 다시 그린 것일 뿐이다' }
out.simulation = { synthetic: true, note: '합성 — 등급별 기대 수준(수준표 · 가정)에 문항 난도를 맞춘 뒤 2.1판의 등급별 θ 로 뽑았다. 진단이 실제로 등급을 가르는지는 실제 학습자로만 알 수 있다.', discrimination: A, results: sim }
fs.writeFileSync(path.join(DIR, 'build-report.json'), JSON.stringify(out, (k, v) => (k === 'sets' ? undefined : v), 1))
console.log(JSON.stringify({ summary: Object.fromEntries(Object.entries(out.summary).map(([k, v]) => [k, { written: v.written, passed: v.passed, unanimous: v.unanimous, chosen: v.chosen, target: v.target, short: v.short, levels: v.levelsChosen, inv: v.fromInventory, rejected: v.rejected.length }])), sim: Object.fromEntries(Object.entries(sim).map(([k, v]) => [k, { med: Object.values(v.byGrade).map((x) => x.median).join(' '), adj: Object.values(v.adjacentAuc).join(' '), two: v.twoApartAuc ? Object.values(v.twoApartAuc).join(' ') : null }])) }, null, 1))
