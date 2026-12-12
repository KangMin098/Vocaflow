// apps/web/src/lib/course/__tests__/persistence.test.ts
// Canonical SQL in isolated PostgreSQL (PGlite). Auth/source/grade dependencies are fixtures.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { CourseOutcome } from '../model'

const UID = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
const OTHER = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'
const ARTICLE = '11111111-1111-1111-1111-111111111111'
const ITEM1 = '22222222-2222-2222-2222-222222222222'
const ITEM2 = '33333333-3333-3333-3333-333333333333'
let db: PGlite
let attempt: string
type RpcValue = CourseOutcome & { courses: unknown[]; outcomes: CourseOutcome[]; enrollment: { budget_minutes: number }; outcome: CourseOutcome; items: { id: string }[]; correct: boolean }
async function value<T = RpcValue>(sql: string, params: unknown[] = []): Promise<T> {
  const result = await db.query<{ value: T }>(sql, params)
  return result.rows[0]?.value
}

beforeAll(async () => {
  db = new PGlite()
  await db.exec(`
    create role anon; create role authenticated; create schema auth;
    create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
    create table public.user_profiles(user_id uuid primary key,status text);
    create table public.textbook_volume_renders(series text,step integer,status text,band integer default 2);
    create table public.library_articles(id uuid primary key,status text,display_only boolean);
    create table public.csat_dcp_items(id uuid primary key,ref_id uuid,kind text,type text,paragraph_idx integer,payload jsonb,answer_key jsonb,v_level integer default 2);
    create table public.csat_item_attempts(id uuid primary key default gen_random_uuid(),user_id uuid,dcp_item_id uuid,is_correct boolean);
    create function public.csat_source_is_eligible(uuid) returns boolean language sql as $$select true$$;
    create function public.grade_dcp_item(p_item_id uuid,p_answer jsonb) returns jsonb language plpgsql as $$
      declare aid uuid; begin
      insert into csat_item_attempts(user_id,dcp_item_id,is_correct) values(auth.uid(),p_item_id,(p_answer->>'choice')::int=1) returning id into aid;
      return jsonb_build_object('correct',(p_answer->>'choice')::int=1,'attempt_id',aid,'answer_key',jsonb_build_object('answer',1)); end $$;
  `)
  await db.exec(readFileSync(resolve(process.cwd(), '../../supabase/migrations/20261207090000_course_progress.sql'), 'utf8'))
  await db.query('insert into auth.users values ($1),($2)', [UID, OTHER])
  await db.query("insert into user_profiles values ($1,'active'),($2,'active')", [UID, OTHER])
  await db.exec("insert into textbook_volume_renders values ('reading',2,'published');")
  await db.query("insert into library_articles values ($1,'published',false)", [ARTICLE])
  await db.query("insert into csat_dcp_items values ($1,$3,'article','topic',0,'{}','{\"answer\":1}'),($2,$3,'article','topic',1,'{}','{\"answer\":1}')", [ITEM1, ITEM2, ARTICLE])
  const units = [{ id: 'u1', goal: '구조 찾기', wordTags: [], structureTags: [], steps: [
    { id: 's1', activity: 'syntax', materialId: ARTICLE, itemIds: [ITEM1, ITEM2], minutes: 10 },
    { id: 's2', activity: 'check', materialId: ARTICLE, itemIds: [ITEM2], minutes: 10 },
  ] }]
  await db.query("insert into course_definitions(id,series,volume_step,title,units,published) values ('reading-2','reading',2,'읽기',$1,true)", [JSON.stringify(units)])
  await db.query("select set_config('test.uid',$1,false)", [UID])
}, 30000)
afterAll(async () => { await db?.close() })

describe.sequential('course persistence', () => {
  it('registers idempotently and preserves enrollment while budget changes', async () => {
    await value("select course_register('reading-2',20) as value")
    await value("select course_register('reading-2',40) as value")
    expect(await value('select count(*)::int as value from user_course_enrollments')).toBe(1)
    expect((await value('select course_snapshot() as value')).enrollment.budget_minutes).toBe(40)
    await expect(value("select course_register('reading-2',80) as value")).rejects.toThrow('Invalid time budget')
  })
  it('opens a stable queue without leaking answer keys and resumes the same attempt', async () => {
    const opened = await value("select course_open_step('reading-2','u1','s1') as value")
    attempt = opened.outcome.attempt_id
    expect(opened.items.map((i: { id: string }) => i.id)).toEqual([ITEM1, ITEM2])
    expect(opened.items[0]).not.toHaveProperty('answer_key')
    expect((await value("select course_open_step('reading-2','u1','s1') as value")).outcome.attempt_id).toBe(attempt)
  })
  it('rejects ungraded completion and grading a future item', async () => {
    await expect(value("select course_save_outcome($1,0,'completed',1,10) as value", [attempt])).rejects.toThrow('Grade receipt required')
    await expect(value("select course_grade_item($1,$2,'{\"choice\":1}') as value", [attempt, ITEM2])).rejects.toThrow('Course item changed')
    expect(await value('select count(*)::int as value from csat_item_attempts')).toBe(0)
  })
  it('stores the original grade once even if a response is lost or retried with another answer', async () => {
    const first = await value("select course_grade_item($1,$2,'{\"choice\":2}') as value", [attempt, ITEM1])
    const retry = await value("select course_grade_item($1,$2,'{\"choice\":1}') as value", [attempt, ITEM1])
    expect(retry.attempt_id).toBe(first.attempt_id)
    expect(retry.correct).toBe(false)
    expect(await value('select count(*)::int as value from csat_item_attempts')).toBe(1)
  })
  it('persists exact next question, accepts identical retry and refuses stale rewind', async () => {
    const saved = await value("select course_save_outcome($1,0,'paused',1,100) as value", [attempt])
    expect(saved.resume).toEqual({ index: 1, itemId: ITEM2 })
    expect((await value("select course_save_outcome($1,0,'paused',1,100) as value", [attempt])).revision).toBe(1)
    await expect(value("select course_save_outcome($1,0,'paused',0,50) as value", [attempt])).rejects.toThrow('Course checkpoint changed')
    expect((await value("select course_open_step('reading-2','u1','s1') as value")).outcome.resume.itemId).toBe(ITEM2)
  })
  it('binds attempts to the authenticated owner', async () => {
    await db.query("select set_config('test.uid',$1,false)", [OTHER])
    await expect(value("select course_grade_item($1,$2,'{\"choice\":1}') as value", [attempt, ITEM2])).rejects.toThrow('Course attempt unavailable')
    await expect(value("select course_save_outcome($1,1,'skipped',1,100) as value", [attempt])).rejects.toThrow('Course attempt unavailable')
    expect((await value('select course_snapshot() as value')).outcomes).toEqual([])
    await db.query("select set_config('test.uid',$1,false)", [UID])
  })
  it('finishes once and does not allow late writes to reopen completion', async () => {
    await value("select course_grade_item($1,$2,'{\"choice\":1}') as value", [attempt, ITEM2])
    const done = await value("select course_save_outcome($1,1,'completed',2,200) as value", [attempt])
    expect(done.status).toBe('completed')
    expect(done.evidence).toHaveLength(2)
    expect(done.evidence[0]).not.toHaveProperty('correct')
    expect((await value("select course_save_outcome($1,1,'completed',2,200) as value", [attempt])).revision).toBe(2)
    await expect(value("select course_save_outcome($1,2,'paused',0,200) as value", [attempt])).rejects.toThrow('Course checkpoint changed')
    expect(await value('select count(*)::int as value from csat_item_attempts')).toBe(2)
  })
  it('prevents enrolled metadata mutation and pauses access after publication withdrawal', async () => {
    await expect(db.exec("update course_definitions set units='[{}]' where id='reading-2'")).rejects.toThrow('Enrolled course metadata is immutable')
    await db.exec("update textbook_volume_renders set status='withdrawn'")
    await expect(value("select course_open_step('reading-2','u1','s1') as value")).rejects.toThrow('Course step unavailable')
    expect((await value('select course_snapshot() as value')).courses).toEqual([])
    await db.exec("update textbook_volume_renders set status='published'")
    await db.exec("update course_definitions set published=false")
    await expect(value("select course_register('reading-2',20) as value")).rejects.toThrow('Course unavailable')
    await value('select course_register(null,20) as value')
    expect((await value('select course_snapshot() as value')).enrollment).toBeNull()
    await db.exec("update course_definitions set published=true")
  })
  it('hides and refuses enrollment when a source is no longer eligible for delivery', async () => {
    await db.exec('update library_articles set display_only=true')
    expect((await value('select course_snapshot() as value')).courses).toEqual([])
    await expect(value("select course_register('reading-2',20) as value")).rejects.toThrow('Course unavailable')
    await db.exec('update library_articles set display_only=false')
  })
  it('offers free learning without deleting course progress', async () => {
    await value('select course_register(null,20) as value')
    expect((await value('select course_snapshot() as value')).enrollment).toBeNull()
    expect(await value('select count(*)::int as value from course_activity_outcomes')).toBe(1)
    await value("select course_register('reading-2',60) as value")
    expect((await value('select course_snapshot() as value')).outcomes[0].status).toBe('completed')
  })
  it('keeps a skipped step available for an explicit return', async () => {
    const opened = await value("select course_open_step('reading-2','u1','s2') as value")
    await value("select course_save_outcome($1,0,'skipped',0,50) as value", [opened.outcome.attempt_id])
    const reopened = await value("select course_open_step('reading-2','u1','s2') as value")
    expect(reopened.outcome.status).toBe('paused')
    expect(reopened.outcome.attempt_id).toBe(opened.outcome.attempt_id)
    expect(reopened.outcome.resume.itemId).toBe(ITEM2)
  })
  it('denies anonymous RPC and direct authenticated table writes', async () => {
    await db.exec('set role anon')
    await expect(value('select course_snapshot() as value')).rejects.toThrow('permission denied')
    await db.exec('reset role; set role authenticated')
    await expect(db.exec("update user_course_enrollments set active=false")).rejects.toThrow('permission denied')
    await expect(value("select course_step_metadata('reading-2','u1','s1') as value")).rejects.toThrow('permission denied')
    await db.exec('reset role')
  })
})
