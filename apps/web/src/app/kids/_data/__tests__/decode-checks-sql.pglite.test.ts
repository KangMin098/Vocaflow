// apps/web/src/app/kids/_data/__tests__/decode-checks-sql.pglite.test.ts
// @vitest-environment node
// 10.4 확인 기록 SQL(scripts/db/play-decode-checks · 승인 대기)을 격리된 WASM PostgreSQL 에서만 돌린다(Supabase 에 붙지 않는다).
// 앱 쪽 채점(scoreDecodeCheck)과 서버 계산 passed 가 같고, 쓰기는 서버 함수로만 · 차례대로 · 한 번만 되는지 본다.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { DECODE_POOL, GUARDIAN_READ_WORDS, pickDecodeItems, scoreDecodeCheck } from '@/lib/play-content/decode-check'

const dir = resolve(process.cwd(), '../../scripts/db/play-decode-checks')
const UP = readFileSync(resolve(dir, 'up.sql'), 'utf8'), DOWN = readFileSync(resolve(dir, 'down.sql'), 'utf8')
const guardian = '11111111-1111-4111-8111-111111111111', other = '22222222-2222-4222-8222-222222222222'
const kid = '33333333-3333-4333-8333-333333333333', otherKid = '44444444-4444-4444-8444-444444444444'
let db: PGlite

async function as(role: string, uid = '') { await db.exec(`SELECT set_config('test.role','${role}',false), set_config('test.uid','${uid}',false)`) }
function attemptArgs(n: number, correctCount: number) {
  const items = pickDecodeItems(kid, n, DECODE_POOL)
  const answers = items.map((item, i) => (i < correctCount ? item.answer : (item.answer + 1) % 3))
  const score = scoreDecodeCheck(items, answers)
  return { items, answers, score, args: [guardian, kid, n, '2026-12-26', JSON.stringify(items.map(i => i.word)), JSON.stringify(answers), score.correct, JSON.stringify(score.wrong), 30 + n] as unknown[] }
}
const WRITE = 'SELECT public.play_decode_check_write($1,$2,$3,$4::date,$5::jsonb,$6::jsonb,$7,$8::jsonb,$9) AS id'
const MARK = 'SELECT public.play_decode_check_mark_read($1,$2,$3,$4::jsonb) AS id'
const ISSUE = 'SELECT public.play_decode_check_issue($1,$2,$3,$4::jsonb,$5::jsonb)'
async function issue(a: ReturnType<typeof attemptArgs>) { await db.query(ISSUE, [guardian, kid, a.args[2], JSON.stringify(a.items.map(i => i.word)), JSON.stringify(a.items.map(i => i.choices))]) }

beforeAll(async () => {
  db = new PGlite()
  await db.exec(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role;CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT nullif(current_setting('test.uid',true),'')::uuid$$;
    CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$SELECT current_setting('test.role',true)$$;
    GRANT USAGE ON SCHEMA auth TO anon,authenticated,service_role;
    CREATE TABLE public.kids_child_profiles(id uuid PRIMARY KEY,guardian_id uuid NOT NULL,UNIQUE(id,guardian_id));
    INSERT INTO public.kids_child_profiles VALUES('${kid}','${guardian}'),('${otherKid}','${other}');`)
  await db.exec(UP)
})
afterAll(async () => { await db.close() })
beforeEach(async () => { await as('', ''); await db.exec('DELETE FROM public.play_decode_checks; DELETE FROM public.play_decode_check_issues') })

describe('play_decode_checks SQL', () => {
  it('server-computed passed equals the app score (8 of 10)', async () => {
    await as('service_role')
    for (const [n, correct] of [[1, 7], [2, 8]] as const) {
      const submission = attemptArgs(n, correct)
      const { args, score } = submission
      await issue(submission)
      await db.query(WRITE, args)
      const row = (await db.query<{ passed: boolean; correct: number }>('SELECT passed, correct FROM public.play_decode_checks WHERE attempt=$1', [n])).rows[0]
      expect(row).toEqual({ passed: score.passed, correct: score.correct })
    }
  })
  it('only service_role writes; attempts go in order; same resend passes, changed resend fails', async () => {
    const one = attemptArgs(1, 9)
    await as('authenticated', guardian)
    await expect(db.query(WRITE, one.args)).rejects.toThrow(/Server writer required/)
    await as('service_role')
    await expect(db.query(WRITE, attemptArgs(2, 9).args)).rejects.toThrow(/out of order/)
    await issue(one)
    const first = (await db.query<{ id: string }>(WRITE, one.args)).rows[0].id
    expect((await db.query<{ id: string }>(WRITE, one.args)).rows[0].id).toBe(first)
    const changed = [...one.args]; changed[8] = 99
    await expect(db.query(WRITE, changed)).rejects.toThrow(/Immutable/)
  })
  it('rejects bad shapes and someone else’s child', async () => {
    await as('service_role')
    const good = attemptArgs(1, 8).args
    const bad = (i: number, v: unknown) => { const a = [...good]; a[i] = v; return a }
    await expect(db.query(WRITE, bad(1, otherKid))).rejects.toThrow(/ownership/)
    await expect(db.query(WRITE, bad(4, JSON.stringify(['a', 'b'])))).rejects.toThrow(/Invalid decode check/)
    await expect(db.query(WRITE, bad(4, JSON.stringify(Array(10).fill('cat'))))).rejects.toThrow(/Invalid decode words/)
    await expect(db.query(WRITE, bad(5, JSON.stringify(Array(10).fill(3))))).rejects.toThrow(/Invalid decode answers/)
    await expect(db.query(WRITE, bad(7, JSON.stringify(['zzz', 'yyy'])))).rejects.toThrow(/wrong words/)
    await expect(db.query(WRITE, bad(6, 9))).rejects.toThrow(/Invalid decode check/) // 틀린 낱말 2 인데 맞은 수 9
  })
  it('rejects forged scores, wrong-word lists and unissued questions', async () => {
    await as('service_role')
    const one = attemptArgs(1, 8)
    await expect(db.query(WRITE, one.args)).rejects.toThrow(/issue required/)
    await issue(one)
    const forged = [...one.args]
    forged[5] = JSON.stringify(Array(10).fill(null)); forged[6] = 10; forged[7] = JSON.stringify([])
    await expect(db.query(WRITE, forged)).rejects.toThrow(/score mismatch/)
    const wrong = [...one.args]
    wrong[7] = JSON.stringify(one.items.slice(0, 2).map(i => i.word))
    await expect(db.query(WRITE, wrong)).rejects.toThrow(/score mismatch/)
    await expect(db.query(ISSUE, [guardian, kid, 1, JSON.stringify(one.items.map(i => i.word)), JSON.stringify(one.items.map(i => [...i.choices].reverse()))])).rejects.toThrow(/issue conflict/)
    await db.query(WRITE, one.args)
  })
  it('freezes all choices and derives answer positions, rejecting invalid question sets', async () => {
    await as('service_role')
    const one = attemptArgs(1, 8)
    const words = JSON.stringify(one.items.map(item => item.word))
    const choices = one.items.map(item => item.choices)
    const invalid = choices.map(row => [...row]); invalid[0] = [one.items[0].word, one.items[0].word, 'other']
    await expect(db.query(ISSUE, [guardian,kid,1,words,JSON.stringify(invalid)])).rejects.toThrow(/Invalid decode choices/)
    await issue(one)
    const row = (await db.query<{ choices: string[][]; answer_key: number[] }>('SELECT choices, answer_key FROM public.play_decode_check_issues')).rows[0]
    expect(row.choices).toEqual(choices)
    expect(row.answer_key).toEqual(one.items.map(item => item.answer))
    await db.query(WRITE, one.args)
  })
  it('does not expose issued answer keys to guardians', async () => {
    await as('service_role'); await issue(attemptArgs(1, 8)); await db.exec('SET ROLE authenticated'); await as('authenticated', guardian)
    await expect(db.query('SELECT * FROM public.play_decode_check_issues')).rejects.toThrow(/permission denied/)
    await expect(db.query(ISSUE, [guardian,kid,1,JSON.stringify(Array(10).fill('cat')),JSON.stringify(Array(10).fill(['cat','dog','pig']))])).rejects.toThrow(/permission denied/)
    await db.exec('RESET ROLE')
  })
  it('guardian read: once per child, 1..5 words from that check, guardian can read rows but not write', async () => {
    await as('service_role')
    const one = attemptArgs(1, 6), two = attemptArgs(2, 9)
    await issue(one); await db.query(WRITE, one.args); await issue(two); await db.query(WRITE, two.args)
    const words = one.items.slice(0, GUARDIAN_READ_WORDS).map(i => i.word)
    await expect(db.query(MARK, [guardian, kid, 1, JSON.stringify([...words, one.items[5].word])])).rejects.toThrow(/Invalid guardian read/)
    await expect(db.query(MARK, [guardian, kid, 1, JSON.stringify(['notthere'])])).rejects.toThrow(/read words/)
    const id = (await db.query<{ id: string }>(MARK, [guardian, kid, 1, JSON.stringify(words)])).rows[0].id
    expect((await db.query<{ id: string }>(MARK, [guardian, kid, 1, JSON.stringify(words)])).rows[0].id).toBe(id)
    await expect(db.query(MARK, [guardian, kid, 2, JSON.stringify([two.items[0].word])])).rejects.toThrow(/already recorded/)
    await db.exec('SET ROLE authenticated'); await as('authenticated', guardian)
    expect((await db.query('SELECT 1 FROM public.play_decode_checks')).rows).toHaveLength(2)
    await expect(db.query("UPDATE public.play_decode_checks SET correct=10")).rejects.toThrow(/permission denied/)
    await as('authenticated', other)
    expect((await db.query('SELECT 1 FROM public.play_decode_checks')).rows).toHaveLength(0)
    await db.exec('RESET ROLE')
  })
  it('down.sql removes both functions and the table', async () => {
    const fresh = new PGlite()
    await fresh.exec(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role;CREATE SCHEMA auth;
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT null::uuid$$;
      CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$SELECT ''$$;
      CREATE TABLE public.kids_child_profiles(id uuid PRIMARY KEY,guardian_id uuid NOT NULL,UNIQUE(id,guardian_id));`)
    await fresh.exec(UP); await fresh.exec(DOWN)
    const left = await fresh.query("SELECT 1 FROM pg_proc WHERE proname LIKE 'play_decode_check%' UNION ALL SELECT 1 FROM pg_class WHERE relname = 'play_decode_checks'")
    expect(left.rows).toHaveLength(0)
    await fresh.close()
  })
})
