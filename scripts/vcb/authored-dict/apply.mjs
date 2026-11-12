// scripts/vcb/authored-dict/apply.mjs
// 승인된 payload 를 dict_authored_apply RPC 로 배치 적용한다(마이그레이션 20261113010000 적용 뒤).
// **DB 쓰기** — 사용자가 payload SHA-256 을 승인한 뒤에만 실행한다. --confirm-sha 가 실제 파일 해시와 다르면 아무것도 하지 않는다.
//
//   node --tls-max-v1.2 scripts/vcb/authored-dict/apply.mjs --env-file apps/web/.env.local --confirm-sha <payload_sha256> [--run run-20261113] [--dry]
//
// 재실행 안전: RPC 가 이미 authored 표식이 있는 행을 건너뛴다. 키 값은 출력하지 않는다.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const argv = process.argv.slice(2)
const arg = (n) => {
  const i = argv.indexOf(`--${n}`)
  return i >= 0 ? argv[i + 1] : undefined
}
const dir = path.resolve('scripts/vcb/authored-dict', arg('run') ?? 'run-20261113')
const file = path.join(dir, 'payload.json')
const buf = fs.readFileSync(file)
const sha = crypto.createHash('sha256').update(buf).digest('hex')
if (arg('confirm-sha') !== sha) {
  console.error(`payload SHA 불일치 — 승인값 ${arg('confirm-sha') ?? '(없음)'} · 실제 ${sha}. 중단.`)
  process.exit(1)
}
const rows = JSON.parse(buf.toString('utf8'))
const BATCH = 300
if (argv.includes('--dry')) {
  console.info(JSON.stringify({ sha, rows: rows.length, batches: Math.ceil(rows.length / BATCH) }))
  process.exit(0)
}

const envFile = arg('env-file')
if (!envFile) {
  console.error('--env-file 필요')
  process.exit(1)
}
for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
}
const { createClient } = await import('@supabase/supabase-js')
const client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

const total = { input: 0, target: 0, backed_up: 0, updated: 0 }
for (let i = 0; i < rows.length; i += BATCH) {
  const { data, error } = await client.rpc('dict_authored_apply', { payload: rows.slice(i, i + BATCH) })
  if (error) {
    console.error(`배치 ${i / BATCH + 1} 실패: ${error.message} — 앞선 배치는 적용됨(재실행 안전).`)
    process.exit(1)
  }
  for (const k of Object.keys(total)) total[k] += data[k] ?? 0
  console.info(`  배치 ${i / BATCH + 1}: ${JSON.stringify(data)}`)
}
console.info(JSON.stringify({ sha, ...total }))
