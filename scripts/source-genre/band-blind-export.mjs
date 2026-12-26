// scripts/source-genre/band-blind-export.mjs
//
// W7 준비(지시판 03:18 ③) — 띠 경계 블라인드 재판정 청크. 이미 잣대 2.1 로 띠 판정된 글 중 경계에 가까운 것을 골라 현재 띠를 감춘 청크로 낸다.
//   경계 ① hak1↔below: hak1 · position low(아래 끝) 와 below · below_est 중3(위 끝) — 반반
//   경계 ② hak2↔hak1: hak2 · position low 와 hak1 · position high — 반반
// 판정 기준은 다시 쓰지 않는다 — G 의 _g/census/tools/census-band-judge21.mjs systemPrompt(잣대 2.1) · 기준 지문 ANCHORS21.json 을 가리킨다.
// 기준 지문은 기출이라 청크에 본문을 넣지 않는다(경로 · unit id 만). 판정할 글은 본문 전체를 넣는다(G 의 candidateSpans 로 읽음 · G 도구는 import 만).
// 현재 띠는 answer-key.json 에 따로 둔다(판정자에게 주지 않는다). 기출 글(key exam|…)은 고르지 않는다. DB 를 읽지도 쓰지도 않는다. 폴더가 있으면 멈춘다.
//
// 실행(cwd = D:/workspace/projects/vocaflow/main):
//   pnpm dlx tsx D:/workspace/projects/vocaflow/worktrees/Vocaflow-source-admin/scripts/source-genre/band-blind-export.mjs [--run band-blind-01] [--per 15] [--size 10]

import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const G = (process.env.G_CENSUS_DIR ?? 'D:/workspace/projects/vocaflow/materials/vocaflow-csat-redesign-20261114/_g/census').replace(/\\/g, '/')
const EB = `${G}/out/exam-band`
const { candidateSpans } = await import(`file:///${G}/tools/census-band-place.mjs`)

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const argOf = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d }
const run = argOf('run', 'band-blind-01')
const per = Number(argOf('per', '15'))
const size = Number(argOf('size', '10'))
const dir = path.join(ROOT, 'scripts/source-genre/work', run)
if (fs.existsSync(dir)) { console.error(`있음(덮지 않음): ${dir}`); process.exit(2) }

// 보충 기준 지문(S · band-anchors-s01.json) — 있으면 청크 criteria 에 함께 가리킨다(본문 없음 · unit · sha 만)
const SUPP = argOf('supplement', path.join(ROOT, 'scripts/source-genre/band-anchors-s01.json'))
const supp = fs.existsSync(SUPP) ? JSON.parse(fs.readFileSync(SUPP, 'utf8')) : null
const criteriaOf = (anchorRef) => ({
  rubric: `${G}/tools/census-band-judge21.mjs — systemPrompt(anchors, texts) · 잣대 2.1(띠 below · hak1 · hak2 · top · above · position low/mid/high · below_est · 네 축 1~5 · reason_ko)`,
  anchors_file: `${EB}/ANCHORS21.json`,
  anchor_texts: `${EB}/exam-passages.json (unit 으로 찾음 · 기출 원문 — 이 PC 밖으로 보내지 않는다)`,
  anchors: anchorRef,
  ...(supp ? {
    supplement_file: SUPP.replace(/\\/g, '/'),
    supplement_note: '보충 기준(ANCHORS21 에 더함): hak2 아래 끝(position low) · below 띠 중3 — 본문은 unit 으로 찾는다(기출 = exam-passages.json · 비기출 = G candidateSpans 의 그 무리). 각 basis 에 고른 근거.',
    supplement: Object.fromEntries(Object.entries(supp.bands).map(([b, v]) => [b, v.anchors.map((a) => ({ unit: a.unit, sha256: a.passage_sha256, type: a.type }))])),
  } : {}),
})

// --from <run>: 같은 글 · 같은 id · 같은 answer-key 로 청크만 다시 낸다(기준 지문 보강 뒤 재판정용)
const from = argOf('from', null)
if (from) {
  const src = path.join(ROOT, 'scripts/source-genre/work', from)
  const anchorsNow = JSON.parse(fs.readFileSync(`${EB}/ANCHORS21.json`, 'utf8')).bands
  const anchorRef = Object.fromEntries(Object.entries(anchorsNow).map(([b, v]) => [b, { anchors: v.anchors.map((a) => a.unit), tests: v.tests.length }]))
  fs.mkdirSync(dir, { recursive: true })
  const files = fs.readdirSync(src).filter((f) => /^chunk-\d+\.json$/.test(f)).sort()
  let n = 0
  for (const f of files) {
    const c = JSON.parse(fs.readFileSync(path.join(src, f), 'utf8'))
    n += c.items.length
    fs.writeFileSync(path.join(dir, f), JSON.stringify({ ...c, run, from, criteria: criteriaOf(anchorRef), items: c.items }, null, 1) + '\n')
  }
  const key = JSON.parse(fs.readFileSync(path.join(src, 'answer-key.json'), 'utf8'))
  fs.writeFileSync(path.join(dir, 'answer-key.json'), JSON.stringify({ ...key, run, from }, null, 1) + '\n')
  console.log(JSON.stringify({ run, from, dir: path.relative(ROOT, dir), chunks: files.length, items: n, supplement: supp ? Object.fromEntries(Object.entries(supp.bands).map(([b, v]) => [b, v.anchors.length])) : null }))
  process.exit(0)
}

const nd = (f) => fs.readFileSync(f, 'utf8').split(/\r?\n/).filter(Boolean).map((l) => JSON.parse(l))
const judged = new Map()
for (const f of fs.readdirSync(EB).filter((n) => /^v21-judge-.*\.ndjson$/.test(n)).sort()) for (const j of nd(path.join(EB, f))) if (!judged.has(j.key) && !j.key.startsWith('exam|')) judged.set(j.key, j)
const h = (s) => crypto.createHash('sha256').update(s).digest('hex')

const SIDES = {
  'hak1-below': [{ band: 'hak1', test: (j) => j.position === 'low' }, { band: 'below', test: (j) => j.below_est === '중3' }],
  'hak2-hak1': [{ band: 'hak2', test: (j) => j.position === 'low' }, { band: 'hak1', test: (j) => j.position === 'high' }],
}
// 후보 → 본문이 읽히는 것만(무리별로 candidateSpans) — 무리 · 글 겹침 없이, 해시 순(재현 가능)
const pool = {}
for (const [edge, sides] of Object.entries(SIDES)) for (const s of sides) pool[`${edge}|${s.band}`] = [...judged.values()].filter((j) => j.band === s.band && s.test(j)).sort((a, b) => h(a.key).localeCompare(h(b.key)))
const want = new Set(Object.values(pool).flat().map((j) => j.key.split('|')[0]))
const text = new Map()
for (const g of want) { try { for (const c of candidateSpans({ groups: [g] })) { const k = `${c.group}|${c.article_id}|${c.span_index}`; if (judged.has(k) && c.text) text.set(k, c.text) } } catch { /* 그 무리 입력을 못 읽으면 건너뜀 */ } }

const picked = [], usedArticles = new Set()
for (const [edge, sides] of Object.entries(SIDES)) sides.forEach((s, si) => {
  const need = si === 0 ? Math.ceil(per / 2) : Math.floor(per / 2)
  let n = 0
  const perGroup = {}
  for (const j of pool[`${edge}|${s.band}`]) {
    if (n >= need) break
    const [g, a] = j.key.split('|')
    if (!text.has(j.key) || usedArticles.has(a) || (perGroup[g] ?? 0) >= 3) continue
    usedArticles.add(a); perGroup[g] = (perGroup[g] ?? 0) + 1; n++
    picked.push({ edge, j })
  }
})
picked.sort((a, b) => h(`${run}|${a.j.key}`).localeCompare(h(`${run}|${b.j.key}`))) // 경계 · 띠가 청크 순서로 드러나지 않게 섞음

const anchors = JSON.parse(fs.readFileSync(`${EB}/ANCHORS21.json`, 'utf8')).bands
const anchorRef = Object.fromEntries(Object.entries(anchors).map(([b, v]) => [b, { anchors: v.anchors.map((a) => a.unit), tests: v.tests.length }]))
fs.mkdirSync(dir, { recursive: true })
const key = []
for (let c = 0; c * size < picked.length; c++) {
  const items = picked.slice(c * size, (c + 1) * size).map(({ edge, j }, i) => {
    const id = `${run}-${String(c + 1).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`
    key.push({ id, key: j.key, edge, band: j.band, position: j.position, below_est: j.below_est, as_type: j.as_type })
    return { id, text: text.get(j.key) }
  })
  fs.writeFileSync(path.join(dir, `chunk-${String(c + 1).padStart(2, '0')}.json`), JSON.stringify({
    run, chunk: c + 1, kind: 'band_blind_rejudge',
    criteria: criteriaOf(anchorRef),
    rules: ['판정 기준은 criteria.rubric 의 잣대 2.1 을 그대로 따른다(여기서 다시 쓰지 않음).', '이 글들의 이전 띠는 감췄다 — 기준 지문과 견줘 처음부터 판정한다.', '출력: chunk-NN.out.json { items: [{ id, band, position, below_est, abstraction, syntax, vocab, inference, reason_ko }] } — 잣대 2.1 출력과 같은 칸.'],
    items,
  }, null, 1) + '\n')
}
fs.writeFileSync(path.join(dir, 'answer-key.json'), JSON.stringify({ run, note: '판정자에게 주지 않는다 — 블라인드 재판정 뒤 대조용', items: key }, null, 1) + '\n')
const by = {}
for (const k of key) by[`${k.edge}|${k.band}`] = (by[`${k.edge}|${k.band}`] ?? 0) + 1
console.log(JSON.stringify({ run, dir: path.relative(ROOT, dir), anchors: Object.fromEntries(Object.entries(anchorRef).map(([b, v]) => [b, v.anchors.length])), picked: picked.length, chunks: Math.ceil(picked.length / size), by, pool: Object.fromEntries(Object.entries(pool).map(([k, v]) => [k, v.length])) }))
