// scripts/source-genre/band-fit-axes.mjs
//
// 띠 맞음 축 셈(지시판 03:18) — W 집필 주문 라운드 전량(_f/W_order-*-ids.json 과 G 띠 판정)을 유형 × 목표 띠로 묶어
//   맞은 글 / 벗어난 글의 축별 차이를 낸다(_band-fit-axes.mjs cellAxes). DB 는 읽지 않는다.
// 목표 띠 = scripts/source-order/write-yield.input.json band_rounds 의 grade(라운드마다 W 기록 출처가 적혀 있다).
// 출력: scripts/source-genre/work/band-fit-axes/band-fit-axes.json(수치 · 표본 수만 · 원문 없음).
//   writing-band-fit.mjs 가 이 파일을 읽어 집필 맞춤 표의 raise · lower 를 고친다(근거 강한 축만).
// 실행: node scripts/source-genre/band-fit-axes.mjs

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { AXES, cellAxes } from './_band-fit-axes.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const G = process.env.G_CENSUS_DIR ?? 'D:/workspace/projects/vocaflow/materials/vocaflow-csat-redesign-20261114/_g/census'
const EB = path.join(G, 'out/exam-band')
const nd = (f) => fs.readFileSync(f, 'utf8').split(/\r?\n/).filter(Boolean).map((l) => JSON.parse(l))

const GRADE_BAND = { g1: 'hak1', g2: 'hak2', g3: 'top' }
const TYPE = { insert: 'insert', order: 'order_choice', mood: 'mood', purpose: 'purpose', refer: 'long_reference', long_refer: 'long_reference', long_reference: 'long_reference' }
const input = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/source-order/write-yield.input.json'), 'utf8'))

const judged = new Map()
for (const f of fs.readdirSync(EB).filter((n) => /^v21-judge-newtext-order-.*\.ndjson$/.test(n))) for (const j of nd(path.join(EB, f))) if (!judged.has(j.key)) judged.set(j.key, j)

const cells = new Map()
const rounds = []
// 입력에 없는 뒤 라운드(같은 주문 -rN)도 센다 — 목표 띠는 주문(order id 앞 8자)이 같으면 같다. 라운드 목록 = W 기록 _f/W_order-*-ids.json.
const W_DIR = process.env.W_DIR ?? 'D:/workspace/projects/vocaflow/materials/vocaflow-csat-redesign-20261114/_f'
const byOrder = new Map(input.band_rounds.map((r) => [r.round_name.split('-')[0], r]))
const listed = new Set(input.band_rounds.map((r) => r.round_name))
const allRounds = [...input.band_rounds]
for (const f of fs.existsSync(W_DIR) ? fs.readdirSync(W_DIR).filter((n) => /^W_order-.+-ids\.json$/.test(n)).sort() : []) {
  const name = f.slice('W_order-'.length, -'-ids.json'.length)
  const base = byOrder.get(name.split('-')[0])
  if (!listed.has(name) && base) allRounds.push({ round_name: name, type: base.type, grade: base.grade, added_from: `W_order-${name}-ids.json · 목표 띠 = ${base.round_name} 와 같은 주문` })
}
for (const r of allRounds) {
  const type = TYPE[r.type] ?? r.type
  const target = GRADE_BAND[r.grade]
  const group = `newtext-order-${r.round_name}`
  const cf = path.join(EB, `candidates-${group}.ndjson`)
  if (!target || !fs.existsSync(cf)) { rounds.push({ round: r.round_name, type, target, skipped: target ? 'no_candidates' : 'no_grade' }); continue }
  let n = 0
  for (const c of nd(cf)) {
    const j = judged.get(`${group}|${c.article_id}|${c.span_index}`)
    if (!j) continue
    n++
    const key = `${type}|${target}`
    const cell = cells.get(key) ?? cells.set(key, { type, target, rounds: new Set(), rows: [] }).get(key)
    cell.rounds.add(r.round_name)
    cell.rows.push({
      band: j.band, words: c.words, sent_mean: c.sent_mean, vl_avg: c.vl_avg, hard_ratio: c.hard_ratio,
      clauses_per_sent: c.clauses_per_sent, abstract_ratio: c.abstract_ratio,
      judge_abstraction: j.abstraction, judge_inference: j.inference,
    })
  }
  rounds.push({ round: r.round_name, type, target, judged: n })
}

const out = [...cells.values()].sort((a, b) => a.type.localeCompare(b.type) || a.target.localeCompare(b.target)).map((c) => {
  const judgedDist = {}
  for (const r of c.rows) judgedDist[r.band] = (judgedDist[r.band] ?? 0) + 1
  return { type: c.type, target: c.target, rounds: [...c.rounds], judged: judgedDist, ...cellAxes(c.rows, c.target) }
})
const file = path.join(ROOT, 'scripts/source-genre/work/band-fit-axes/band-fit-axes.json')
fs.mkdirSync(path.dirname(file), { recursive: true })
fs.writeFileSync(file, JSON.stringify({ made_by: 'scripts/source-genre/band-fit-axes.mjs', axes: AXES, input: 'scripts/source-order/write-yield.input.json band_rounds', rounds, cells: out }, null, 2) + '\n')
for (const c of out) {
  const strong = Object.entries(c.axes).filter(([, v]) => v.strong).map(([a, v]) => `${a}:${v.dir}(${v.hi} vs ${v.lo})`)
  console.log(`${c.type}|${c.target} n${c.n} hit${c.hit} under${c.under} over${c.over} ${c.side} strong=[${strong.join(' ')}]`)
}
