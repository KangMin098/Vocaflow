// scripts/segment/cefrj-cap/recompute.mjs — CEFR-J 상한 적용 뒤 커버리지 재계산(한 건씩 RPC · 재실행 안전).
//   node --tls-max-v1.2 scripts/segment/cefrj-cap/recompute.mjs [--kind book|article|all]
// 대상: _readable_backup_20261205 에 있는 행(lexical_coverage 가 있던 도서·글). 파생값만 다시 쓴다 — 되돌리기는 백업표.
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

const ki = process.argv.indexOf('--kind')
const kind = ki > 0 ? process.argv[ki + 1] : 'all'
const kinds = kind === 'all' ? ['book', 'article'] : [kind]

for (const k of kinds) {
  const ids = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from('_readable_backup_20261205').select('id').eq('kind', k).order('id').range(from, from + 999)
    if (error) throw error
    ids.push(...data.map((r) => r.id))
    if (data.length < 1000) break
  }
  const fn = k === 'book' ? 'compute_book_coverage' : 'compute_article_coverage'
  const arg = k === 'book' ? 'p_book_id' : 'p_article_id'
  let ok = 0
  const failed = []
  for (const id of ids) {
    const { error } = await db.rpc(fn, { [arg]: id })
    if (error) failed.push({ id, message: error.message })
    else ok++
  }
  console.log(JSON.stringify({ kind: k, total: ids.length, ok, failed: failed.length, sample: failed.slice(0, 3) }))
}
