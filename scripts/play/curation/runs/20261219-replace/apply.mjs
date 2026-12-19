// scripts/play/curation/runs/20261219-replace/apply.mjs
// apply.json 연산을 service role 로 쓴다 — 행마다 읽은 jsonb 에 키만 더하고, 읽은 값과 같을 때만 갱신(낙관적 비교).
// ready_kids = ready/published + kids. 삭제 없음 · status 변경 없음 · play_book_bundles 미접촉. 재실행 안전(이미 있는 키는 skipped).
// 실행: node --tls-max-v1.2 scripts/play/curation/runs/20261219-replace/apply.mjs [--dry] [--ops apply-2.json]
import fs from 'node:fs'
import path from 'node:path'
import { createClient } from '@supabase/supabase-js'

const D = path.resolve('scripts/play/curation/runs/20261219-replace')
for (const line of fs.readFileSync('apps/web/.env.local', 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
}
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const dry = process.argv.includes('--dry')
const opsArg = process.argv.indexOf('--ops')
const ops = JSON.parse(fs.readFileSync(path.join(D, opsArg >= 0 ? process.argv[opsArg + 1] : 'apply.json'), 'utf8'))
const get = (o, p) => p.split('.').reduce((x, k) => (x && typeof x === 'object' ? x[k] : undefined), o)
const put = (o, p, v) => { const ks = p.split('.'); const last = ks.pop(); let x = o; for (const k of ks) { x[k] = { ...(x[k] ?? {}) }; x = x[k] } x[last] = v }

const tally = { written: 0, skipped: 0, conflict: 0, blocked: 0 }
for (const op of ops) {
  const { data, error } = await db.from('library_books').select('id,status,age_band,curation_metadata').eq('id', op.id).single()
  if (error) throw new Error(error.message)
  if (op.age_band) {
    if (data.age_band) { tally.skipped++; continue }
    if (dry) { tally.written++; continue }
    const { data: u, error: e } = await db.from('library_books').update({ age_band: op.age_band }).eq('id', op.id).is('age_band', null).select('id')
    if (e) throw new Error(e.message)
    u.length ? tally.written++ : tally.conflict++
    continue
  }
  const cur = data.curation_metadata ?? {}
  if (get(cur, op.absent) !== undefined) { tally.skipped++; continue }
  if (op.not_published && data.status === 'published') { tally.blocked++; continue }
  if (op.ready_kids && (!['ready', 'published'].includes(data.status) || data.age_band !== 'kids')) { tally.blocked++; continue }
  if (op.expect && Object.entries(op.expect).some(([p, v]) => (v === 'present' ? get(cur, p) === undefined : get(cur, p) !== v))) { tally.blocked++; console.log('expect fail', op.id); continue }
  const next = structuredClone(cur)
  for (const [p, v] of Object.entries(op.set)) put(next, p, v)
  if (dry) { tally.written++; continue }
  let q = db.from('library_books').update({ curation_metadata: next }).eq('id', op.id)
  q = data.curation_metadata == null ? q.is('curation_metadata', null) : q.eq('curation_metadata', JSON.stringify(data.curation_metadata))
  const { data: u, error: e } = await q.select('id')
  if (e) throw new Error(e.message)
  u.length ? tally.written++ : (tally.conflict++, console.log('conflict', op.id))
}
const { count, error } = await db.from('library_books').select('id', { count: 'exact', head: true }).not('curation_metadata->play_slate_p500', 'is', null).is('curation_metadata->play_slate_p500->excluded', null)
if (error) throw new Error(error.message)
console.log(JSON.stringify({ dry, ops: ops.length, ...tally, active_slate: count }))
