// scripts/db/play-rls-audit/run.mjs
// Play 표·함수 권한 검사 — 읽기 전용. 쓰기·DDL 없음(READ ONLY 트랜잭션 · 끝에 항상 ROLLBACK).
//
// 두 가지로 돈다.
//  ① 판정만: node scripts/db/play-rls-audit/run.mjs --from <audit.json> [--out <result.json>]
//     audit.json = query.sql 결과의 audit 칸(또는 [{audit}] 배열 · {audit} 객체). Supabase MCP execute_sql 로 query.sql 을 돌린 결과를 그대로 넣으면 된다.
//  ② 직접 접속: SUPABASE_DB_CA_CERT=<CA PEM> CSAT_PG_MODULE_DIR=<pg 가 있는 node_modules> \
//       node --tls-max-v1.2 --env-file=<apps/web/.env.local> scripts/db/play-rls-audit/run.mjs [--out <result.json>]
//     인증서 검증 TLS 만 쓴다(rejectUnauthorized:false 금지). SUPABASE_DB_URL 은 출력하지 않는다.
// 종료 코드: PASS 0 · FAIL 1 · 실행 오류 2.
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { judge } from './judge.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const arg = name => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : undefined }

/** MCP 결과·배열·객체 어느 꼴이든 audit 을 꺼낸다 */
export function unwrap(input) {
  const v = Array.isArray(input) ? input[0] : input
  const raw = v && typeof v === 'object' && 'audit' in v ? v.audit : v
  const audit = typeof raw === 'string' ? JSON.parse(raw) : raw
  if (!audit || !Array.isArray(audit.tables) || !Array.isArray(audit.functions)) throw new Error('audit 꼴이 아니다 — { tables: [], functions: [] } 가 필요하다')
  return audit
}

async function fromDb() {
  const PG_DIR = process.env.CSAT_PG_MODULE_DIR
  if (!PG_DIR) throw new Error('CSAT_PG_MODULE_DIR 가 없다 — pg 가 설치된 node_modules 경로')
  const CA = process.env.SUPABASE_DB_CA_CERT
  if (!CA || !CA.includes('BEGIN CERTIFICATE')) throw new Error('SUPABASE_DB_CA_CERT 가 없다 — 인증서 검증 없이 접속하지 않는다')
  if (!process.env.SUPABASE_DB_URL) throw new Error('SUPABASE_DB_URL 이 없다')
  const pg = createRequire(path.join(PG_DIR, 'noop.js'))('pg')
  const u = new URL(process.env.SUPABASE_DB_URL)
  u.searchParams.delete('sslmode'); u.searchParams.delete('sslnegotiation')
  const c = new pg.Client({ connectionString: u.href, ssl: { ca: CA, rejectUnauthorized: true } })
  await c.connect()
  try {
    await c.query('begin transaction isolation level repeatable read read only')
    const { rows } = await c.query(fs.readFileSync(path.join(here, 'query.sql'), 'utf8'))
    return rows[0].audit
  } finally {
    await c.query('rollback').catch(() => {})
    await c.end()
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const from = arg('--from')
    const audit = from ? unwrap(JSON.parse(fs.readFileSync(from, 'utf8'))) : await fromDb()
    const result = judge(audit)
    console.log(`[${result.verdict}] ${JSON.stringify(result.summary)}`)
    for (const f of result.findings) console.log(`  ${f.level.padEnd(6)} ${f.rule.padEnd(15)} ${f.target} — ${f.detail}`)
    const out = arg('--out')
    if (out) fs.writeFileSync(out, JSON.stringify({ ...result, audit }, null, 1) + '\n')
    process.exit(result.verdict === 'PASS' ? 0 : 1)
  } catch (e) {
    console.error(String(e?.message ?? e))
    process.exit(2)
  }
}
