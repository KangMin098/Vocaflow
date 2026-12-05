// scripts/segment/act7/v4/measure.mjs
//
// 7막 V4 이어지는 시리즈 원고(series-*.txt)를 DB 자로 잰다 — 읽기 전용(SELECT RPC 만 · DB 쓰기 없음).
//   node --tls-max-v1.2 scripts/segment/act7/v4/measure.mjs
// 낱말 해석: article_coverage_from_words([w],[1]) 를 낱말마다 불러 "처음 100 이 되는 칸" = 그 낱말의 계산 칸
//   (해석 정의가 live 함수와 같다 — 표면형/굴절 기본형 우선 · coverage_calc_v). 결과는 resolved.json 에 캐시.
// 커버리지·strict·대명사 제외·kid-core 독립 목록은 scripts/segment/low-rung-texts/measure.mjs 와 같다. 칸 g=4.
// 원고 형식: "@series <id>" 한 줄, 편마다 "### 제목" 뒤 본문.
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL, fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '../../../..')
const RUNG = 4
const RANGE = [300, 400]

const kid = new Set(
  JSON.parse(fs.readFileSync(path.join(root, 'scripts/segment/kid-core/kid-core.candidates.json'), 'utf8')).words.map((w) => w.word),
)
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
    for (const [suf, rep] of Object.entries(CONTR)) {
      if (w.endsWith(suf) && w.length > suf.length) { w = w.slice(0, -suf.length); extra = rep; break }
    }
    out.push(w, ...extra)
  }
  return out
}

// 원고 읽기
const drafts = []
for (const f of fs.readdirSync(here).filter((f) => /^series-.*\.txt$/.test(f)).sort()) {
  const txt = fs.readFileSync(path.join(here, f), 'utf8').replace(/\r\n/g, '\n')
  const series = txt.match(/^@series\s+(\S+)/m)[1]
  const parts = txt.split(/^### /m).slice(1)
  parts.forEach((p, i) => {
    const nl = p.indexOf('\n')
    drafts.push({ series, episode: i + 1, title: p.slice(0, nl).trim(), body: p.slice(nl + 1).trim() })
  })
}

// 낱말 해석(캐시)
const cacheFile = path.join(here, 'resolved.json')
const cache = new Map(fs.existsSync(cacheFile) ? JSON.parse(fs.readFileSync(cacheFile, 'utf8')).map((r) => [r.word, r.v]) : [])
const need = [...new Set(drafts.flatMap((d) => tokenize(d.body + ' ' + d.title)))].filter((w) => !cache.has(w))
if (need.length) {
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
  const queue = [...need]
  async function worker() {
    while (queue.length) {
      const w = queue.shift()
      const { data, error } = await db.rpc('article_coverage_from_words', { p_words: [w], p_freqs: [1] })
      if (error) throw new Error(`rpc ${w}: ${error.message}`)
      let v = null
      if (data) for (let g = 1; g <= 10; g++) if (Number(data[String(g)]) >= 100) { v = g; break }
      cache.set(w, v)
    }
  }
  await Promise.all(Array.from({ length: 8 }, worker))
  fs.writeFileSync(cacheFile, JSON.stringify([...cache].map(([word, v]) => ({ word, v }))))
  console.log('resolved', need.length, 'new words')
}

const out = []
let fail = 0
for (const d of drafts) {
  const toks = tokenize(d.body)
  let res = 0, known = 0, pron = 0
  const unknown = new Map()
  for (const t of toks) {
    if (PRON.has(t)) { pron++; continue }
    const v = cache.get(t) ?? null
    if (v != null) res++
    if (kid.has(t) || (v != null && v <= RUNG)) known++
    else unknown.set(t, v == null ? 'unresolved' : `V${v}`)
  }
  const cov = Math.round((1000 * known) / res) / 10
  const strict = Math.round((1000 * known) / (toks.length - pron)) / 10
  const words = d.body.split(/\s+/).filter(Boolean).length
  const okLen = words >= RANGE[0] && words <= RANGE[1]
  const pass = cov >= 95 && strict >= 95 && okLen
  if (!pass) fail++
  out.push({ series: d.series, episode: d.episode, title: d.title, rung: RUNG, measured_at_v: RUNG, review_applied: true, body: d.body, word_count: words, coverage: cov, coverage_strict: strict, unknown_words: Object.fromEntries(unknown), pass })
  console.log(`${pass ? 'OK ' : 'XX '} ${d.series}#${d.episode} ${words}w cov ${cov} strict ${strict} ${d.title}  ${[...unknown].map(([w, v]) => w + ':' + v).join(' ')}`)
}
fs.writeFileSync(
  path.join(here, 'texts.json'),
  JSON.stringify({
    generated: '2026-12-05',
    definition: 'coverage = tokens with computed v (live article_coverage_from_words, one word at a time) <= 4 or in kid-core independent list / resolved tokens; coverage_strict counts unresolved tokens (names) as unknown; pronoun inflections excluded. Gate: both >= 95, 300-400 words.',
    texts: out,
  }, null, 1),
)
console.log('texts', out.length, 'fail', fail)
