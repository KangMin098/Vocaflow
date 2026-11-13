// scripts/vcb/own-topics/apply.mjs
// **DB 쓰기(승인 2026-11-13)** — payload.json 을 own_topics_apply RPC 로 적재. SHA 가 다르면 중단. 멱등.
//   node --tls-max-v1.2 scripts/vcb/own-topics/apply.mjs --env-file apps/web/.env.local --confirm-sha <sha>
import crypto from 'node:crypto'
import fs from 'node:fs'
const argv = process.argv.slice(2)
const arg = (n) => (argv.includes(`--${n}`) ? argv[argv.indexOf(`--${n}`) + 1] : undefined)
const buf = fs.readFileSync('scripts/vcb/own-topics/run-20261113/payload.json')
const sha = crypto.createHash('sha256').update(buf).digest('hex')
if (arg('confirm-sha') !== sha) { console.error(`SHA 불일치 — 실제 ${sha}`); process.exit(1) }
for (const line of fs.readFileSync(arg('env-file'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
}
const { createClient } = await import('@supabase/supabase-js')
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const payload = JSON.parse(buf.toString('utf8'))
const B = 2000
const tot = {}
for (let i = 0; i < payload.rows.length; i += B) {
  const { data, error } = await db.rpc('own_topics_apply', { payload: { source: payload.source, rows: payload.rows.slice(i, i + B) } })
  if (error) { console.error(`배치 ${i / B + 1} 실패: ${error.message} — 재실행 안전`); process.exit(1) }
  for (const k of ['rows', 'inserted', 'skipped_existing', 'skipped_missing_word']) tot[k] = (tot[k] ?? 0) + data[k]
  tot.total_vocaflow_own = data.total_vocaflow_own
}
console.info(JSON.stringify({ sha, ...tot }))
