// scripts/source-genre/band-blind-03-prep.mjs
//
// W7 블라인드 비교 준비(지시판 05:22) — 판정자를 고정하고 기준 지문 조건만 바꾼다.
// 1 · 2회(BAND_BLIND_01)는 판정자가 달라(g-j1~3 / g-j4~6) 보충 효과를 못 가른다 → 같은 판정자 셋이 두 조건을 다 본다(교차).
// 고르는 글(앞 두 회 청크에서 그대로 · 새로 읽지 않음): 경계 hak2↔hak1 만
//   ① 현재 hak2 · position low 8편(두 회 모두 hak1 3 · 한 회만 hak1 3 · 두 회 모두 hak2 2)
//   ② 대조 — 현재 hak1 · position high 4편(두 회 모두 hak1)
// 조건 A = ANCHORS21 만 · 조건 B = ANCHORS21 + band-anchors-s01(보충 8편). 12편을 반으로 나눠(각 반에 ① 4 · ② 2)
//   판정자마다 한 반은 A, 다른 반은 B 로 — 판정자 3명 × 2청크(A 반 · B 반) · 같은 글을 같은 판정자가 두 번 보지 않는다.
//   배치: j1 = A(반1)+B(반2) · j2 = A(반2)+B(반1) · j3 = A(반1)+B(반2) → 글마다 A 2판정 이하 · B 1판정 이상.
// 현재 띠는 answer-key.json 에만. DB 는 읽지도 쓰지도 않는다. 폴더가 있으면 멈춘다. 판정자 배정 · 실행은 하지 않는다(준비만).
//
// 실행: node D:/workspace/projects/vocaflow/worktrees/Vocaflow-source-admin/scripts/source-genre/band-blind-03-prep.mjs

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const W = path.join(HERE, 'work')
const OUT = path.join(W, 'band-blind-03')
if (fs.existsSync(OUT)) { console.error(`이미 있음: ${OUT}`); process.exit(2) }

const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'))
const runs = ['band-blind-01', 'band-blind-02']
const key = runs.map((r) => readJson(path.join(W, r, 'answer-key.json')).items)
const verdict = runs.map((r) => {
  const m = {}
  for (const f of fs.readdirSync(path.join(W, r)).filter((x) => /^chunk-\d+\.out\.json$/.test(x))) {
    const o = readJson(path.join(W, r, f))
    for (const i of o.items ?? o) m[i.id] = i.band
  }
  return m
})
const text = {}
let base = null
for (const f of fs.readdirSync(path.join(W, 'band-blind-02')).filter((x) => /^chunk-\d+\.json$/.test(x))) {
  const c = readJson(path.join(W, 'band-blind-02', f))
  base ??= c
  for (const i of c.items) text[i.id] = i
}

const picks = []
key[1].forEach((k, n) => {
  if (k.edge !== 'hak2-hak1') return
  const v = [verdict[0][key[0][n].id], verdict[1][k.id]]
  const low = v.filter((b) => b === 'hak1').length
  if (k.band === 'hak2' && k.position === 'low') picks.push({ k, v, group: low === 2 ? 'hak2low-both-hak1' : low === 1 ? 'hak2low-one-hak1' : 'hak2low-stable' })
  else if (k.band === 'hak1' && k.position === 'high' && low === 2) picks.push({ k, v, group: 'hak1high-control' })
})
const low = picks.filter((p) => p.group !== 'hak1high-control')
const ctl = picks.filter((p) => p.group === 'hak1high-control').slice(0, 4)
if (low.length !== 8 || ctl.length !== 4) { console.error(JSON.stringify({ low: low.length, ctl: ctl.length })); process.exit(3) }
// 반 나누기 — 묶음마다 번갈아
const half = [[], []]
let t = 0
for (const g of ['hak2low-both-hak1', 'hak2low-one-hak1', 'hak2low-stable', 'hak1high-control']) for (const p of [...low, ...ctl].filter((x) => x.group === g)) half[t++ % 2].push(p)

const s01 = path.join(HERE, 'band-anchors-s01.json')
const crit = (withS01) => ({ ...base.criteria, ...(withS01 ? { supplement_anchors_file: s01, supplement_note: '보충 기준 지문(고2 아래 끝 · 중3) — ANCHORS21 과 함께 견준다' } : {}) })
const plan = [['j1', 0, 1], ['j2', 1, 0], ['j3', 0, 1]]
fs.mkdirSync(OUT, { recursive: true })
const answer = []
let n = 0
for (const [judge, aHalf, bHalf] of plan) {
  for (const [cond, h] of [['A', aHalf], ['B', bHalf]]) {
    n++
    const id = (i) => `band-blind-03-${String(n).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`
    const items = half[h].map((p, i) => ({ ...text[p.k.id], id: id(i) }))
    half[h].forEach((p, i) => answer.push({ id: id(i), key: p.k.key, judge, cond, half: h + 1, group: p.group, band: p.k.band, position: p.k.position, prior: p.v }))
    fs.writeFileSync(path.join(OUT, `chunk-${String(n).padStart(2, '0')}.json`), JSON.stringify({
      run: 'band-blind-03', chunk: n, kind: base.kind, judge_slot: judge, condition: cond, criteria: crit(cond === 'B'),
      rules: [...base.rules, '같은 판정자가 이 run 의 두 청크를 차례로 판정한다 — 앞 청크 판정을 뒤 청크에 옮기지 않는다.'], items, from: 'band-blind-02',
    }, null, 1) + '\n')
  }
}
fs.writeFileSync(path.join(OUT, 'answer-key.json'), JSON.stringify({ run: 'band-blind-03', note: '판정자에게 주지 않는다', design: '판정자 고정 · 조건 교차(A=ANCHORS21 · B=+s01)', items: answer }, null, 1) + '\n')
console.log(JSON.stringify({ chunks: n, items: picks.length, half: half.map((h) => h.length), groups: Object.fromEntries(['hak2low-both-hak1', 'hak2low-one-hak1', 'hak2low-stable', 'hak1high-control'].map((g) => [g, [...low, ...ctl].filter((p) => p.group === g).length])) }))
