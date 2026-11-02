// scripts/db/r0-article-feedback-receipt/verify-isolated.test.mjs
//
// T-0502: applies proposal.sql (exact bytes) to an isolated in-memory PGlite only. No shared DB, MCP or Auth. Synthetic data only.
//   node --test scripts/db/r0-article-feedback-receipt/verify-isolated.test.mjs
//
// Composition (T-0424 / T-0380 harness pattern):
//   · Real bytes applied unchanged: 20261101235535_r0_reading_goal_revision.sql, 20261027201103_r0_submit_article_practice.sql,
//     and the T-0424 PROPOSAL scripts/db/r0-practice-goal-binding/proposal.sql (submit_article_practice_with_goal, goal columns).
//   · Synthetic stand-ins: auth.users / auth.uid() / API roles / Supabase default privileges, csat_item_attempts (+ cia_owner FOR ALL),
//     user_profiles, quiz_questions, csat_dcp_items, library_articles, texts, get_chapter_content, article_practice_items
//     (same projection + published/copyright/uid conditions as production, minus the reviewed-hash list) and a grade_dcp_item STUB
//     that follows the production return rule for choice items: correct → strip-nulls explanation fields only (NO answer),
//     wrong → the full answer_key (incl. answer 1..5); one attempt insert per call; test-only fault modes.
//   · The real grade_dcp_item / getter hashes / RLS of production are NOT proven here. Single connection: lock contention NOT_RUN.
// R0_AFR_PROPOSAL=<path> swaps in a mutated proposal (mutation check: the suite must then fail).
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

const PROPOSAL = fs.readFileSync(process.env.R0_AFR_PROPOSAL ? path.resolve(process.env.R0_AFR_PROPOSAL) : path.join(HERE, 'proposal.sql'))
const WITHDRAW = fs.readFileSync(path.join(HERE, 'withdraw.sql'))
const GOAL_MIG = fs.readFileSync(path.join(REPO, 'supabase/migrations/20261101235535_r0_reading_goal_revision.sql'))
const SUBMIT_MIG = fs.readFileSync(path.join(REPO, 'supabase/migrations/20261027201103_r0_submit_article_practice.sql'))
const GOAL_PROPOSAL = fs.readFileSync(path.join(REPO, 'scripts/db/r0-practice-goal-binding/proposal.sql'))
export const PROPOSAL_SHA256 = createHash('sha256').update(PROPOSAL).digest('hex')

const A = 'aaaaaaaa-0000-4000-8000-000000000001'
const B = 'bbbbbbbb-0000-4000-8000-000000000002'
const ART = 'a0000000-0000-4000-8000-000000000001'
const ITEM = 'd0000000-0000-4000-8000-000000000001'
const TXT_A = 'c0000000-0000-4000-8000-00000000000a'
const TXT_B = 'c0000000-0000-4000-8000-00000000000b'
const NOPE = 'eeeeeeee-0000-4000-8000-00000000000e'
const BODY = 'Synthetic body one.'
const PAYLOAD = { passage: 'Synthetic passage.', stem_ko: '글의 제목으로 가장 적절한 것은?', choices: ['c1', 'c2', 'c3', 'c4', 'c5'], choice_language: 'en', secret_note: 'not public' }
const PRESENTED = { passage: PAYLOAD.passage, stem_ko: PAYLOAD.stem_ko, choices: PAYLOAD.choices, choice_language: 'en' }
const KEY = { answer: 2, explanation_ko: '정답 해설', explanation_writer: '출제 의도', rationale_ko: null }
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
create table public.csat_dcp_items (id uuid primary key, ref_id uuid, kind text, type text, paragraph_idx int, payload jsonb, answer_key jsonb);
create table public.library_articles (id uuid primary key, content text, status text, copyright_safe_in_kr boolean);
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
-- production projection & conditions (minus the reviewed hash list): answer-free payload subset
create function public.article_practice_items(p_article_id uuid) returns table (id uuid, type text, paragraph_idx int, payload jsonb)
language sql stable security definer set search_path = public as $$
  select d.id, d.type, d.paragraph_idx, jsonb_strip_nulls(jsonb_build_object('passage', d.payload->'passage', 'stem_ko', d.payload->'stem_ko',
         'choices', d.payload->'choices', 'choice_language', d.payload->'choice_language'))
    from public.csat_dcp_items d join public.library_articles a on a.id = d.ref_id
   where auth.uid() is not null
     and not exists (select 1 from public.user_profiles up where up.user_id = auth.uid() and up.status in ('suspended','deleted'))
     and d.ref_id = p_article_id and d.kind = 'article' and a.status = 'published' and a.copyright_safe_in_kr is true
   order by d.type, d.id $$;
-- STUB of grade_dcp_item following the production choice rule (20260920120000): correct → explanations only, wrong → full key
create function public.grade_dcp_item(p_item_id uuid, p_answer jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare it record; v_id uuid; v_ok boolean; f public.test_fault; v_key jsonb;
begin
  select type, answer_key, ref_id into it from public.csat_dcp_items where id = p_item_id;
  if (p_answer->>'choice') !~ '^[1-5]$' then raise exception 'Bad choice'; end if;
  v_ok := (p_answer->>'choice')::int = (it.answer_key->>'answer')::int;
  insert into public.csat_item_attempts (user_id, dcp_item_id, text_id, is_correct, item_role)
    values (auth.uid(), p_item_id, case when exists (select 1 from public.test_fault where mode = 'other_text') then gen_random_uuid() else it.ref_id end, v_ok, 'practice')
    returning id into v_id;   -- fault other_text: the inserted attempt carries a different text_id (not this article)
  v_key := case when v_ok then jsonb_strip_nulls(jsonb_build_object('explanation_ko', it.answer_key->>'explanation_ko',
             'explanation_writer', it.answer_key->>'explanation_writer', 'rationale_ko', it.answer_key->>'rationale_ko'))
           else it.answer_key end;
  select * into f from public.test_fault limit 1;
  if f.mode = 'foreign_attempt' then v_id := f.ref; end if;
  if f.mode = 'bad_answer' then v_key := v_key || '{"answer": 9}'; end if;
  if f.mode = 'flip_correct' then v_ok := not v_ok; end if;   -- returned correct differs from the inserted attempt
  if f.mode = 'no_key' then return jsonb_build_object('correct', v_ok, 'attempt_id', v_id); end if;
  return jsonb_build_object('correct', v_ok, 'attempt_id', v_id, 'answer_key', v_key);
end $$;
`

let db
async function as(role, sub, fn) {
  await db.exec(`set role ${role}`)
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [sub ?? ''])
  try { return await fn() } finally {
    await db.exec('reset role')
    await db.query(`select set_config('request.jwt.claim.sub', '', false)`)
  }
}
const one = async (sql, params = []) => (await db.query(sql, params)).rows[0]
const count = async (sql, params = []) => (await one(sql, params)).n
const nAttempts = () => count('select count(*)::int n from public.csat_item_attempts')
const nReceipts = () => count('select count(*)::int n from public.article_practice_receipt')
const receipted = (sub, txt, choice, presented = PRESENTED) =>
  as('authenticated', sub, async () => (await one('select public.submit_article_practice_receipted($1, $2, $3, $4, $5) r', [ART, txt, ITEM, choice, presented])).r)
const legacy = (sub, txt, choice) =>
  as('authenticated', sub, async () => (await one('select public.submit_article_practice($1, $2, $3, $4) r', [ART, txt, ITEM, choice])).r)
const read = (sub, id) => as('authenticated', sub, async () => (await one('select public.get_article_practice_receipt($1) r', [id])).r)
const fault = async (mode, ref = null) => {
  await db.exec('delete from public.test_fault')
  if (mode) await db.query('insert into public.test_fault values ($1, $2)', [mode, ref])
}
const READY_KEYS = ['articleId', 'attemptId', 'capturedAt', 'correct', 'currentFeedbackChanged', 'feedbackRevisionId', 'itemType', 'presentation', 'returned', 'schema', 'state', 'submittedChoiceIndex']
const rejects = async (p, re) => { await assert.rejects(p, (e) => { assert.match(String(e.message), re); return true }) }

before(async () => {
  db = new PGlite()
  await db.exec(BOOTSTRAP)
  await db.exec(GOAL_MIG.toString('utf8'))
  await db.exec(SUBMIT_MIG.toString('utf8'))
  await db.exec(GOAL_PROPOSAL.toString('utf8'))
  await db.exec(PROPOSAL.toString('utf8'))
  await db.exec(`insert into auth.users (id) values ('${A}'), ('${B}')`)
  await db.exec(`insert into public.user_profiles values ('${A}', 'active'), ('${B}', 'active')`)
  await db.query(`insert into public.library_articles values ($1, $2, 'published', true)`, [ART, BODY])
  await db.query(`insert into public.csat_dcp_items values ($1, $2, 'article', 'title', 0, $3, $4)`, [ITEM, ART, PAYLOAD, KEY])
  await db.query(`insert into public.texts values ($1, $2, $3, $4), ($5, $6, $3, $4)`, [TXT_A, A, `article:${ART}`, BODY, TXT_B, B])
})
after(async () => { await db?.close() })

describe('Core2 article-practice feedback receipt (isolated PGlite, synthetic)', { concurrency: false }, () => {
  let wrongId, rightId, legacyId

  it('T01 shape: private table (RLS on, no policy, no API privileges), cascade FKs, immutable trigger, EXECUTE only for authenticated', async () => {
    const t = await one(`select relrowsecurity rls from pg_class where oid = 'public.article_practice_receipt'::regclass`)
    assert.equal(t.rls, true)
    assert.equal(await count(`select count(*)::int n from pg_policies where tablename = 'article_practice_receipt'`), 0)
    for (const role of ['anon', 'authenticated', 'service_role']) {
      for (const p of ['SELECT', 'INSERT', 'UPDATE', 'DELETE']) {
        assert.equal((await one(`select has_table_privilege($1, 'public.article_practice_receipt', $2) v`, [role, p])).v, false, `${role} ${p}`)
      }
    }
    const fks = (await db.query(`select confrelid::regclass::text t, confdeltype d from pg_constraint where conrelid = 'public.article_practice_receipt'::regclass and contype = 'f' order by 1`)).rows
    assert.deepEqual(fks, [{ t: 'auth.users', d: 'c' }, { t: 'csat_item_attempts', d: 'c' }])
    const fx = async (sig, role) => (await one(`select has_function_privilege($1, $2, 'EXECUTE') v`, [role, sig])).v
    const pub = ['public.submit_article_practice_receipted(uuid,uuid,uuid,int,jsonb)', 'public.submit_article_practice_with_goal_receipted(uuid,uuid,uuid,int,jsonb,uuid,int)', 'public.get_article_practice_receipt(uuid)']
    for (const s of pub) { assert.equal(await fx(s, 'authenticated'), true, s); assert.equal(await fx(s, 'anon'), false, s); assert.equal(await fx(s, 'service_role'), false, s) }
    for (const s of ['public.article_practice_receipt_capture(jsonb,uuid,uuid,uuid,int,text,jsonb,text)', 'public.article_practice_receipt_presentation(uuid,uuid,int,jsonb)', 'public.article_practice_receipt_immutable()']) {
      for (const r of ['anon', 'authenticated', 'service_role']) assert.equal(await fx(s, r), false, `${s} ${r}`)
    }
    assert.equal((await one(`select provolatile v from pg_proc where oid = 'public.get_article_practice_receipt(uuid)'::regprocedure`)).v, 's')
    // no "latest receipt" accessor exists: every receipt function needs an explicit id or a fresh submit
    assert.equal(await count(`select count(*)::int n from pg_proc where proname like '%receipt%' and pronargs = 0 and proname <> 'article_practice_receipt_immutable'`), 0)
  })

  it('T02 no answer/explanation before legitimate grading: the public getter is answer-free; a rejected submit leaves no rows', async () => {
    const g = await as('authenticated', A, async () => (await one('select payload from public.article_practice_items($1) where id = $2', [ART, ITEM])).payload)
    assert.deepEqual(g, PRESENTED)
    assert.equal(JSON.stringify(g).includes('answer'), false)
    assert.equal(JSON.stringify(g).includes('정답 해설'), false)
    await rejects(receipted(A, TXT_A, 0), /Bad choice/)
    await rejects(receipted(A, TXT_A, 6), /Bad choice/)
    assert.equal(await nAttempts(), 0)
    assert.equal(await nReceipts(), 0)
    assert.deepEqual(await read(A, NOPE), { state: 'not_found' })
  })

  it('T03 wrong answer: full key returned → answerIndex 0-based + explanations; submitted choice 0-based (choice conversion, end 5)', async () => {
    const r = await receipted(A, TXT_A, 5)
    assert.equal(r.correct, false)
    assert.equal(r.answer_key.answer, 2) // grade JSON unchanged (1-based)
    assert.equal(r.receipt.attemptId, r.attempt_id)
    wrongId = r.attempt_id
    const v = await read(A, wrongId)
    assert.deepEqual(Object.keys(v).sort(), READY_KEYS) // exactly 12 keys, no stored answer_key / private hash
    assert.equal(v.state, 'ready')
    assert.equal(v.schema, 'vocaflow.article-practice-receipt/1')
    assert.equal(v.submittedChoiceIndex, 4)
    assert.deepEqual(Object.keys(v.returned).sort(), ['answerIndex', 'explanation_ko', 'explanation_writer'])
    assert.deepEqual(v.returned, { answerIndex: 1, explanation_ko: '정답 해설', explanation_writer: '출제 의도' })
    assert.deepEqual(v.presentation, PRESENTED)
    assert.equal(v.correct, false)
    assert.equal(v.currentFeedbackChanged, false)
    assert.equal(JSON.stringify(v).includes('secret_note'), false)
  })

  it('T04 correct answer: explanations returned WITHOUT answer index (not inferred from correctness); choice end 1 → 0', async () => {
    await db.query(`update public.csat_dcp_items set answer_key = jsonb_set(answer_key, '{answer}', '1') where id = $1`, [ITEM])
    const r = await receipted(A, TXT_A, 1)
    assert.equal(r.correct, true)
    assert.equal('answer' in r.answer_key, false)
    rightId = r.attempt_id
    const v = await read(A, rightId)
    assert.deepEqual(Object.keys(v).sort(), READY_KEYS)
    assert.equal(v.submittedChoiceIndex, 0)
    assert.deepEqual(Object.keys(v.returned).sort(), ['explanation_ko', 'explanation_writer'])
    assert.deepEqual(v.returned, { explanation_ko: '정답 해설', explanation_writer: '출제 의도' })
    assert.equal('answerIndex' in v.returned, false)
    await db.query(`update public.csat_dcp_items set answer_key = $2 where id = $1`, [ITEM, KEY])
  })

  it('T05 old capture absent: legacy 4-arg submit still works, writes no receipt, reads as legacy_summary without content', async () => {
    const before = await nReceipts()
    const r = await legacy(A, TXT_A, 3)
    legacyId = r.attempt_id
    assert.equal(r.receipt, undefined)
    assert.equal(await nReceipts(), before)
    const v = await read(A, r.attempt_id)
    assert.deepEqual(Object.keys(v).sort(), ['attemptId', 'correct', 'respondedAt', 'state'])
    assert.equal(v.state, 'legacy_summary')
  })

  it('T06 old question/feedback remains after the current revision changes; history is never rewritten', async () => {
    await db.query(`update public.csat_dcp_items set payload = jsonb_set(payload, '{stem_ko}', '"바뀐 발문"'), answer_key = jsonb_set(answer_key, '{explanation_ko}', '"바뀐 해설"') where id = $1`, [ITEM])
    const v = await read(A, wrongId)
    assert.equal(v.presentation.stem_ko, PAYLOAD.stem_ko)
    assert.equal(v.returned.explanation_ko, '정답 해설')
    assert.equal(v.currentFeedbackChanged, true)
    await db.query(`update public.csat_dcp_items set payload = $2, answer_key = $3 where id = $1`, [ITEM, PAYLOAD, KEY])
    assert.equal((await read(A, wrongId)).currentFeedbackChanged, false)
  })

  it('T07 material change between load and submit: Presentation changed before grading, no attempt, no receipt', async () => {
    const [na, nr] = [await nAttempts(), await nReceipts()]
    await rejects(receipted(A, TXT_A, 2, { ...PRESENTED, choices: ['x1', 'c2', 'c3', 'c4', 'c5'] }), /Presentation changed/)
    await rejects(receipted(A, TXT_A, 2, { ...PRESENTED, extra: 1 }), /Presentation changed/)
    assert.equal(await nAttempts(), na)
    assert.equal(await nReceipts(), nr)
  })

  it('T08 failed capture leaves no orphan new attempt (whole call rolls back); known old attempts intact', async () => {
    const [na, nr] = [await nAttempts(), await nReceipts()]
    for (const [mode, ref] of [['bad_answer', null], ['no_key', null], ['foreign_attempt', wrongId], ['flip_correct', null], ['other_text', null]]) {
      await fault(mode, ref)
      await rejects(receipted(A, TXT_A, 5), /Receipt capture failed/)
      assert.equal(await nAttempts(), na, mode)
      assert.equal(await nReceipts(), nr, mode)
    }
    await fault(null)
    assert.equal((await read(A, wrongId)).state, 'ready')
  })

  it('T09 selected goal: binding and receipt refer to the SAME attempt; goal errors leave nothing', async () => {
    await as('authenticated', A, async () => one(`select public.reading_goal_append($1::uuid, 'create', null, null, 'C-RD1', 1) r`, [key(1)]))
    const goalId = (await one(`select goal_id from public.reading_goal_revision where user_id = $1 order by id desc limit 1`, [A])).goal_id
    const rev = (await one(`select max(revision)::int r from public.reading_goal_revision where goal_id = $1`, [goalId])).r
    const r = await as('authenticated', A, async () => (await one('select public.submit_article_practice_with_goal_receipted($1, $2, $3, $4, $5, $6, $7) r', [ART, TXT_A, ITEM, 5, PRESENTED, goalId, rev])).r)
    assert.deepEqual(r.goal, { goalId, revision: rev })
    assert.equal(r.receipt.attemptId, r.attempt_id)
    const row = await one('select goal_id, goal_revision from public.csat_item_attempts where id = $1', [r.attempt_id])
    assert.deepEqual(row, { goal_id: goalId, goal_revision: rev })
    assert.equal(await count('select count(*)::int n from public.article_practice_receipt where attempt_id = $1', [r.attempt_id]), 1)
    const [na, nr] = [await nAttempts(), await nReceipts()]
    await rejects(as('authenticated', A, async () => one('select public.submit_article_practice_with_goal_receipted($1, $2, $3, $4, $5, $6, $7) r', [ART, TXT_A, ITEM, 5, PRESENTED, goalId, rev + 7])), /Goal revision stale/)
    assert.equal(await nAttempts(), na)
    assert.equal(await nReceipts(), nr)
  })

  it('T10 repeated read writes 0 rows and changes nothing', async () => {
    const snap = async () => (await db.query('select * from public.article_practice_receipt order by attempt_id')).rows
    const s0 = await snap()
    const [na, nr] = [await nAttempts(), await nReceipts()]
    for (let i = 0; i < 5; i++) await read(A, wrongId)
    assert.equal(await nAttempts(), na)
    assert.equal(await nReceipts(), nr)
    assert.deepEqual(await snap(), s0)
  })

  it('T11 foreign actor (A→B) and nonexistent are indistinguishable; signed_out / invalid', async () => {
    assert.deepEqual(await read(B, wrongId), { state: 'not_found' })
    assert.deepEqual(await read(B, NOPE), { state: 'not_found' })
    assert.deepEqual(await read(null, wrongId), { state: 'signed_out' })
    assert.deepEqual(await read(A, null), { state: 'invalid' })
    // B cannot capture against A's text either
    await rejects(receipted(B, TXT_A, 2), /Text not available/)
  })

  it('T12 raw-table bypass denied for authenticated, anon and service_role (SELECT/INSERT/UPDATE/DELETE)', async () => {
    for (const role of ['authenticated', 'anon', 'service_role']) {
      await rejects(as(role, A, () => db.query('select * from public.article_practice_receipt')), /permission denied/)
      await rejects(as(role, A, () => db.query(`update public.article_practice_receipt set correct = true`)), /permission denied/)
      await rejects(as(role, A, () => db.query(`delete from public.article_practice_receipt`)), /permission denied/)
      await rejects(as(role, A, () => db.query(`insert into public.article_practice_receipt (attempt_id) values ($1)`, [NOPE])), /permission denied/)
    }
    // the owner-readable attempts table exposes no receipt content (no new column)
    const cols = (await db.query(`select column_name from information_schema.columns where table_name = 'csat_item_attempts'`)).rows.map((c) => c.column_name)
    assert.equal(cols.some((c) => /receipt|presentation|explanation/.test(c)), false)
  })

  it('T13 rights withdrawal / unknown rights / suspended account → withheld, no content', async () => {
    await db.query(`update public.library_articles set copyright_safe_in_kr = null where id = $1`, [ART])
    assert.deepEqual(await read(A, wrongId), { state: 'withheld', attemptId: wrongId })
    await db.query(`update public.library_articles set copyright_safe_in_kr = true, status = 'archived' where id = $1`, [ART])
    assert.deepEqual(await read(A, wrongId), { state: 'withheld', attemptId: wrongId })
    await db.query(`update public.library_articles set status = 'published' where id = $1`, [ART])
    await db.query(`update public.user_profiles set status = 'suspended' where user_id = $1`, [A])
    assert.deepEqual(await read(A, wrongId), { state: 'withheld', attemptId: wrongId })
    assert.deepEqual(await read(A, legacyId), { state: 'withheld', attemptId: legacyId }) // F4: account check precedes legacy_summary
    await rejects(receipted(A, TXT_A, 2), /Forbidden/)
    await db.query(`update public.user_profiles set status = 'active' where user_id = $1`, [A])
    assert.equal((await read(A, wrongId)).state, 'ready')
  })

  it('T14 immutable: even the table owner cannot UPDATE a receipt', async () => {
    await rejects(db.query(`update public.article_practice_receipt set correct = not correct where attempt_id = $1`, [wrongId]), /Receipt is immutable/)
  })

  it('T15 cascade: deleting the attempt (owner) or the account removes its receipt in the same statement', async () => {
    await as('authenticated', A, () => db.query('delete from public.csat_item_attempts where id = $1', [rightId]))
    assert.equal(await count('select count(*)::int n from public.article_practice_receipt where attempt_id = $1', [rightId]), 0)
    const r = await receipted(B, TXT_B, 2)
    assert.equal(await count('select count(*)::int n from public.article_practice_receipt where user_id = $1', [B]), 1)
    await db.query('delete from auth.users where id = $1', [B])
    assert.equal(await count('select count(*)::int n from public.article_practice_receipt where attempt_id = $1', [r.attempt_id]), 0)
  })

  it('T16 withdraw.sql: REVOKE only — capture/read no longer executable, rows kept, legacy 4-arg path still works', async () => {
    const nr = await nReceipts()
    await db.exec(WITHDRAW.toString('utf8'))
    await rejects(receipted(A, TXT_A, 2), /permission denied/)
    await rejects(read(A, wrongId), /permission denied/)
    assert.equal(await nReceipts(), nr)
    const r = await legacy(A, TXT_A, 2)
    assert.equal(typeof r.attempt_id, 'string')
  })
})
