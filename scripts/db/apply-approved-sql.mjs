// scripts/db/apply-approved-sql.mjs
//
// 사용자가 승인한 SQL 파일 하나를 **승인된 sha256 과 정확히 같을 때만** 개발 DB 에 실행한다(2026-10-08).
// 앞뒤로 DB 체크포인트(record_db_health_checkpoint)를 남기고 diff 요약을 출력한다(/db-checkpoint 절차).
// 파일이 한 글자라도 바뀌었으면 실행하지 않는다 — 승인은 그 해시에 대한 것이다.
//
// 순서(2026-12-24 19차 — 17차 따옴표 사고 뒤):
//   ① 실행 코드에 역슬래시·굽은 따옴표가 있으면 멈춘다 — 달러 인용과 chr(8217) 같은 길로 다시 쓴다
//   ② 함수를 바꾸는 파일은 되돌리기 파일(--rollback)과 그 sha 가 있어야 한다
//   ③ 연결 뒤 **적용 직전** 파일을 다시 읽어 sha 를 다시 확인한다
//   ④ 적용 → 곧바로 DB 본문(pg_proc.prosrc) md5 를 파일 본문 md5 와 대조한다
//   ⑤ 다르면 그 자리에서 되돌리기 파일을 적용하고(그 본문도 대조) 원장에 쓰지 않고 멈춘다(종료 코드 2)
//
//   node --tls-max-v1.2 --env-file=<.env.local> scripts/db/apply-approved-sql.mjs <file.sql> <sha256> <checkpoint-label>
//     [--rollback <down.sql> <down-sha256>]  — 함수 본문이 있는 파일이면 필수
//     [--record <version> <name>]  — 마이그레이션이면 대조가 통과한 뒤 같은 연결에서 supabase_migrations.schema_migrations 에 남긴다(이미 있으면 멈춘다)
//     [--check-only]  — DB 에 붙지 않고 ①②와 sha·함수 md5 만 출력한다
//     [--pg <pg 모듈 경로>] [--ca <CA 파일>]  — Postgres 직접 연결(SUPABASE_DB_URL)일 때만
//
// 연결(2026-12-25): SUPABASE_DB_URL 이 있으면 Postgres 직접, 없으면 SUPABASE_ACCESS_TOKEN 으로 관리 API(MCP 와 같은 길 · DB 비밀번호 불필요).
//   토큰은 셸 환경에서만 읽고 출력하지 않는다. DB 비밀번호는 바꾸지 않는다(다른 곳 연결이 끊긴다).
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { bodyMismatches, functionBodies, riskyChars, sha256 } from './approved-sql-lib.mjs'

const argv = process.argv.slice(2)
const [file, sha, label] = argv
const opt = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d)
if (!file || !sha || !label) throw new Error('사용: apply-approved-sql.mjs <file.sql> <sha256> <checkpoint-label> [--rollback <down.sql> <sha256>]')

/** 파일을 읽어 sha·위험 글자를 확인한다. 어긋나면 던진다. */
function loadApproved(p, expectSha, role) {
  const text = fs.readFileSync(p, 'utf8')
  const got = sha256(text)
  if (got !== expectSha) throw new Error(`${role} sha256 불일치 — 승인 ${expectSha} · 파일 ${got}. 실행하지 않는다`)
  const risky = riskyChars(text)
  if (risky.length) {
    const where = risky.slice(0, 10).map((r) => `${r.line}줄 U+${r.code}`).join(', ')
    throw new Error(`${role} 실행 코드에 역슬래시·굽은 따옴표가 있다(${where}) — 도구가 바꿀 수 있다. 달러 인용과 chr() 로 다시 써서 새 sha 로 승인받는다`)
  }
  return text
}

const sql = loadApproved(file, sha, '적용 파일')
const fileFns = functionBodies(sql)
const rbIdx = argv.indexOf('--rollback')
const rollback = rbIdx > 0 ? { file: argv[rbIdx + 1], sha: argv[rbIdx + 2] } : null
if (fileFns.length && !rollback) throw new Error('함수 본문을 바꾸는 파일이다 — --rollback <down.sql> <sha256> 없이는 실행하지 않는다')
const downSql = rollback ? loadApproved(rollback.file, rollback.sha, '되돌리기 파일') : null
const downFns = downSql ? functionBodies(downSql) : []

console.log(`확인 · ${path.basename(file)} sha ${sha}`)
for (const f of fileFns) console.log(`  함수 ${f.schema}.${f.name} 본문 md5 ${f.md5}`)
if (rollback) console.log(`  되돌리기 ${path.basename(rollback.file)} sha ${rollback.sha}`)
if (argv.includes('--check-only')) process.exit(0)

const DEV_PROJECT = 'jajenrevcbmrpaliomxv'
const url = process.env.SUPABASE_DB_URL
const token = process.env.SUPABASE_ACCESS_TOKEN
const client = url ? pgClient(url) : token ? apiClient(token) : null
if (!client) throw new Error('SUPABASE_DB_URL(Postgres 직접) 도 SUPABASE_ACCESS_TOKEN(관리 API) 도 없다 — 멈춘다')
console.log(`연결 · ${url ? 'Postgres 직접(SUPABASE_DB_URL)' : '관리 API(SUPABASE_ACCESS_TOKEN — MCP 와 같은 길)'}`)

/** Postgres 직접 — DB 비밀번호가 든 주소. */
function pgClient(dbUrl) {
  if (!dbUrl.includes(DEV_PROJECT)) throw new Error('개발 프로젝트가 아니다 — 멈춘다')
  const pgDir = opt('--pg', 'D:/workspace/Vocaflow-ec-smoke/scripts/csat/error-evidence/isolated-pg/node_modules')
  const { Client } = createRequire(path.join(pgDir, 'x.js'))('pg')
  const ca = opt('--ca', 'D:/workspace/Vocaflow-ec-reveal/tmp/reveal-db-deployment/supabase-ca.crt')
  return new Client({ connectionString: dbUrl.replace(/[?&]sslmode=[^&]*/, ''), ssl: { ca: fs.readFileSync(ca, 'utf8'), rejectUnauthorized: true } })
}

/**
 * 관리 API(https://api.supabase.com/v1/projects/<id>/database/query) — 개인 접근 토큰. DB 비밀번호가 필요 없다(MCP · fix-migration-history-statements 와 같은 길).
 * 이 API 는 자리표시자($1)를 받지 않으므로 러너가 넘기는 값(문자열 · 문자열 배열)만 리터럴로 바꿔 넣는다. 승인 파일 본문은 값 없이 그대로 보낸다.
 */
function apiClient(accessToken) {
  const lit = (v) => (Array.isArray(v) ? `array[${v.map(lit).join(',')}]::text[]` : `'${String(v).replace(/'/g, "''")}'`)
  return {
    async connect() {},
    async end() {},
    async query(text, params) {
      const query = params ? text.replace(/\$(\d+)/g, (_, n) => lit(params[Number(n) - 1])) : text
      const res = await fetch(`https://api.supabase.com/v1/projects/${DEV_PROJECT}/database/query`, {
        method: 'POST',
        headers: { authorization: `Bearer ${accessToken}`, 'content-type': 'application/json' },
        body: JSON.stringify({ query }),
      })
      if (!res.ok) throw new Error(`관리 API ${res.status}: ${(await res.text()).slice(0, 300)}`)
      const rows = await res.json()
      return { rows: Array.isArray(rows) ? rows : [], rowCount: Array.isArray(rows) ? rows.length : 0 }
    },
  }
}

async function dbBodies(fns) {
  if (!fns.length) return []
  const r = await client.query(
    `select n.nspname as schema, p.proname as name, md5(p.prosrc) as md5
       from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where (n.nspname, p.proname) in (select * from unnest($1::text[], $2::text[]))`,
    [fns.map((f) => f.schema), fns.map((f) => f.name)],
  )
  return r.rows
}

await client.connect()
let exitCode = 0
try {
  await client.query('select record_db_health_checkpoint($1, $2, $3)', [label, 'before', `apply ${path.basename(file)} sha ${sha.slice(0, 12)}`])
  const recIdx = argv.indexOf('--record')
  let record = null
  if (recIdx > 0) {
    record = { version: argv[recIdx + 1], name: argv[recIdx + 2] }
    if (!/^\d{14}$/.test(record.version) || !record.name) throw new Error('--record <14자리 버전> <이름>')
    const dup = await client.query('select 1 from supabase_migrations.schema_migrations where version = $1', [record.version])
    if (dup.rowCount) throw new Error(`마이그레이션 ${record.version} 이 이미 원장에 있다 — 적용하지 않는다`)
  }

  // ③ 적용 직전 다시 읽어 sha 확인 — 연결·체크포인트 사이에 파일이 바뀌었으면 멈춘다
  const now = loadApproved(file, sha, '적용 파일(직전)')
  await client.query(now)

  // ④ 곧바로 본문 대조
  const bad = bodyMismatches(fileFns, await dbBodies(fileFns))
  if (bad.length) {
    console.error(`본문 md5 불일치 — ${JSON.stringify(bad)}`)
    // ⑤ 그 자리에서 되돌리기
    const down = loadApproved(rollback.file, rollback.sha, '되돌리기 파일(직전)')
    await client.query(down)
    const badDown = bodyMismatches(downFns, await dbBodies(downFns))
    console.error(badDown.length ? `되돌리기 뒤에도 본문이 다르다 — ${JSON.stringify(badDown)} · 사람이 본다` : `되돌리기 적용 · 본문이 ${path.basename(rollback.file)} 과 같다`)
    console.error('멈춘다 — 원장에 쓰지 않았다')
    exitCode = 2
  } else {
    for (const f of fileFns) console.log(`본문 일치 · ${f.schema}.${f.name} md5 ${f.md5}`)
    if (record) {
      await client.query('insert into supabase_migrations.schema_migrations (version, name, statements) values ($1, $2, $3)', [record.version, record.name, [now]])
      console.log(`원장 기록: ${record.version} ${record.name}`)
    }
  }
  await client.query('select record_db_health_checkpoint($1, $2, $3)', [label, 'after', `${exitCode ? 'rolled back' : 'applied'} ${path.basename(file)}`])
  const diff = await client.query("select metric, subject, status, before_value, after_value from db_health_checkpoint_diff($1) where status <> 'same' order by status limit 20", [label])
  if (!exitCode) console.log(`적용 완료 · ${path.basename(file)} · sha ${sha}`)
  console.log(JSON.stringify(diff.rows))
} finally {
  await client.end()
}
process.exit(exitCode)
