// apps/web/src/app/kids/_data/__tests__/learning-schedule.pglite.test.ts
// @vitest-environment node
// Exact proposed SQL on isolated PostgreSQL only; no connected DB writes.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
const guardian = '11111111-1111-4111-8111-111111111111', other = '99999999-9999-4999-8999-999999999999', child = '22222222-2222-4222-8222-222222222222', fresh = '33333333-3333-4333-8333-333333333333'
const sql = readFileSync(resolve(process.cwd(), '../../supabase/migrations/20261208160000_play_learning_schedule.sql'), 'utf8')
let db: PGlite
const write = (days: unknown, start: number | null = null, end: number | null = null, owner = guardian, id = child) => db.query('SELECT public.play_learning_schedule_write($1,$2,$3,$4,$5)', [owner, id, days, start, end])
beforeAll(async () => {
  db = new PGlite()
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE SCHEMA auth;
   CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT nullif(current_setting('test.uid',true),'')::uuid$$;
   CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$SELECT current_setting('test.role',true)$$;
   GRANT USAGE ON SCHEMA auth TO authenticated,service_role;
   CREATE TABLE public.kids_child_profiles(id uuid PRIMARY KEY,guardian_id uuid NOT NULL,UNIQUE(id,guardian_id));
   INSERT INTO public.kids_child_profiles VALUES('${child}','${guardian}'),('${fresh}','${guardian}');
   CREATE TABLE public.kids_guardian_settings(child_id uuid PRIMARY KEY,guardian_id uuid NOT NULL,daily_limit smallint NOT NULL DEFAULT 30,equipped jsonb NOT NULL DEFAULT '{}'::jsonb,updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),FOREIGN KEY(child_id,guardian_id) REFERENCES public.kids_child_profiles(id,guardian_id));
   ALTER TABLE public.kids_guardian_settings ENABLE ROW LEVEL SECURITY;
   CREATE POLICY kids_guardian_settings_read ON public.kids_guardian_settings FOR SELECT TO authenticated USING(guardian_id=(SELECT auth.uid()));
   GRANT SELECT ON public.kids_guardian_settings TO authenticated;
   INSERT INTO public.kids_guardian_settings VALUES('${child}','${guardian}',45,'{"seat":"shell-seat"}','2026-12-08T01:00:00Z');
   SELECT set_config('test.role','service_role',false); SELECT set_config('test.uid','${guardian}',false);`)
  await db.exec(sql)
}, 60000)
afterAll(async () => { await db?.close() })
describe('exact guardian preference migration on isolated PostgreSQL', () => {
  it('adds compatible defaults without touching original settings or stamps', async () => {
    expect((await db.query("SELECT daily_limit,equipped,updated_at='2026-12-08T01:00:00Z'::timestamptz AS unchanged,learning_days,learning_start_minute,learning_end_minute FROM public.kids_guardian_settings")).rows).toEqual([{ daily_limit: 45, equipped: { seat: 'shell-seat' }, unchanged: true, learning_days: [1,2,3,4,5,6,7], learning_start_minute: null, learning_end_minute: null }])
  })
  it('normalizes days, preserves daily limit/equipped, and writes new settings with legacy defaults', async () => {
    await write([7,1], 0, 1439)
    expect((await db.query('SELECT learning_days,daily_limit,equipped FROM public.kids_guardian_settings WHERE child_id=$1',[child])).rows).toEqual([{ learning_days: [1,7], daily_limit: 45, equipped: { seat: 'shell-seat' } }])
    await write([2], null, null, guardian, fresh)
    expect((await db.query('SELECT learning_days,daily_limit,equipped FROM public.kids_guardian_settings WHERE child_id=$1',[fresh])).rows).toEqual([{ learning_days: [2], daily_limit: 30, equipped: {} }])
  })
  it.each([[[],null,null], [[1,1],null,null], [[0],null,null], [[8],null,null], [[null],null,null], [null,null,null], [[1],null,100], [[1],100,null], [[1],200,200], [[1],201,200], [[1],-1,100], [[1],1,1440]] as const)('rejects invalid preference %j', async (days,start,end) => { await expect(write(days,start,end)).rejects.toThrow() })
  it('enforces ownership and the service writer role', async () => {
    await expect(write([1], null, null, other)).rejects.toThrow('Child ownership')
    await db.query("SELECT set_config('test.role','authenticated',false)")
    try { await expect(write([1])).rejects.toThrow('Server writer') } finally { await db.query("SELECT set_config('test.role','service_role',false)") }
  })
  it('retains actual authenticated owner RLS reads while denying direct writes and RPC execute', async () => {
    expect((await db.query("SELECT has_function_privilege('authenticated','play_learning_schedule_write(uuid,uuid,integer[],integer,integer)','EXECUTE') permitted")).rows).toEqual([{ permitted: false }])
    try {
      await db.exec('SET ROLE authenticated')
      expect((await db.query('SELECT child_id FROM public.kids_guardian_settings')).rows).toHaveLength(2)
      await expect(db.query('UPDATE public.kids_guardian_settings SET learning_days=ARRAY[1]')).rejects.toThrow('permission denied')
      await db.query("SELECT set_config('test.uid',$1,false)",[other])
      expect((await db.query('SELECT child_id FROM public.kids_guardian_settings')).rows).toEqual([])
    } finally { await db.exec('RESET ROLE') }
  })
  it('does not redefine curriculum, rewards, course or mastery contracts', () => {
    expect(sql).not.toMatch(/CREATE(?: OR REPLACE)? FUNCTION public\.(?:play_curriculum_write|play_rewards_write|kids_curriculum_write)/)
    expect(sql).not.toMatch(/\b(?:DELETE|DROP|TRUNCATE)\s+(?:TABLE|FROM|COLUMN|FUNCTION)\b/i)
  })
})
