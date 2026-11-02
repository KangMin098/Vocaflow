// scripts/db/r0-practice-goal-binding/verify-isolated.test.mjs
//
// T-0424: applies proposal.sql (exact bytes) to an isolated in-memory PGlite only. No shared DB, MCP or Auth access. Synthetic data only.
//   node --test scripts/db/r0-practice-goal-binding/verify-isolated.test.mjs
//
// Composition (same harness pattern as T-0380 / T-0370):
//   · Real bytes of the existing migrations 20261101235535_r0_reading_goal_revision.sql and
//     20261027201103_r0_submit_article_practice.sql are applied unchanged.
//   · Synthetic stand-ins: auth.users / auth.uid() / API roles / Supabase default privileges, csat_item_attempts (shape and
//     cia_owner FOR ALL policy as read from dev metadata 2026-11-02), user_profiles, quiz_questions, csat_dcp_items,
//     library_articles, texts, get_chapter_content, article_practice_items and a grade_dcp_item STUB (one attempt insert,
//     plus test-only fault modes). The real grade_dcp_item / getter / RLS of production are NOT proven here.
//   · Single-connection PGlite: real two-connection advisory-lock contention is NOT_RUN.
// R0_PGB_PROPOSAL=<path> swaps in a mutated proposal copy (mutation check: the suite must then fail).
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

const PROPOSAL = fs.readFileSync(process.env.R0_PGB_PROPOSAL ? path.resolve(process.env.R0_PGB_PROPOSAL) : path.join(HERE, 'proposal.sql'))
const WITHDRAW = fs.readFileSync(path.join(HERE, 'withdraw.sql'))
const GOAL_MIG = fs.readFileSync(path.join(REPO, 'supabase/migrations/20261101235535_r0_reading_goal_revision.sql'))
const SUBMIT_MIG = fs.readFileSync(path.join(REPO, 'supabase/migrations/20261027201103_r0_submit_article_practice.sql'))
export const PROPOSAL_SHA256 = createHash('sha256').update(PROPOSAL).digest('hex')

const A = 'aaaaaaaa-0000-4000-8000-000000000001'
const B = 'bbbbbbbb-0000-4000-8000-000000000002'
const ART = 'a0000000-0000-4000-8000-000000000001'
const ITEM = 'd0000000-0000-4000-8000-000000000001'
const TXT_A = 'c0000000-0000-4000-8000-00000000000a'
const TXT_B = 'c0000000-0000-4000-8000-00000000000b'
const key = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`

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

create table public.user_profiles (user_id uuid primary key, status text);
create table public.quiz_questions (id uuid primary key);
create table public.csat_dcp_items (id uuid primary key, article_id uuid, answer int not null);
create table public.library_articles (id uuid primary key, content text);
create table public.texts (id uuid primary key, user_id uuid, source_url text, content text);
create table public.csat_item_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  question_id uuid references public.quiz_questions(id) on delete set null,
  text_id uuid,
  is_correct boolean not null,
  error_cause text check (error_cause is null or error_cause in ('vocab','parsing','structure','inference','timing')),
  item_role text,
  responded_at timestamptz not null default now(),
  dcp_item_id uuid references public.csat_dcp_items(id) on delete set null
);
alter table public.csat_item_attempts enable row level security;
create policy cia_owner on public.csat_item_attempts for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table public.test_fault (mode text, ref uuid);
revoke all on public.test_fault from anon, authenticated, service_role;

create function public.get_chapter_content(p_text_id uuid) returns text
language sql stable security definer set search_path = public as $$
  select t.content from public.texts t where t.id = p_text_id and t.user_id = auth.uid() $$;
create function public.article_practice_items(p_article_id uuid) returns table (id uuid)
language sql stable security definer set search_path = public as $$
  select d.id from public.csat_dcp_items d where d.article_id = p_article_id $$;
-- STUB of grade_dcp_item: one attempt insert per call, result shape {correct, attempt_id, answer_key}
create function public.grade_dcp_item(p_item_id uuid, p_answer jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_ok boolean; f public.test_fault;
begin
  select d.answer = (p_answer->>'choice')::int into v_ok from public.csat_dcp_items d where d.id = p_item_id;
  insert into public.csat_item_attempts (user_id, dcp_item_id, is_correct, item_role)
    values (auth.uid(), p_item_id, v_ok, 'practice') returning id into v_id;
  select * into f from public.test_fault limit 1;
  if f.mode = 'raise_after_insert' then raise exception 'injected grade failure'; end if;
  if f.mode = 'foreign_receipt' then v_id := f.ref; end if;
  if f.mode = 'no_receipt' then v_id := null; end if;
  return jsonb_build_object('correct', v_ok, 'attempt_id', v_id, 'answer_key', case when v_ok then null else 2 end);
end $$;
`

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
const nAttempts = async (uid) => (await one('select count(*)::int n from public.csat_item_attempts where user_id = $1', [uid])).n
const nBound = async () => (await one('select count(*)::int n from public.csat_item_attempts where goal_id is not null')).n
const append = (sub, k, action, goalId, expected) =>
  as('authenticated', sub, async () =>
    (await one(`select public.reading_goal_append($1::uuid, $2::text, $3::uuid, $4::integer, 'C-RD1', 1) r`, [key(k), action, goalId ?? null, expected ?? null])).r)
const legacy = (sub, txt, choice = 2) =>
  as('authenticated', sub, async () => (await one('select public.submit_article_practice($1, $2, $3, $4) r', [ART, txt, ITEM, choice])).r)
const bound = (sub, txt, goalId, rev, choice = 2) =>
  as('authenticated', sub, async () =>
    (await one('select public.submit_article_practice_with_goal($1, $2, $3, $4, $5, $6) r', [ART, txt, ITEM, choice, goalId, rev])).r)
const fault = async (mode, ref = null) => {
  await db.exec('delete from public.test_fault')
  if (mode) await db.query('insert into public.test_fault values ($1, $2)', [mode, ref])
}

before(async () => {
  db = new PGlite()
  await db.exec(BOOTSTRAP)
  await db.exec(GOAL_MIG.toString('utf8'))
  await db.exec(SUBMIT_MIG.toString('utf8'))
  await db.exec(PROPOSAL.toString('utf8'))
  await db.exec(`insert into auth.users (id) values ('${A}'), ('${B}')`)
  await db.exec(`insert into public.user_profiles values ('${A}', 'active'), ('${B}', 'active')`)
  await db.exec(`insert into public.library_articles values ('${ART}', 'Synthetic body one.')`)
  await db.exec(`insert into public.csat_dcp_items values ('${ITEM}', '${ART}', 2)`)
  await db.exec(`insert into public.texts values ('${TXT_A}', '${A}', 'article:${ART}', 'Synthetic body one.'), ('${TXT_B}', '${B}', 'article:${ART}', 'Synthetic body one.')`)
})
after(async () => {
  await db?.close()
})

describe('R0 practice goal binding (isolated PGlite, synthetic)', { concurrency: false }, () => {
  let goalA
  let goalB

  it('T01 shape and grants: nullable additive columns, wrapper EXECUTE for authenticated only, 4-arg RPC unchanged', async () => {
    const cols = (await db.query(`select column_name, is_nullable, column_default from information_schema.columns
      where table_schema = 'public' and table_name = 'csat_item_attempts' and column_name in ('goal_id', 'goal_revision') order by 1`)).rows
    assert.deepEqual(cols, [
      { column_name: 'goal_id', is_nullable: 'YES', column_default: null },
      { column_name: 'goal_revision', is_nullable: 'YES', column_default: null },
    ])
    const fk = await one(`select confdeltype d, confupdtype u from pg_constraint where conname = 'csat_item_attempts_goal_revision_fkey'`)
    assert.deepEqual(fk, { d: 'a', u: 'a' }) // NO ACTION, no cascade / set null
    const f = async (role) => (await one(`select has_function_privilege($1, 'public.submit_article_practice_with_goal(uuid, uuid, uuid, int, uuid, int)', 'EXECUTE') v`, [role])).v
    assert.equal(await f('authenticated'), true)
    assert.equal(await f('anon'), false)
    assert.equal(await f('service_role'), false)
    const g = async (role) => (await one(`select has_function_privilege($1, 'public.csat_item_attempts_goal_guard()', 'EXECUTE') v`, [role])).v
    assert.equal(await g('authenticated'), false)
    const sd = await one(`select prosecdef v, proconfig c from pg_proc where oid = 'public.submit_article_practice_with_goal(uuid, uuid, uuid, int, uuid, int)'::regprocedure`)
    assert.equal(sd.v, true)
    assert.ok(sd.c.some((x) => x.startsWith('search_path=')))
    // static only: the wrapper uses the same per-user goal lock key as reading_goal_append (two-connection contention is NOT_RUN)
    const src = async (sig) => (await one(`select prosrc s from pg_proc where oid = $1::regprocedure`, [sig])).s
    const LOCK = "pg_advisory_xact_lock(hashtext('reading_goal:' || v_uid::text))"
    assert.ok((await src('public.submit_article_practice_with_goal(uuid, uuid, uuid, int, uuid, int)')).includes(LOCK))
    assert.ok((await src('public.reading_goal_append(uuid, text, uuid, integer, text, integer)')).includes(LOCK.replace('v_uid', 'v_user')))
    const tables = (await one(`select count(*)::int n from pg_tables where schemaname = 'public'`)).n
    assert.equal(tables, 8) // 7 bootstrap + reading_goal_revision; proposal adds no table
  })

  it('T02 unbound legacy: 4-arg call inserts one attempt with NULL goal, result unchanged', async () => {
    const r = await legacy(A, TXT_A)
    assert.equal(r.correct, true)
    assert.equal(r.goal, undefined)
    const row = await one('select goal_id, goal_revision from public.csat_item_attempts where id = $1', [r.attempt_id])
    assert.deepEqual(row, { goal_id: null, goal_revision: null })
    assert.equal(await nAttempts(A), 1)
  })

  it('T03 bound: own active latest revision -> one attempt carrying exactly that goal/revision', async () => {
    const c = await append(A, 1, 'create')
    goalA = c.revision.goalId
    const r = await bound(A, TXT_A, goalA, 1)
    assert.deepEqual(r.goal, { goalId: goalA, revision: 1 })
    assert.equal(r.correct, true)
    const row = await one('select goal_id, goal_revision, user_id from public.csat_item_attempts where id = $1', [r.attempt_id])
    assert.deepEqual(row, { goal_id: goalA, goal_revision: 1, user_id: A })
    assert.equal(await nAttempts(A), 2)
  })

  it('T04 repeated identical calls append one bound attempt each (append-per-call, no exactly-once)', async () => {
    const r1 = await bound(A, TXT_A, goalA, 1, 3)
    const r2 = await bound(A, TXT_A, goalA, 1, 3)
    assert.notEqual(r1.attempt_id, r2.attempt_id)
    assert.equal(r1.correct, false)
    assert.equal(await nAttempts(A), 4)
    assert.equal((await one('select count(*)::int n from public.csat_item_attempts where goal_id = $1 and goal_revision = 1', [goalA])).n, 3)
  })

  it('T05 cross-owner: B cannot bind to A goal (no attempt), B own goal works; error does not reveal existence', async () => {
    const before = await nAttempts(B)
    await assert.rejects(bound(B, TXT_B, goalA, 1), /Goal not available/)
    await assert.rejects(bound(B, TXT_B, key(999), 1), /Goal not available/)
    assert.equal(await nAttempts(B), before)
    goalB = (await append(B, 2, 'create')).revision.goalId
    await assert.rejects(bound(A, TXT_A, goalB, 1), /Goal not available/)
    const r = await bound(B, TXT_B, goalB, 1)
    assert.deepEqual(r.goal, { goalId: goalB, revision: 1 })
    // A cannot use B's text copy either (existing 4-arg owner check reached only after goal check passes)
    await assert.rejects(bound(A, TXT_B, goalA, 1), /Text not available/)
    assert.equal(await nAttempts(A), 4)
  })

  it('T06 paused / revised: stale or paused selection is rejected before any attempt insert, never switched or unbound', async () => {
    const n0 = await nAttempts(A)
    const b0 = await nBound()
    await append(A, 3, 'pause', goalA, 1) // rev2 paused
    await assert.rejects(bound(A, TXT_A, goalA, 1), /Goal revision stale/)
    await assert.rejects(bound(A, TXT_A, goalA, 2), /Goal not active/)
    await assert.rejects(bound(A, TXT_A, goalA, 3), /Goal revision stale/)
    assert.equal(await nAttempts(A), n0)
    assert.equal(await nBound(), b0)
    await append(A, 4, 'resume', goalA, 2) // rev3 active
    await assert.rejects(bound(A, TXT_A, goalA, 1), /Goal revision stale/)
    const r = await bound(A, TXT_A, goalA, 3)
    assert.deepEqual(r.goal, { goalId: goalA, revision: 3 })
    assert.equal(await nAttempts(A), n0 + 1)
    // earlier rows keep their original revision (no re-attribution)
    assert.equal((await one('select count(*)::int n from public.csat_item_attempts where goal_id = $1 and goal_revision = 1', [goalA])).n, 3)
  })

  it('T07 rollback atomicity: grade failure or invalid receipt leaves no attempt and no binding', async () => {
    const n0 = await nAttempts(A)
    const b0 = await nBound()
    try {
      await fault('raise_after_insert')
      await assert.rejects(bound(A, TXT_A, goalA, 3), /injected grade failure/)
      assert.equal(await nAttempts(A), n0)
      const old = (await one(`select id from public.csat_item_attempts where user_id = $1 and goal_id is null limit 1`, [A])).id
      await fault('foreign_receipt', old)
      await assert.rejects(bound(A, TXT_A, goalA, 3), /Grade receipt invalid/)
      assert.equal(await nAttempts(A), n0)
      assert.deepEqual(await one('select goal_id, goal_revision from public.csat_item_attempts where id = $1', [old]), { goal_id: null, goal_revision: null })
      await fault('no_receipt')
      await assert.rejects(bound(A, TXT_A, goalA, 3), /Grade receipt invalid/)
      assert.equal(await nAttempts(A), n0)
      assert.equal(await nBound(), b0)
    } finally {
      await fault(null)
    }
  })

  it('T08 no retroactive / direct binding through API roles (cia_owner FOR ALL stays otherwise as is)', async () => {
    const legacyRow = (await one(`select id from public.csat_item_attempts where user_id = $1 and goal_id is null limit 1`, [A])).id
    const boundRow = (await one(`select id from public.csat_item_attempts where user_id = $1 and goal_revision = 3 limit 1`, [A])).id
    const deny = (p) => assert.rejects(p, (e) => /immutable|set only by|42501/.test(String(e.message)) || e.code === '42501')
    await deny(as('authenticated', A, () => db.query('update public.csat_item_attempts set goal_id = $1, goal_revision = 3 where id = $2', [goalA, legacyRow])))
    await deny(as('authenticated', A, () => db.query('update public.csat_item_attempts set goal_id = null, goal_revision = null where id = $1', [boundRow])))
    await deny(as('authenticated', A, () => db.query('update public.csat_item_attempts set goal_revision = 1 where id = $1', [boundRow])))
    await deny(as('authenticated', A, () => db.query(`insert into public.csat_item_attempts (user_id, is_correct, goal_id, goal_revision) values ($1, true, $2, 3)`, [A, goalA])))
    await deny(as('service_role', null, () => db.query('update public.csat_item_attempts set goal_id = $1, goal_revision = 1 where id = $2', [goalB, legacyRow])))
    // even definer-level code cannot bind a row to another owner's revision or rebind
    await deny(db.query('update public.csat_item_attempts set goal_id = $1, goal_revision = 1 where id = $2', [goalB, legacyRow]))
    await deny(db.query('update public.csat_item_attempts set goal_revision = 1 where id = $1', [boundRow]))
    // half pair is refused by the check constraint
    await assert.rejects(db.query('update public.csat_item_attempts set goal_id = $1 where id = $2', [goalA, legacyRow]))
    // existing non-goal owner update path is unchanged
    await as('authenticated', A, () => db.query(`update public.csat_item_attempts set error_cause = 'vocab' where id = $1`, [legacyRow]))
    assert.equal((await one('select error_cause e, goal_id g from public.csat_item_attempts where id = $1', [legacyRow])).e, 'vocab')
  })

  it('T09 fail closed: signed out, missing selection, bad revision -> no attempt; anon cannot execute', async () => {
    const n0 = (await one('select count(*)::int n from public.csat_item_attempts')).n
    await assert.rejects(bound(null, TXT_A, goalA, 3), /Forbidden/)
    await assert.rejects(bound(A, TXT_A, null, 3), /Bad request/)
    await assert.rejects(bound(A, TXT_A, goalA, null), /Bad request/)
    await assert.rejects(bound(A, TXT_A, goalA, 0), /Bad request/)
    await assert.rejects(as('anon', A, () => db.query('select public.submit_article_practice_with_goal($1,$2,$3,2,$4,3)', [ART, TXT_A, ITEM, goalA])), /permission denied/)
    await assert.rejects(bound(A, TXT_A, goalA, 3, 9), /Bad choice/)
    assert.equal((await one('select count(*)::int n from public.csat_item_attempts')).n, n0)
  })

  it('T10 withdraw.sql: revokes the wrapper only; rows, bindings, guard and 4-arg path stay', async () => {
    const b0 = await nBound()
    const total0 = (await one('select count(*)::int n from public.csat_item_attempts')).n
    await db.exec(WITHDRAW.toString('utf8'))
    assert.equal((await one(`select has_function_privilege('authenticated', 'public.submit_article_practice_with_goal(uuid, uuid, uuid, int, uuid, int)', 'EXECUTE') v`)).v, false)
    await assert.rejects(bound(A, TXT_A, goalA, 3), /permission denied/)
    assert.equal(await nBound(), b0)
    assert.equal((await one('select count(*)::int n from public.csat_item_attempts')).n, total0)
    const r = await legacy(A, TXT_A)
    assert.equal(r.goal, undefined)
    const legacyRow = (await one(`select id from public.csat_item_attempts where user_id = $1 and goal_id is null limit 1`, [A])).id
    await assert.rejects(as('authenticated', A, () => db.query('update public.csat_item_attempts set goal_id = $1, goal_revision = 3 where id = $2', [goalA, legacyRow])))
  })

  it('T12 bound row keeps its owner: same-pair user_id change is refused (service_role BYPASSRLS and definer level)', async () => {
    const row = (await one(`select id from public.csat_item_attempts where user_id = $1 and goal_id is not null limit 1`, [A])).id
    const deny = (p) => assert.rejects(p, (e) => /immutable|42501/.test(String(e.message)) || e.code === '42501')
    await deny(as('service_role', null, () => db.query('update public.csat_item_attempts set user_id = $1 where id = $2', [B, row])))
    await deny(db.query('update public.csat_item_attempts set user_id = $1 where id = $2', [B, row]))
    assert.equal((await one('select user_id u from public.csat_item_attempts where id = $1', [row])).u, A)
    // unbound rows: existing metadata update path unchanged
    const free = (await one(`select id from public.csat_item_attempts where user_id = $1 and goal_id is null limit 1`, [A])).id
    await as('authenticated', A, () => db.query(`update public.csat_item_attempts set error_cause = 'parsing' where id = $1`, [free]))
    await as('authenticated', A, () => db.query(`update public.csat_item_attempts set error_cause = 'timing' where id = $1`, [row]))
  })

  it('T11 account deletion cascade: attempts and revisions of that user go together, FK NO ACTION does not block', async () => {
    await db.query('delete from auth.users where id = $1', [A])
    assert.equal(await nAttempts(A), 0)
    assert.equal((await one('select count(*)::int n from public.reading_goal_revision where user_id = $1', [A])).n, 0)
    assert.ok((await nAttempts(B)) >= 1)
    assert.equal((await one('select count(*)::int n from public.csat_item_attempts where goal_id = $1', [goalB])).n, 1)
  })
})
