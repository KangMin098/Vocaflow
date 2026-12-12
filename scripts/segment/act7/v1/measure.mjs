// scripts/segment/act7/v1/measure.mjs — 7막 V1 원고 측정(읽기 전용 · DB 쓰기 없음).
//   node measure.mjs words → words.txt(낱말 배열 리터럴, SQL 에 넣는다)
//   resolved.json([{word,v,base}]) 를 article_coverage_from_words 와 같은 해석으로 SELECT 해 둔 뒤
//   node measure.mjs → texts.json
// 정의는 scripts/segment/low-rung-texts/measure.mjs 와 같다(칸 1 · kid-core 독립 목록 · strict).
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { drafts } from './draft.mjs'

// low-rung-texts/measure.mjs 의 tokenize 와 같다(그 파일은 import 시 측정을 돌려 복사).
const CONTR = { "n't": ['not'], "'s": [], "'re": ['are'], "'m": ['am'], "'ll": ['will'], "'ve": ['have'], "'d": [] }
function tokenize(text) {
  const out = []
  for (const m of text.toLowerCase().replace(/[’]/g, "'").matchAll(/[a-z]+(?:'[a-z]+)?/g)) {
    let w = m[0]
    if (w === "let's") { out.push('let', 'us'); continue }
    if (w === "can't") { out.push('can', 'not'); continue }
    if (w === "won't") { out.push('will', 'not'); continue }
    let extra = []
    for (const [suf, rep] of Object.entries(CONTR)) {
      if (w.endsWith(suf) && w.length > suf.length) { w = w.slice(0, -suf.length); extra = rep; break }
    }
    out.push(w, ...extra)
  }
  return out
}

const here = path.dirname(fileURLToPath(import.meta.url))
const kid = new Set(
  JSON.parse(fs.readFileSync(path.join(here, '../../kid-core/kid-core.candidates.json'), 'utf8')).words.map((w) => w.word),
)
const PRON = new Set(['me', 'my', 'him', 'his', 'her', 'its', 'us', 'our', 'ours', 'them', 'their', 'your', 'yours', 'hers', 'theirs'])

if (process.argv[2] === 'words') {
  const all = [...new Set(drafts.flatMap((d) => tokenize(d.body + ' ' + d.title)))].sort()
  fs.writeFileSync(path.join(here, 'words.txt'), "array['" + all.join("','") + "']")
  console.log(all.length, 'words')
  process.exit(0)
}

// resolved.json 은 v>=2 · 해석 안 됨만 담는다(나머지 낱말은 SELECT 결과 v<=1 — 2026-12-05 측정).
const resolved = new Map(JSON.parse(fs.readFileSync(path.join(here, 'resolved.json'), 'utf8')).map((r) => [r.word, r]))
const out = []
let fail = 0
for (const d of drafts) {
  const g = 1
  const toks = tokenize(d.body)
  let res = 0, known = 0, pron = 0
  const unknown = new Map()
  for (const t of toks) {
    if (PRON.has(t)) { pron++; continue }
    const r = resolved.get(t)
    const inKid = kid.has(t) || (r?.base && kid.has(r.base))
    const v = r ? r.v : 0
    if (v != null) res++
    if (inKid || (v != null && v <= g)) known++
    else unknown.set(t, v == null ? 'unresolved' : `V${v}`)
  }
  const cov = Math.round((1000 * known) / res) / 10
  const strict = Math.round((1000 * known) / (toks.length - pron)) / 10
  const words = d.body.split(/\s+/).filter(Boolean).length
  const pass = cov >= 95 && strict >= 95 && words >= 60 && words <= 120
  if (!pass) fail++
  out.push({
    series: d.series, episode: d.episode, title: d.title, rung: 1, measured_at_v: g, review_applied: d.review_applied === true,
    body: d.body, word_count: words, coverage: cov, coverage_strict: strict,
    unknown_words: Object.fromEntries(unknown), pass,
  })
  console.log(`${pass ? 'OK ' : 'XX '} ${d.series}#${d.episode} ${words}w cov ${cov} strict ${strict}  ${[...unknown].map(([w, v]) => w + ':' + v).join(' ')}`)
}
fs.writeFileSync(path.join(here, 'texts.json'), JSON.stringify({
  generated: '2026-12-05',
  definition: 'Same ruler as scripts/segment/low-rung-texts: coverage = tokens with shared_dictionary v (article_coverage_from_words resolution) <= 1 or in kid-core independent list / resolved tokens; coverage_strict counts unresolved tokens (names) as unknown. Gate: both >= 95, 60-120 words.',
  texts: out,
}, null, 1))
console.log('fail', fail)
