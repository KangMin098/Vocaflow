// scripts/vcb/authored-dict/apply-mnemonic.mjs
// **DB 쓰기(승인 후)** — run-20261113-mn/chunk-*.out.json 을 합쳐 SHA 를 확인하고 dict_authored_mnemonic_apply 로 채운다.
// 비어 있는 행만 채우므로 재실행 안전. --dry 는 SHA·건수만. --dir 로 다른 run 폴더(run_id = 폴더 이름)를 지정한다.
//   node --tls-max-v1.2 scripts/vcb/authored-dict/apply-mnemonic.mjs --env-file apps/web/.env.local --confirm-sha <sha> [--dry] [--dir scripts/vcb/authored-dict/run-20261113-mn-phr]
import crypto from 'node:crypto'
import fs from 'node:fs'

const argv = process.argv.slice(2)
const arg = (n) => (argv.includes(`--${n}`) ? argv[argv.indexOf(`--${n}`) + 1] : undefined)
const dir = arg('dir') ?? 'scripts/vcb/authored-dict/run-20261113-mn'
const runId = dir.replace(/[\\/]+$/, '').split(/[\\/]/).pop()
const rows = []
for (const f of fs.readdirSync(dir).filter((f) => /^chunk-\d\d\.out\.json$/.test(f)).sort())
  for (const r of JSON.parse(fs.readFileSync(`${dir}/${f}`, 'utf8'))) if (typeof r.mnemonic_ko === 'string' && r.mnemonic_ko.trim()) rows.push({ word: r.word, mnemonic_ko: r.mnemonic_ko.trim() })
const body = JSON.stringify(rows)
const sha = crypto.createHash('sha256').update(body).digest('hex')
if (argv.includes('--dry')) {
  console.info(JSON.stringify({ rows: rows.length, sha }))
  process.exit(0)
}
if (arg('confirm-sha') !== sha) {
  console.error(`SHA 불일치 — 실제 ${sha}`)
  process.exit(1)
}
for (const line of fs.readFileSync(arg('env-file'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
}
const { createClient } = await import('@supabase/supabase-js')
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
let updated = 0
for (let i = 0; i < rows.length; i += 500) {
  const { data, error } = await db.rpc('dict_authored_mnemonic_apply', { payload: rows.slice(i, i + 500), p_run_id: runId })
  if (error) {
    console.error(`배치 ${i / 500 + 1} 실패: ${error.message} — 재실행 안전`)
    process.exit(1)
  }
  updated += data.updated
}
console.info(JSON.stringify({ sha, run_id: runId, rows: rows.length, updated }))
