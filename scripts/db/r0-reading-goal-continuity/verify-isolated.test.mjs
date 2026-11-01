// scripts/db/r0-reading-goal-continuity/verify-isolated.test.mjs
//
// T-0380 — proposal.sql(바이트 그대로)을 격리 PGlite(메모리)에만 적용해 시험한다. 공유 DB · MCP · Auth 접속 없음. 합성 데이터만.
//   node --test scripts/db/r0-reading-goal-continuity/verify-isolated.test.mjs
//
// ⚠️ 모형 경계(사실 그대로 — T-0370 과 같은 합성 부트스트랩):
//   · auth.users(id) · auth.uid()(request.jwt.claim.sub) · anon/authenticated/service_role 역할 · Supabase 기본 권한
//     (default privileges: 표 · 시퀀스 · 함수에 세 역할 all)을 흉내 낸다. 운영 ACL · PostgREST · 실제 Auth 가 이렇다는 증거가 아니다.
//   · 단일 연결 PGlite — 자문 잠금의 실제 두 연결 경합은 증명하지 않는다(NOT_RUN). 직렬화는 함수 정의 · 유일 제약으로만 본다.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { after, before, describe, it } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const REPO = path.resolve(HERE, '../../..')
const webRequire = createRequire(path.join(REPO, 'apps/web/package.json'))
const { PGlite } = await import(pathToFileURL(webRequire.resolve('@electric-sql/pglite')).href)

// R0_GOAL_PROPOSAL=<path>: 결함을 넣은 사본으로 이 시험이 실제로 실패하는지 보는 변이 시험
const PROPOSAL = fs.readFileSync(process.env.R0_GOAL_PROPOSAL ? path.resolve(process.env.R0_GOAL_PROPOSAL) : path.join(HERE, 'proposal.sql'))
const ROLLBACK = fs.readFileSync(path.join(HERE, 'rollback.sql'))
export const PROPOSAL_SHA256 = createHash('sha256').update(PROPOSAL).digest('hex')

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

const A = 'aaaaaaaa-0000-4000-8000-000000000001'
const B = 'bbbbbbbb-0000-4000-8000-000000000002'
const key = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const REVISION_KEYS = ['action', 'goalId', 'lifecycle', 'previousRevision', 'recordedAt', 'requestKey', 'revision', 'templateId', 'templateVersion']

let db

async function as(role, sub, fn) {
  await db.exec(`set role ${role}`)
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [sub ?? ''])
  try {
    return await fn()
  } finally {
    await db.exec('reset role')
    await db.query(`select set_config('request.jwt.claim.sub', '', false)`)
  }
}
const one = async (sql, params = []) => (await db.query(sql, params)).rows[0]
const append = (sub, req) =>
  as('authenticated', sub, async () =>
    (await one(`select public.reading_goal_append($1::uuid, $2::text, $3::uuid, $4::integer, $5::text, $6::integer) r`,
      [req.key, req.action, req.goalId ?? null, req.expected ?? null, req.templateId ?? 'C-RD1', req.templateVersion ?? 1])).r)
const load = (sub) => as('authenticated', sub, async () => (await one('select public.reading_goal_load() r')).r)
const status = (sub, k) => as('authenticated', sub, async () => (await one('select public.reading_goal_status_by_request_key($1::uuid) r', [k])).r)
const rowCount = async () => (await one('select count(*)::int n from public.reading_goal_revision')).n
async function denied(p) {
  await assert.rejects(p, (e) => /permission denied|append-only|42501/.test(String(e.message)) || e.code === '42501')
}

before(async () => {
  db = new PGlite()
  await db.exec(BOOTSTRAP)
  await db.exec(PROPOSAL.toString('utf8'))
  await db.exec(`insert into auth.users (id) values ('${A}'), ('${B}')`)
})
after(async () => {
  await db?.close()
})

describe('R0 reading goal ledger — isolated PGlite (synthetic)', { concurrency: false }, () => {
  let goal
  let rev1

  it('T01 권한: 표는 authenticated SELECT 만, 함수 EXECUTE 는 authenticated 만(anon · service_role · public 없음)', async () => {
    const t = async (role, priv) => (await one(`select has_table_privilege($1, 'public.reading_goal_revision', $2) v`, [role, priv])).v
    for (const priv of ['INSERT', 'UPDATE', 'DELETE', 'TRUNCATE']) {
      for (const role of ['anon', 'authenticated', 'service_role']) assert.equal(await t(role, priv), false, `${role} ${priv}`)
    }
    assert.equal(await t('authenticated', 'SELECT'), true)
    assert.equal(await t('anon', 'SELECT'), false)
    assert.equal(await t('service_role', 'SELECT'), false)
    const f = async (role, sig) => (await one(`select has_function_privilege($1, $2, 'EXECUTE') v`, [role, sig])).v
    const SIGS = [
      'public.reading_goal_append(uuid, text, uuid, integer, text, integer)',
      'public.reading_goal_load()',
      'public.reading_goal_status_by_request_key(uuid)',
    ]
    for (const sig of SIGS) {
      assert.equal(await f('authenticated', sig), true, sig)
      assert.equal(await f('anon', sig), false, `anon ${sig}`)
      assert.equal(await f('service_role', sig), false, `service_role ${sig}`)
    }
    assert.equal(await f('authenticated', 'public.reading_goal_append_only()'), false)
    const rls = await one(`select relrowsecurity v from pg_class where oid = 'public.reading_goal_revision'::regclass`)
    assert.equal(rls.v, true)
    const sd = await one(`select prosecdef v, proconfig c from pg_proc where oid = 'public.reading_goal_append(uuid, text, uuid, integer, text, integer)'::regprocedure`)
    assert.equal(sd.v, true)
    assert.ok(sd.c.some((x) => x.startsWith('search_path=')))
  })

  it('T02 서명 없음 → signed_out(쓰기 0) · anon 은 실행 자체 거부', async () => {
    assert.deepEqual(await append(null, { key: key(1), action: 'create' }), { status: 'signed_out' })
    assert.deepEqual(await load(null), { state: 'signed_out' })
    assert.deepEqual(await status(null, key(1)), { status: 'signed_out' })
    await denied(as('anon', A, () => db.query(`select public.reading_goal_append($1::uuid,'create',null,null,'C-RD1',1)`, [key(1)])))
    await denied(as('anon', A, () => db.query('select public.reading_goal_load()')))
    await denied(as('service_role', A, () => db.query(`select public.reading_goal_append($1::uuid,'create',null,null,'C-RD1',1)`, [key(1)])))
    assert.equal(await rowCount(), 0)
  })

  it('T03 create → appended, 응답 모양 = ReadingGoalRevision(서버가 goalId · revision · 시각을 정한다)', async () => {
    const r = await append(A, { key: key(1), action: 'create' })
    assert.equal(r.status, 'appended')
    assert.deepEqual(Object.keys(r.revision).sort(), REVISION_KEYS)
    assert.match(r.revision.goalId, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/)
    assert.match(r.revision.recordedAt, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/)
    assert.deepEqual({ ...r.revision, goalId: 'g', recordedAt: 't' }, {
      goalId: 'g', revision: 1, previousRevision: null, templateId: 'C-RD1', templateVersion: 1,
      action: 'create', lifecycle: 'active', recordedAt: 't', requestKey: key(1),
    })
    goal = r.revision.goalId
    rev1 = r.revision
  })

  it('T04 같은 키 + 같은 본문 → replayed(처음 결과 그대로, 행 추가 0)', async () => {
    const n = await rowCount()
    assert.deepEqual(await append(A, { key: key(1), action: 'create' }), { status: 'replayed', revision: rev1 })
    assert.equal(await rowCount(), n)
  })

  it('T05 같은 키 + 바뀐 본문 → conflict(최신 본인 개정), 행 추가 0', async () => {
    const n = await rowCount()
    const r = await append(A, { key: key(1), action: 'pause', goalId: goal, expected: 1 })
    assert.equal(r.status, 'conflict')
    assert.deepEqual(r.current, rev1)
    assert.equal(await rowCount(), n)
  })

  it('T06 같은 템플릿 · 판본으로 두 번째 create → conflict(새 목표를 몰래 만들지 않는다)', async () => {
    const r = await append(A, { key: key(2), action: 'create' })
    assert.equal(r.status, 'conflict')
    assert.equal(r.current.goalId, goal)
  })

  let rev2
  it('T07 기대 이전 개정 비교: pause(1) → 2 paused · 낡은 resume(1) → conflict(현재 2) · resume(2) → 3 active', async () => {
    const p = await append(A, { key: key(3), action: 'pause', goalId: goal, expected: 1 })
    assert.equal(p.status, 'appended')
    assert.equal(p.revision.revision, 2)
    assert.equal(p.revision.previousRevision, 1)
    assert.equal(p.revision.lifecycle, 'paused')
    rev2 = p.revision
    const stale = await append(A, { key: key(4), action: 'resume', goalId: goal, expected: 1 })
    assert.deepEqual(stale, { status: 'conflict', current: rev2 })
    assert.deepEqual(await status(A, key(4)), { status: 'absent' })
    const res = await append(A, { key: key(5), action: 'resume', goalId: goal, expected: 2 })
    assert.equal(res.status, 'appended')
    assert.equal(res.revision.revision, 3)
    assert.equal(res.revision.lifecycle, 'active')
  })

  it('T08 옛 키 재전송은 상태가 진행된 뒤에도 그 옛 개정(이력을 바꾸지 않는다)', async () => {
    assert.deepEqual(await append(A, { key: key(3), action: 'pause', goalId: goal, expected: 1 }), { status: 'replayed', revision: rev2 })
    assert.deepEqual(await status(A, key(3)), { status: 'found', revision: rev2 })
    // 같은 동작이라도 본문(기대 이전 개정 · 목표)이 다르면 같은 키 재사용은 conflict — 행 추가 0
    const n = await rowCount()
    const c1 = await append(A, { key: key(3), action: 'pause', goalId: goal, expected: 2 })
    assert.equal(c1.status, 'conflict')
    assert.equal(c1.current.revision, 3)
    const c2 = await append(A, { key: key(3), action: 'pause', goalId: key(998), expected: 1 })
    assert.equal(c2.status, 'conflict')
    assert.equal(await rowCount(), n)
  })

  it('T09 invalid: 모르는 동작 · 템플릿 · 판본 · create 에 goalId · pause 에 기대값 없음 · 같은 상태로 전이 · 없는 목표', async () => {
    const n = await rowCount()
    const bad = [
      { key: key(10), action: 'archive' },
      { key: key(11), action: 'create', templateId: 'C-RD9' },
      { key: key(12), action: 'create', templateVersion: 2 },
      { key: key(13), action: 'create', goalId: goal },
      { key: key(14), action: 'create', expected: 1 },
      { key: key(15), action: 'pause', goalId: goal },
      { key: key(16), action: 'pause', expected: 3 },
      { key: key(17), action: 'resume', goalId: goal, expected: 3 },
      { key: key(18), action: 'pause', goalId: key(999), expected: 1 },
    ]
    for (const req of bad) assert.deepEqual(await append(A, req), { status: 'invalid' }, JSON.stringify(req))
    assert.equal(await rowCount(), n)
  })

  it('T10 다른 계정: 읽기 · 상태 · 직접 SELECT 에 A 행 없음 · A 목표 조작 invalid · 같은 요청 키도 독립', async () => {
    const lb = await load(B)
    assert.deepEqual(lb, { state: 'own', ownerId: B, goals: [], history: [] })
    assert.deepEqual(await status(B, key(1)), { status: 'absent' })
    const direct = await as('authenticated', B, () => db.query('select count(*)::int n from public.reading_goal_revision'))
    assert.equal(direct.rows[0].n, 0)
    const nA = (await load(A)).history.length
    assert.deepEqual(await append(B, { key: key(20), action: 'pause', goalId: goal, expected: 3 }), { status: 'invalid' })
    const bc = await append(B, { key: key(1), action: 'create' })
    assert.equal(bc.status, 'appended')
    assert.notEqual(bc.revision.goalId, goal)
    assert.equal((await load(A)).history.length, nA)
    assert.equal((await load(B)).history.length, 1)
  })

  it('T11 직접 DML 거부: authenticated · service_role INSERT/UPDATE/DELETE, 소유자도 UPDATE · DELETE 는 추가 전용 트리거가 막는다', async () => {
    const ins = `insert into public.reading_goal_revision (user_id, goal_id, revision, previous_revision, template_id, template_version, action, lifecycle, request_key)
                 values ('${A}', gen_random_uuid(), 1, null, 'C-RD1', 1, 'create', 'active', '${key(30)}')`
    for (const role of ['authenticated', 'service_role']) {
      await denied(as(role, A, () => db.query(ins)))
      await denied(as(role, A, () => db.query(`update public.reading_goal_revision set lifecycle = 'paused'`)))
      await denied(as(role, A, () => db.query(`delete from public.reading_goal_revision`)))
      await denied(as(role, A, () => db.query(`truncate public.reading_goal_revision`)))
    }
    await denied(db.query(`update public.reading_goal_revision set lifecycle = 'paused' where goal_id = $1`, [goal]))
    await denied(db.query(`delete from public.reading_goal_revision where goal_id = $1`, [goal]))
  })

  it('T12 이력 읽기: 목표별 최신 · 전체 이력(원래 동작 · 시각 · 키 보존)', async () => {
    const l = await load(A)
    assert.equal(l.state, 'own')
    assert.equal(l.ownerId, A)
    assert.equal(l.goals.length, 1)
    assert.equal(l.goals[0].revision, 3)
    assert.deepEqual(l.history.map((h) => [h.revision, h.action, h.lifecycle, h.requestKey]), [
      [1, 'create', 'active', key(1)], [2, 'pause', 'paused', key(3)], [3, 'resume', 'active', key(5)],
    ])
    assert.deepEqual(l.history[0], rev1)
    assert.deepEqual(l.history[1], rev2)
  })

  it('T13 트랜잭션: 추가 뒤 롤백하면 행 · 키 모두 없다 → 같은 키로 다시 추가 가능', async () => {
    const n = await rowCount()
    await db.exec('begin')
    const r = await append(A, { key: key(40), action: 'pause', goalId: goal, expected: 3 })
    assert.equal(r.status, 'appended')
    await db.exec('rollback')
    assert.equal(await rowCount(), n)
    assert.deepEqual(await status(A, key(40)), { status: 'absent' })
    const again = await append(A, { key: key(40), action: 'pause', goalId: goal, expected: 3 })
    assert.equal(again.status, 'appended')
    assert.equal(again.revision.revision, 4)
  })

  it('T14 계정 삭제(auth.users cascade)만 행을 지운다 — 다른 계정 행은 그대로', async () => {
    const before = (await load(A)).history.length
    await db.exec(`delete from auth.users where id = '${B}'`)
    assert.equal((await one(`select count(*)::int n from public.reading_goal_revision where user_id = '${B}'`)).n, 0)
    assert.equal((await load(A)).history.length, before)
  })

  it('T15 비파괴 철회(rollback.sql): writer · 읽기 접근만 닫고 행은 남는다', async () => {
    const n = await rowCount()
    await db.exec(ROLLBACK.toString('utf8'))
    await denied(as('authenticated', A, () => db.query(`select public.reading_goal_append($1::uuid,'pause',$2::uuid,4,'C-RD1',1)`, [key(50), goal])))
    await denied(as('authenticated', A, () => db.query('select public.reading_goal_load()')))
    await denied(as('authenticated', A, () => db.query('select * from public.reading_goal_revision')))
    assert.equal(await rowCount(), n)
    assert.equal((await one(`select to_regclass('public.reading_goal_revision') is not null v`)).v, true)
  })

  it('T16 제안 SQL sha256 기록', () => {
    assert.match(PROPOSAL_SHA256, /^[0-9a-f]{64}$/)
    console.log(`PROPOSAL_SHA256=${PROPOSAL_SHA256}`)
  })
})
