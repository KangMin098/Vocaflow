// scripts/vcb/authored-dict/sync-shared-words.mjs
// **DB 쓰기(승인 2026-11-13: 상한 160,804행)** — shared_words_authored_sync 를 직렬 배치로 호출한다. 동시 호출 금지(잠금 경합→타임아웃).
//   node --tls-max-v1.2 scripts/vcb/authored-dict/sync-shared-words.mjs --env-file apps/web/.env.local --cap 160804 [--batch 4000]
import fs from 'node:fs'
const argv = process.argv.slice(2)
const arg = (n) => (argv.includes(`--${n}`) ? argv[argv.indexOf(`--${n}`) + 1] : undefined)
for (const line of fs.readFileSync(arg('env-file'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
}
const cap = Number(arg('cap')), batch = Number(arg('batch') ?? 4000)
if (!cap) { console.error('--cap 필요'); process.exit(1) }
const { createClient } = await import('@supabase/supabase-js')
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const count = async () => (await db.from('_sw_authored_backup_20261113').select('id', { count: 'exact', head: true })).count
for (;;) {
  const done = await count()
  if (done == null) { console.error('백업 행 수를 읽지 못함 — 중단'); process.exit(1) }
  if (done + batch > cap + batch && done >= cap) { console.info(`상한 도달 ${done}`); break }
  const { data, error } = await db.rpc('shared_words_authored_sync', { p_limit: Math.min(batch, cap - done) || 1 })
  if (error) { console.error(`실패: ${error.message} (누적 ${done}) — 중단, 재실행 안전`); process.exit(1) }
  console.info(`누적 ${done + data.updated} · ${JSON.stringify(data)}`)
  if (data.updated === 0) break
}
