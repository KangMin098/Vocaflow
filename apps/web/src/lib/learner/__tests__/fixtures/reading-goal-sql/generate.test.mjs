// apps/web/src/lib/learner/__tests__/fixtures/reading-goal-sql/generate.test.mjs
//
// T-0381 — 승인 SQL(scripts/db/r0-reading-goal-continuity/proposal.sql, sha 11ac5171…) 바이트를 격리 PGlite(메모리)에 적용하고
//   실제 RPC 3개를 합성 사용자 두 명으로 불러 **SQL 이 실제로 돌려준 jsonb** 를 corpus.json 에 기록한다(손으로 쓴 JSON 아님).
//   node --test apps/web/src/lib/learner/__tests__/fixtures/reading-goal-sql/generate.test.mjs   (TAP 출력)
// 경계: T-0370/T-0380 과 같은 합성 부트스트랩(auth.users · auth.uid() · 세 역할 · 기본 권한 흉내). 실제 DB · PostgREST · Auth 아님.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { after, before, it } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const REPO = path.resolve(HERE, '../../../../../../../..')
const WEB = path.join(REPO, 'apps/web')
const { PGlite } = await import(pathToFileURL(createRequire(path.join(WEB, 'package.json')).resolve('@electric-sql/pglite')).href)

const SQL_PATH = 'scripts/db/r0-reading-goal-continuity/proposal.sql'
const APPROVED_SHA256 = '11ac517186b7ab2b804c85987fc595f70bf8eef707980afb9cdb2f747088e9cb'
const SQL = fs.readFileSync(path.join(REPO, SQL_PATH))

const BOOTSTRAP = `
create role anon; create role authenticated; create role service_role bypassrls;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
create schema auth;
grant usage on schema auth to anon, authenticated, service_role;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant execute on function auth.uid() to anon, authenticated, service_role;
`

export const USER_A = 'aaaaaaaa-0000-4000-8000-00000000000a'
export const USER_B = 'bbbbbbbb-0000-4000-8000-00000000000b'
const key = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`

let db
const entries = []

async function call(name, sub, fn, args) {
  await db.exec('set role authenticated')
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [sub ?? ''])
  try {
    const sig = {
      reading_goal_load: 'select public.reading_goal_load() r',
      reading_goal_status_by_request_key: 'select public.reading_goal_status_by_request_key($1::uuid) r',
      reading_goal_append: 'select public.reading_goal_append($1::uuid, $2::text, $3::uuid, $4::integer, $5::text, $6::integer) r',
    }[fn]
    const params = fn === 'reading_goal_append'
      ? [args.p_request_key, args.p_action, args.p_goal_id, args.p_expected_previous_revision, args.p_template_id, args.p_template_version]
      : fn === 'reading_goal_status_by_request_key' ? [args.p_request_key] : []
    const out = (await db.query(sig, params)).rows[0].r
    entries.push({ name, sub, fn, args, out })
    return out
  } finally {
    await db.exec('reset role')
    await db.query(`select set_config('request.jwt.claim.sub', '', false)`)
  }
}
const appendArgs = (k, action, goalId = null, expected = null, templateVersion = 1) => ({
  p_request_key: k, p_action: action, p_goal_id: goalId, p_expected_previous_revision: expected, p_template_id: 'C-RD1', p_template_version: templateVersion,
})

before(async () => {
  assert.equal(createHash('sha256').update(SQL).digest('hex'), APPROVED_SHA256)
  db = new PGlite()
  await db.exec(BOOTSTRAP)
  await db.exec(SQL.toString('utf8'))
  await db.exec(`insert into auth.users (id) values ('${USER_A}'), ('${USER_B}')`)
})
after(async () => {
  await db?.close()
})

it('실제 SQL 응답 corpus 를 만든다', async () => {
  await call('load_empty_A', USER_A, 'reading_goal_load', {})
  const created = await call('create_A', USER_A, 'reading_goal_append', appendArgs(key(1), 'create'))
  const goal = created.revision.goalId
  await call('replay_create_A', USER_A, 'reading_goal_append', appendArgs(key(1), 'create'))
  await call('changed_body_same_key_A', USER_A, 'reading_goal_append', appendArgs(key(1), 'pause', goal, 1))
  await call('second_create_A', USER_A, 'reading_goal_append', appendArgs(key(2), 'create'))
  await call('pause_A', USER_A, 'reading_goal_append', appendArgs(key(3), 'pause', goal, 1))
  await call('stale_resume_A', USER_A, 'reading_goal_append', appendArgs(key(4), 'resume', goal, 1))
  await call('resume_A', USER_A, 'reading_goal_append', appendArgs(key(5), 'resume', goal, 2))
  await call('invalid_version_A', USER_A, 'reading_goal_append', appendArgs(key(6), 'create', null, null, 2))
  await call('foreign_goal_B', USER_B, 'reading_goal_append', appendArgs(key(7), 'pause', goal, 3))
  await call('signed_out_append', null, 'reading_goal_append', appendArgs(key(8), 'create'))
  await call('status_found_A', USER_A, 'reading_goal_status_by_request_key', { p_request_key: key(3) })
  await call('status_absent_A', USER_A, 'reading_goal_status_by_request_key', { p_request_key: key(4) })
  await call('status_foreign_key_B', USER_B, 'reading_goal_status_by_request_key', { p_request_key: key(1) })
  await call('status_signed_out', null, 'reading_goal_status_by_request_key', { p_request_key: key(1) })
  await call('load_A', USER_A, 'reading_goal_load', {})
  await call('load_empty_B', USER_B, 'reading_goal_load', {})
  await call('load_signed_out', null, 'reading_goal_load', {})

  const corpus = {
    kind: 'pglite-captured-sql-output',
    note: 'Captured from isolated in-memory PGlite running the exact approved SQL bytes with synthetic users. Not a live DB / PostgREST / Auth capture.',
    sql: { path: SQL_PATH, sha256: APPROVED_SHA256 },
    engine: { name: 'pglite', version: (await db.query('select version() v')).rows[0].v },
    users: { A: USER_A, B: USER_B },
    entries,
  }
  fs.writeFileSync(path.join(HERE, 'corpus.json'), JSON.stringify(corpus, null, 2) + '\n')
  assert.equal(entries.length, 18)
})
