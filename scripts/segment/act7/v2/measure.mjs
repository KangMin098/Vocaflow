// scripts/segment/act7/v2/measure.mjs — 7막 V2 원고를 DB 자로 잰다(읽기 전용 · SELECT/STABLE RPC 만).
//   node --tls-max-v1.2 scripts/segment/act7/v2/measure.mjs
// 낱말별 칸 = article_coverage_from_words([w],[1]) 가 100 이 되는 최소 g(그 자의 계산 칸 · 굴절 기본형 포함).
// 정의·토큰화·게이트는 scripts/segment/low-rung-texts/measure.mjs 와 같다(kid-core 독립 목록 포함 · strict 는 이름을 모르는 낱말로).
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { drafts } from './draft.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '../../../..')
for (const f of ['apps/web/.env.local', '.env.local']) {
  try {
    for (const line of fs.readFileSync(path.join(root, f), 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim().replace(/^["']|["']$/g, '')
    }
  } catch {}
}
const { createClient } = await import(pathToFileURL(path.join(root, 'node_modules/@supabase/supabase-js/dist/index.mjs')).href)
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

const kid = new Set(JSON.parse(fs.readFileSync(path.join(root, 'scripts/segment/kid-core/kid-core.candidates.json'), 'utf8')).words.map((w) => w.word))
const PRON = new Set(['me', 'my', 'him', 'his', 'her', 'its', 'us', 'our', 'ours', 'them', 'their', 'your', 'yours', 'hers', 'theirs'])
const CONTR = { "n't": ['not'], "'s": [], "'re": ['are'], "'m": ['am'], "'ll": ['will'], "'ve": ['have'], "'d": [] }
function tokenize(text) {
  const out = []
  for (const m of text.toLowerCase().replace(/[’]/g, "'").matchAll(/[a-z]+(?:'[a-z]+)?/g)) {
    let w = m[0]
    if (w === "let's") { out.push('let', 'us'); continue }
    if (w === "can't") { out.push('can', 'not'); continue }
    if (w === "won't") { out.push('will', 'not'); continue }
    let extra = []
    for (const [suf, rep] of Object.entries(CONTR)) if (w.endsWith(suf) && w.length > suf.length) { w = w.slice(0, -suf.length); extra = rep; break }
    out.push(w, ...extra)
  }
  return out
}

const cacheFile = path.join(here, 'resolved.json')
const cache = new Map(fs.existsSync(cacheFile) ? JSON.parse(fs.readFileSync(cacheFile, 'utf8')).map((r) => [r.word, r.v]) : [])
const need = [...new Set(drafts.flatMap((d) => tokenize(d.body)))].filter((w) => !cache.has(w) && !PRON.has(w))
for (let i = 0; i < need.length; i += 16) {
  await Promise.all(need.slice(i, i + 16).map(async (w) => {
    const { data, error } = await db.rpc('article_coverage_from_words', { p_words: [w], p_freqs: [1] })
    if (error) throw new Error(w + ': ' + error.message)
    let v = null
    if (data) { v = 11; for (let g = 10; g >= 1; g--) if (Number(data[String(g)]) >= 100) v = g }
    cache.set(w, v)
  }))
}
fs.writeFileSync(cacheFile, JSON.stringify([...cache].map(([word, v]) => ({ word, v }))))

const out = []
let fail = 0
const G = 2
for (const d of drafts) {
  const toks = tokenize(d.body)
  let res = 0, known = 0, pron = 0
  const unknown = new Map()
  for (const t of toks) {
    if (PRON.has(t)) { pron++; continue }
    const v = cache.get(t)
    if (v != null) res++
    if (kid.has(t) || (v != null && v <= G)) known++
    else unknown.set(t, v == null ? 'unresolved' : `V${v}`)
  }
  const cov = Math.round((1000 * known) / res) / 10
  const strict = Math.round((1000 * known) / (toks.length - pron)) / 10
  const words = d.body.split(/\s+/).filter(Boolean).length
  const pass = cov >= 95 && strict >= 95 && words >= 120 && words <= 200
  if (!pass) fail++
  out.push({ series: d.series, episode: d.episode, title: d.title, rung: 2, measured_at_v: G, review_applied: true, body: d.body, word_count: words, coverage: cov, coverage_strict: strict, unknown_words: Object.fromEntries(unknown), pass })
  console.log(`${pass ? 'OK ' : 'XX '} ${d.series}#${d.episode} ${words}w cov ${cov} strict ${strict} ${d.title}  ${[...unknown].map(([w, v]) => w + ':' + v).join(' ')}`)
}
fs.writeFileSync(path.join(here, 'texts.json'), JSON.stringify({
  generated: '2026-12-05',
  definition: 'coverage = tokens with DB ruler computed rung (article_coverage_from_words per word, incl. inflection base) <= 2 or in kid-core independent list / resolved tokens; coverage_strict counts unresolved tokens (names) as unknown. Pronoun inflections excluded. Gate: both >= 95 and 120-200 words.',
  texts: out,
}, null, 1))
console.log('fail', fail)
