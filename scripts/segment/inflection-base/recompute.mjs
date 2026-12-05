// scripts/segment/inflection-base/recompute.mjs — 굴절 기본형 우선(20261205295000) 적용 뒤 영향 글 커버리지 재계산.
//   node --tls-max-v1.2 scripts/segment/inflection-base/recompute.mjs
// 대상: library_articles source='original' 전부 + scripts/segment/o5-swap/reprocess-ids.txt.
// 먼저 backup.jsonl 에 이전 값을 남기고(되돌리기 근거), 한 건씩 compute_article_coverage RPC. 파생값만 다시 쓴다.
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

const DIR = 'scripts/segment/inflection-base'
const COLS = 'id,readable_from_v,comfortable_from_v,lexical_coverage'
const ids = new Set()
for (let from = 0; ; from += 1000) {
  const { data, error } = await db.from('library_articles').select('id').eq('source', 'original').order('id').range(from, from + 999)
  if (error) throw error
  data.forEach((r) => ids.add(r.id))
  if (data.length < 1000) break
}
const nOriginal = ids.size
for (const l of fs.readFileSync('scripts/segment/o5-swap/reprocess-ids.txt', 'utf8').split(/\r?\n/)) if (l.trim()) ids.add(l.trim())
const list = [...ids]

async function snapshot() {
  const out = []
  for (let i = 0; i < list.length; i += 200) {
    const { data, error } = await db.from('library_articles').select(COLS).in('id', list.slice(i, i + 200))
    if (error) throw error
    out.push(...data)
  }
  return out
}

const before = await snapshot()
const backupPath = path.join(DIR, 'backup.jsonl')
if (!fs.existsSync(backupPath)) fs.writeFileSync(backupPath, before.map((r) => JSON.stringify(r)).join('\n') + '\n')

let ok = 0
const failed = []
for (const id of list) {
  const { error } = await db.rpc('compute_article_coverage', { p_article_id: id })
  if (error) failed.push({ id, message: error.message })
  else ok++
}
const after = await snapshot()
const b = new Map(before.map((r) => [r.id, r]))
const shift = {}
let changedCov = 0
let down = 0, up = 0, same = 0
for (const r of after) {
  const p = b.get(r.id)
  if (!p) continue
  if (p.lexical_coverage !== r.lexical_coverage) changedCov++
  const d = (r.readable_from_v ?? 99) - (p.readable_from_v ?? 99)
  if (d < 0) down++
  else if (d > 0) up++
  else same++
  if (d !== 0) {
    const k = `V${p.readable_from_v ?? '-'}→V${r.readable_from_v ?? '-'}`
    shift[k] = (shift[k] ?? 0) + 1
  }
}
const dist = (rows) => {
  const o = {}
  for (const r of rows) o[`V${r.readable_from_v ?? '-'}`] = (o[`V${r.readable_from_v ?? '-'}`] ?? 0) + 1
  return o
}
const result = { targets: list.length, original: nOriginal, ok, failed: failed.length, failedSample: failed.slice(0, 3), changedCov, down, up, same, shift, before: dist(before), after: dist(after) }
fs.writeFileSync(path.join(DIR, 'result.json'), JSON.stringify(result, null, 2))
console.log(JSON.stringify(result))
