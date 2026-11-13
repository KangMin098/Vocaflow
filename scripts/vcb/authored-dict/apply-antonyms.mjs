// scripts/vcb/authored-dict/apply-antonyms.mjs
// **DB 쓰기(승인 2026-11-13)** — 반의어 fill/append payload 를 dict_authored_antonyms_apply 로 적용. SHA 불일치면 중단. 재실행 안전.
//   node --tls-max-v1.2 scripts/vcb/authored-dict/apply-antonyms.mjs --env-file apps/web/.env.local --fill-sha <sha> --append-sha <sha>
import crypto from 'node:crypto'
import fs from 'node:fs'

const argv = process.argv.slice(2)
const arg = (n) => (argv.includes(`--${n}`) ? argv[argv.indexOf(`--${n}`) + 1] : undefined)
const dir = 'scripts/vcb/authored-dict/run-20261113-ant'
const load = (mode) => {
  const buf = fs.readFileSync(`${dir}/payload.${mode}.json`)
  const sha = crypto.createHash('sha256').update(buf).digest('hex')
  if (arg(`${mode}-sha`) !== sha) {
    console.error(`${mode} SHA 불일치 — 실제 ${sha}`)
    process.exit(1)
  }
  return JSON.parse(buf.toString('utf8')).map((x) => ({ word: x.word, antonyms: x.antonyms, confidence: x.confidence }))
}
const fill = load('fill')
const append = load('append')
for (const line of fs.readFileSync(arg('env-file'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
}
const { createClient } = await import('@supabase/supabase-js')
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
for (const [mode, rows] of [['fill', fill], ['append', append]]) {
  const { data, error } = await db.rpc('dict_authored_antonyms_apply', { payload: rows, p_run_id: 'run-20261113-ant', p_mode: mode })
  if (error) {
    console.error(`${mode} 실패: ${error.message}`)
    process.exit(1)
  }
  console.info(JSON.stringify(data))
}
