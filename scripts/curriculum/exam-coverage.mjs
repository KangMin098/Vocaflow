// scripts/curriculum/exam-coverage.mjs — 시험 요구선 재현(읽기 전용). 저장소 루트를 cwd 로:
//   node --tls-max-v1.2 scripts/curriculum/exam-coverage.mjs > <dir>/exam-coverage.out.json
// 자 A: 기능어 포함 모든 영어 토큰(원문 그대로, 축약형 분해). 자 B: 같은 토큰에서 FUNCTION_WORDS(story/measure-lexicon.ts) 제외.
// 자 C: 앱 tokenizeText(불용어 65개·비어휘 제외) = scripts/csat/vocab-load.mjs 와 같은 자.
// 표면형 → V-Level 은 RPC textfit_resolve_levels(= resolve_dict_headword: 비archived 표제어 + inflected_forms + 규칙 굴절).
// 분모 두 가지: all(못 찾은 토큰도 분모, 어떤 칸에서도 안 알려진 것으로 침) / resolved(찾은 토큰만 분모, vocab-load 방식).
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

for (const f of ['apps/web/.env.local', '.env.local']) {
  try {
    for (const line of fs.readFileSync(path.resolve(f), 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim().replace(/^["']|["']$/g, '')
    }
  } catch {}
}
const { createClient } = await import(pathToFileURL(path.resolve('node_modules/@supabase/supabase-js/dist/index.mjs')).href)
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const { tokenizeText } = await import(pathToFileURL(path.resolve('apps/web/src/lib/text-extract/tokenize.ts')).href)
const _src = fs.readFileSync(path.resolve("packages/library-pipeline/src/story/measure-lexicon.ts"), "utf8")
const _body = _src.match(/words: \(([\s\S]*?)\)\.split/)[1]
const FUNCTION_WORDS = new Set(Function("return (" + _body + ")")().split(" "))

const IRREG = { "won't": 'will', "can't": 'can', "shan't": 'shall', "ain't": 'be', "let's": 'let' }
function rawTokens(text) {
  const out = []
  for (let w of String(text).toLowerCase().replace(/[’‘]/g, "'").match(/[a-z]+(?:'[a-z]+)*/g) ?? []) {
    if (IRREG[w]) { out.push(IRREG[w]); continue }
    w = w.replace(/n't$/, '').replace(/'(s|re|ve|ll|d|m)$/, '')
    if (w.length >= 1) out.push(w)
  }
  return out
}

const rows = []
for (let cursor = null; ;) {
  let q = db.from('csat_items').select('id, exam_id, no, in_scope, passage').not('passage', 'is', null).order('id', { ascending: true }).limit(500)
  if (cursor !== null) q = q.gt('id', cursor)
  const { data, error } = await q
  if (error) throw error
  rows.push(...data)
  if (data.length < 500) break
  cursor = data[data.length - 1].id
}
const exams = new Map()
{
  const { data, error } = await db.from('csat_exams').select('id, kind, grade')
  if (error) throw error
  for (const e of data) exams.set(e.id, e)
}

const surfaces = new Set()
const items = rows.filter((r) => r.passage.trim()).map((r) => {
  const ex = exams.get(r.exam_id)
  const raw = new Map()
  for (const t of rawTokens(r.passage)) raw.set(t, (raw.get(t) ?? 0) + 1)
  const app = tokenizeText(r.passage).counts
  for (const t of raw.keys()) surfaces.add(t)
  for (const t of Object.keys(app)) surfaces.add(t.toLowerCase())
  return { kind: ex?.kind, grade: ex?.grade, scope: r.in_scope && r.no >= 18 ? 'read' : 'other', raw, app }
})

const level = new Map()
const list = [...surfaces]
for (let i = 0; i < list.length; i += 800) {
  const { data, error } = await db.rpc('textfit_resolve_levels', { p_words: list.slice(i, i + 800) })
  if (error) throw error
  if (data.length >= 1000) throw new Error('1000행 상한')
  for (const r of data) if (Number.isInteger(r.v_level)) level.set(r.surface, r.v_level)
}

const LV = 12
const agg = {} // key -> ruler -> {tokens, unresolved, hist[12]}
function add(key, ruler, counts, filter) {
  const a = ((agg[key] ??= {})[ruler] ??= { passages: 0, tokens: 0, unresolved: 0, hist: new Array(LV).fill(0) })
  a.passages++
  for (const [s0, n] of counts) {
    const s = s0.toLowerCase()
    if (filter && !filter(s)) continue
    a.tokens += n
    const l = level.get(s)
    if (l === undefined) a.unresolved += n
    else a.hist[l] += n
  }
}
for (const it of items) {
  const keys = [`${it.kind}|g${it.grade}|${it.scope}`, `${it.kind}|g${it.grade}|ALL`]
  if (it.scope === 'read') { keys.push(`${it.kind}|g${it.grade}|read`) }
  for (const k of new Set(keys)) {
    add(k, 'A_all_tokens', it.raw.entries())
    add(k, 'B_no_function_words', it.raw.entries(), (s) => !FUNCTION_WORDS.has(s))
    add(k, 'C_app_tokenizer', Object.entries(it.app))
  }
}
console.log(JSON.stringify({ surfaces: list.length, resolved: level.size, items: items.length, agg }, null, 1))
