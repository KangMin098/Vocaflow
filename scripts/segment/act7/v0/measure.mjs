// scripts/segment/act7/v0/measure.mjs (low-rung-texts/measure.mjs 와 같은 자 · series·episode 추가)
//
// 낮은 칸 글 원고(draft.mjs)를 자로 잰다 — 읽기 전용(DB 쓰기 없음).
//   1) node measure.mjs words  → 본문 낱말 목록을 words.json 으로 낸다
//   2) words.json 을 article_coverage_from_words 와 같은 해석(표면형 → en_inflection_bases)으로
//      SELECT 해 resolved.json([{word, v, base}]) 으로 저장한다(Supabase MCP execute_sql · README 참조)
//   3) node measure.mjs  → texts.json 을 쓴다
//
// 커버리지 정의: 칸 g 의 커버리지 = (v ≤ g 이거나 kid-core 독립 목록 낱말인 토큰) / 해석된 전체 토큰.
//   사전에 V0 이 없으므로(최저 V1) V0 글은 g=1 로 잰다. strict 는 해석 안 된 토큰(이름 등)을
//   분모에 넣고 모르는 낱말로 센 값이다. 게이트는 둘 다 95% 이상.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { drafts } from './draft.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const kid = new Set(
  JSON.parse(fs.readFileSync(path.join(here, '../../kid-core/kid-core.candidates.json'), 'utf8')).words.map(
    (w) => w.word,
  ),
)

const PRON = new Set(['me', 'my', 'him', 'his', 'her', 'its', 'us', 'our', 'ours', 'them', 'their', 'your', 'yours', 'hers', 'theirs'])
const CONTR ={ "n't": ['not'], "'s": [], "'re": ['are'], "'m": ['am'], "'ll": ['will'], "'ve": ['have'], "'d": [] }
export function tokenize(text) {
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

if (process.argv[2] === 'words') {
  const all = [...new Set(drafts.flatMap((d) => tokenize(d.body + ' ' + d.title)))].sort()
  fs.writeFileSync(path.join(here, 'words.json'), JSON.stringify(all))
  console.log(all.length, 'words')
  process.exit(0)
}

const resolved = new Map(
  JSON.parse(fs.readFileSync(path.join(here, 'resolved.json'), 'utf8')).map((r) => [r.word, r]),
)
const out = []
let fail = 0
for (const d of drafts) {
  const g = Math.max(1, d.rung)
  const toks = tokenize(d.body)
  let res = 0, known = 0
  const unknown = new Map()
  for (const t of toks) {
    // 대명사 굴절형(her·my·them…)은 사전 행이 없어 자의 분모에서 빠진다 — strict 에서도 뺀다.
    if (PRON.has(t)) { toks.pronouns = (toks.pronouns ?? 0) + 1; continue }
    const r = resolved.get(t)
    const inKid = kid.has(t) || (r?.base && kid.has(r.base))
    const v = r?.v ?? null
    if (v != null) res++
    if (inKid || (v != null && v <= g)) known++
    else unknown.set(t, v == null ? 'unresolved' : `V${v}`)
  }
  const cov = Math.round((1000 * known) / res) / 10
  const strict = Math.round((1000 * known) / (toks.length - (toks.pronouns ?? 0))) / 10
  const words = d.body.split(/\s+/).filter(Boolean).length
  const range = { 0: [30, 60], 1: [60, 120], 2: [120, 200] }[d.rung]
  const okLen = words >= range[0] && words <= range[1]
  const pass = cov >= 95 && strict >= 95 && okLen
  if (!pass) fail++
  out.push({
    series: d.series,
    episode: d.episode,
    title: d.title,
    rung: d.rung,
    measured_at_v: g,
    review_applied: d.review_applied === true,
    body: d.body,
    word_count: words,
    coverage: cov,
    coverage_strict: strict,
    unknown_words: Object.fromEntries(unknown),
    pass,
  })
  console.log(`${pass ? 'OK ' : 'XX '} V${d.rung} ${words}w cov ${cov} strict ${strict} ${d.title}  ${[...unknown].map(([w, v]) => w + ':' + v).join(' ')}`)
}
fs.writeFileSync(
  path.join(here, 'texts.json'),
  JSON.stringify(
    {
      generated: '2026-12-05',
      definition:
        'coverage = tokens with shared_dictionary v_level <= rung (V0 measured at V1; resolution = article_coverage_from_words) or in kid-core independent list / resolved tokens; coverage_strict counts unresolved tokens (names) as unknown. Gate: both >= 95.',
      texts: out,
    },
    null,
    1,
  ),
)
console.log('fail', fail)
