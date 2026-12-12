// scripts/segment/act8/measure.mjs
//
// 8막 견적 — csat_korean 표본 20편의 원문·다시 쓴 글을 DB 자로 잰다. 읽기 전용(SELECT · RPC 조회만, DB 쓰기 없음).
//   NODE_OPTIONS=--tls-max-v1.2 node_modules/.bin/tsx scripts/segment/act8/measure.mjs          # 원문 받기(없을 때) + 원문·다시 쓴 글 측정
// 측정: 본문 토큰(소문자 · 축약 분리) 빈도 → article_coverage_from_words(words, freqs) 를 글 통째로 한 번 부름
//   (live 함수 · 굴절 기본형 우선) → readable = 처음 95% 이상인 칸(readable_from_cov(…,95) 와 같은 규칙).
// 합격: readable ≤ target+1 (O5 · RUNG_TOLERANCE 1). 막는 낱말은 낱말별 RPC 로 계산 칸 > target+1 인 것.
// 입력: samples/ids.json · 다시 쓴 글 samples/<id8>.rewrite.txt (첫 줄 "# 제목").
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL, fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '../../..')
const sdir = path.join(here, 'samples')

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

const CONTR = { "n't": ['not'], "'s": [], "'re": ['are'], "'m": ['am'], "'ll": ['will'], "'ve": ['have'], "'d": [] }
function tokenize(text) {
  const out = []
  for (const m of text.toLowerCase().replace(/[’]/g, "'").matchAll(/[a-z]+(?:'[a-z]+)?/g)) {
    let w = m[0]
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
const readable = (cov) => { for (let g = 1; g <= 10; g++) if (Number(cov?.[String(g)]) >= 95) return g; return null }

const { extractBookLemmas } = await import(pathToFileURL(path.join(root, 'packages/library-pipeline/src/analyze/extract-lemmas.ts')).href)
async function measure(body) {
  // 재분석과 같은 낱말 추출(extractBookLemmas · 기능어 제외) — 저장 readable_from_v 재현용
  const freq = new Map(extractBookLemmas([{ chapter_idx: 1, content: body, word_count: 0, paragraph_offsets: [0], sentence_offsets: [0] }]).bookFrequency)
  // 사전에 없는 낱말은 재분석이 어휘 행을 만들지 않는다(lookupAndEnrich skipLlm) → 빼고 잰다
  await blockers(freq, 99)
  for (const w of [...freq.keys()]) if (wordCache.get(w) == null) freq.delete(w)
  const { data, error } = await db.rpc('article_coverage_from_words', { p_words: [...freq.keys()], p_freqs: [...freq.values()] })
  if (error) throw new Error(error.message)
  return { cov: data, rv: readable(data), freq }
}
const wordCache = new Map()
async function blockers(freq, limit) {
  const out = []
  for (const w of freq.keys()) {
    if (!wordCache.has(w)) {
      const { data, error } = await db.rpc('article_coverage_from_words', { p_words: [w], p_freqs: [1] })
      if (error) throw new Error(error.message)
      let v = null
      if (data) for (let g = 1; g <= 10; g++) if (Number(data[String(g)]) >= 100) { v = g; break }
      wordCache.set(w, v)
    }
    const v = wordCache.get(w)
    if (v != null && v > limit) out.push(`${w}(${v})`)
  }
  return out
}

const ids = JSON.parse(fs.readFileSync(path.join(sdir, 'ids.json'), 'utf8'))
const origFile = path.join(sdir, 'originals.json')
let originals = fs.existsSync(origFile) ? JSON.parse(fs.readFileSync(origFile, 'utf8')) : null
if (!originals) {
  const { data, error } = await db.from('library_articles').select('id, title, content, content_hash, word_count, readable_from_v, lexical_coverage, composed_spec').in('id', ids)
  if (error) throw error
  originals = ids.map((id) => {
    const r = data.find((x) => x.id === id)
    return { id, title: r.title, target: Number(r.composed_spec.target_v_level), db_rv: r.readable_from_v, content_hash: r.content_hash, word_count: r.word_count, content: r.content }
  })
  fs.writeFileSync(origFile, JSON.stringify(originals, null, 1))
}

const rows = []
for (const o of originals) {
  const id8 = o.id.slice(0, 8)
  const lim = o.target + 1
  const m0 = await measure(o.content)
  const rf = path.join(sdir, `${id8}.rewrite.txt`)
  let r = null
  if (fs.existsSync(rf)) {
    const body = fs.readFileSync(rf, 'utf8').replace(/\r\n/g, '\n').replace(/^# .*\n/, '').trim()
    const m1 = await measure(body)
    r = { words: body.split(/\s+/).filter(Boolean).length, rv: m1.rv, cov_at_limit: m1.cov?.[String(lim)], blockers: await blockers(m1.freq, lim) }
  }
  const ob = await blockers(m0.freq, lim)
  rows.push({ orig_blockers: ob, id: o.id, title: o.title, target: o.target, db_rv: o.db_rv, local_rv: m0.rv, orig_cov_at_limit: m0.cov?.[String(lim)], orig_words: o.word_count, rewrite: r, pass: r ? r.rv != null && r.rv <= lim : null })
  if (process.argv.includes('--orig')) console.log('   orig>', ob.join(' '))
  console.log(`${id8} t${o.target} db${o.db_rv} local${m0.rv} (${m0.cov?.[String(lim)]}@V${lim})` + (r ? ` → rv ${r.rv} ${r.cov_at_limit}@V${lim} ${r.words}w ${r.rv != null && r.rv <= lim ? 'PASS' : 'FAIL'} ${r.blockers.join(' ')}` : ''))
}
fs.writeFileSync(path.join(sdir, 'measure.json'), JSON.stringify({ generated: '2026-12-05', rows }, null, 1))
