// scripts/csat/inquiry-republish-fixed.mjs
//
// **탐구 자료를 고친 뒤(검수 통과) 공개 정본과 비교 쌍 결속을 맞춘다.** (트랙 A · 2026-11-22)
// 원문 입력 청크(gitignore)가 없는 환경에서는 `inquiry-drain-build.mjs` 를 돌릴 수 없다 — 빌드가 내는 것과 같은 꼴로
// 대상 문항의 공개 레코드만 v3 작성 결과로 바꾼다(빌드 121~129행과 같은 칸 · sentence_count 는 기존 값 유지).
// 조건: 대상 v3 레코드의 현재 contentHash 에 묶인 독립 pass 가 있어야 한다(없으면 멈춘다).
// 비교 쌍: 그 문항 쪽 inquiry_hash 가 새 해시와 다르면 바꾸고, 바꾸기 전 쌍 해시에 묶인 pass 를 새 쌍 해시로 승계한다
//   (쌍의 대응 · 서술은 한 글자도 바뀌지 않고 한쪽 탐구 해시만 바뀜 — inquiry-rebind-renumber 와 같은 근거).
//   node scripts/csat/inquiry-republish-fixed.mjs --ids 2018#29,M2209#30 [--write]
import fs from 'node:fs'
import path from 'node:path'

import { PAIR_CRITERIA_VERSION, contentHash, pairContentHash } from './lib-inquiry-review.mjs'

const ai = process.argv.indexOf('--ids')
const IDS = ai > 0 ? process.argv[ai + 1].split(',') : []
const WRITE = process.argv.includes('--write')
const STAMP = '20261122'
if (!IDS.length) throw new Error('--ids 가 필요하다')

const IDIR = path.resolve('scripts/csat/inquiry-drain')
const CDIR = path.resolve('scripts/csat/compare-drain')
const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'))

const verdicts = []
for (const f of fs.readdirSync(IDIR).filter((x) => /^review-.*\.json$/.test(x))) {
  const j = readJson(path.join(IDIR, f))
  for (const v of j.verdicts ?? []) verdicts.push({ ...v, reviewer: j.reviewer, file: f })
}
// 대상의 v3 레코드(마지막 chunk-v3 파일이 이긴다 — 빌드와 같은 순서)
const v3 = new Map()
for (const f of fs.readdirSync(IDIR).filter((x) => /^chunk-v3-\d+\.out\.json$/.test(x)).sort()) {
  for (const r of readJson(path.join(IDIR, f)).items ?? []) if (IDS.includes(r.id) && r.status === 'ok') v3.set(r.id, r)
}
const PUB = path.resolve('apps/web/src/lib/csat/inquiry-data.json')
const pubDoc = readJson(PUB)
const newHash = new Map()
for (const id of IDS) {
  const r = v3.get(id)
  if (!r) throw new Error(`${id}: v3 레코드 없음`)
  const h = contentHash(r)
  const pass = verdicts.filter((v) => v.id === id && v.content_hash === h)
  if (!pass.length || pass.some((v) => v.verdict !== 'pass')) throw new Error(`${id}: 현재 해시 ${h} 에 묶인 독립 pass 가 없다`)
  const old = pubDoc.items[id]
  if (!old?.v3) throw new Error(`${id}: 공개 레코드에 v3 가 없다`)
  pubDoc.items[id] = {
    analysis_version: r.analysis_version,
    review: 'verified',
    distractors: r.distractors
      .map((d) => ({ n: d.n, truth: d.truth, operation: d.operation, preserved: d.preserved ?? [], altered: d.altered ?? [], note: d.note }))
      .sort((a, b) => a.n - b.n),
    principle: r.principle ? { statement: r.principle.statement, when_applies: r.principle.when_applies, when_not: r.principle.when_not } : null,
    v3: { sentence_count: old.v3.sentence_count, ...r.v3 },
  }
  newHash.set(id, h)
  console.log(`${id}: 공개 레코드 ← v3(분석 판본 ${r.analysis_version} · 해시 ${h} · 판정 ${pass.map((v) => v.reviewer).join(',')})`)
}

const pairVerdicts = []
for (const f of fs.readdirSync(CDIR).filter((x) => /^review-v3p-[\w-]+\.json$/.test(x))) {
  const r = readJson(path.join(CDIR, f))
  for (const v of r.verdicts ?? []) pairVerdicts.push({ ...v, reviewer: v.reviewer ?? r.reviewer, criteria: v.criteria ?? r.criteria })
}
const carried = []
const touched = []
for (const f of fs.readdirSync(CDIR).filter((x) => /^chunk-v3p-\d+\.out\.json$/.test(x)).sort()) {
  const file = path.join(CDIR, f)
  const raw = fs.readFileSync(file, 'utf8')
  let next = raw
  for (const p of readJson(file).pairs ?? []) {
    const sides = ['left', 'right'].filter((k) => newHash.has(p[k]?.id) && p[k].inquiry_hash !== newHash.get(p[k].id))
    if (!sides.length) continue
    const oldPH = pairContentHash(p)
    const prior = pairVerdicts.find((v) => v.pair_id === p.pair_id && v.content_hash === oldPH && v.verdict === 'pass' && v.criteria === PAIR_CRITERIA_VERSION)
    const bumped = structuredClone(p)
    for (const k of sides) {
      bumped[k].inquiry_hash = newHash.get(p[k].id)
      const from = `"inquiry_hash": "${p[k].inquiry_hash}"`
      if (next.split(from).length < 2 && !next.includes(`"inquiry_hash": "${bumped[k].inquiry_hash}"`)) throw new Error(`${f}: ${p.pair_id} 의 inquiry_hash 자리를 못 찾았다`)
      next = next.split(from).join(`"inquiry_hash": "${bumped[k].inquiry_hash}"`)
    }
    const newPH = pairContentHash(bumped)
    console.log(`쌍 ${p.pair_id}: ${oldPH} → ${newPH} · 이전 pass ${prior ? prior.reviewer : '없음'}`)
    if (prior) carried.push({ pair_id: p.pair_id, verdict: 'pass', content_hash: newPH, criteria: PAIR_CRITERIA_VERSION, why: `쌍 대응 · 서술 동일 · 한쪽 탐구 레코드 고침(독립 재검수 통과)으로 inquiry_hash 만 바뀜 · ${prior.reviewer} 의 pass(${oldPH}) 승계` })
  }
  if (next !== raw) { touched.push(f); if (WRITE) fs.writeFileSync(file, next) }
}
console.log(`공개 레코드 ${newHash.size} · 쌍 파일 ${touched.length} · 승계 ${carried.length}${WRITE ? '' : ' (예행 — 쓰지 않음)'}`)
if (WRITE) {
  fs.writeFileSync(PUB, JSON.stringify(pubDoc, null, 1) + '\n')
  if (carried.length) {
    // 같은 날 앞선 승계를 덮지 않는다 — 기존 판정에 더한다(같은 쌍 · 같은 해시는 한 번)
    const cf = path.join(CDIR, `review-v3p-carry-${STAMP}.json`)
    const prev = fs.existsSync(cf) ? readJson(cf).verdicts : []
    const seen = new Set(prev.map((v) => `${v.pair_id}|${v.content_hash}`))
    fs.writeFileSync(cf, JSON.stringify({ reviewer: `rv-v3p-carry-${STAMP}`, criteria: PAIR_CRITERIA_VERSION, verdicts: [...prev, ...carried.filter((v) => !seen.has(`${v.pair_id}|${v.content_hash}`))] }, null, 1) + '\n')
  }
}
