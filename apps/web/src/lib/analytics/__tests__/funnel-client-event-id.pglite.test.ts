// apps/web/src/lib/analytics/__tests__/funnel-client-event-id.pglite.test.ts
// @vitest-environment node
// 20261112120000_funnel_events_client_event_id 전문을 PGlite(dev DB 아님)에 실행 —
// 멱등 키 충돌 무시 · 옛 3인자 호출 호환 · 단일 오버로드 · EXECUTE 보존 · 정확 중복은 집계에서만 접힘(원본 보존).
import fs from 'node:fs'
import path from 'node:path'

import { PGlite } from '@electric-sql/pglite'
import { describe, expect, it } from 'vitest'

const SQL = fs.readFileSync(
  path.resolve(process.cwd(), '../../supabase/migrations/20261112120000_funnel_events_client_event_id.sql'),
  'utf8',
)
const U1 = '11111111-1111-4111-8111-111111111111'
const K = '3f2b8c1e-9a4d-4c7b-8e21-0a1b2c3d4e5f'

// 적용 직전 dev 실측 형태(2026-11-12) — anon_id 없음 · 3인자 함수 · 내장 ACL.
async function boot(): Promise<PGlite> {
  const db = new PGlite()
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    create table public.funnel_events (
      id bigint generated always as identity primary key,
      occurred_at timestamptz not null default now(),
      user_id uuid references auth.users(id) on delete set null,
      event text not null, surface text, meta jsonb not null default '{}'::jsonb);
    create function public.record_funnel_event(p_event text, p_surface text default null, p_meta jsonb default '{}'::jsonb)
      returns bigint language plpgsql security definer set search_path to 'public' as $f$
      declare v_uid uuid := auth.uid(); v_id bigint;
      begin if v_uid is null then return null; end if;
        insert into funnel_events (user_id, event, surface, meta) values (v_uid, p_event, p_surface, coalesce(p_meta, '{}'::jsonb)) returning id into v_id;
        return v_id; end; $f$;
    revoke all on function public.record_funnel_event(text, text, jsonb) from public;
    grant execute on function public.record_funnel_event(text, text, jsonb) to anon, authenticated, service_role;
    create function public.funnel_summary(p_days integer default 30) returns table(event text, subjects bigint, events bigint)
      language sql stable security definer set search_path to 'public' as $f$
      select e.event, count(distinct e.user_id), count(*) from funnel_events e
      where e.occurred_at > now() - make_interval(days => greatest(p_days, 1)) group by e.event $f$;
    revoke all on function public.funnel_summary(integer) from public;
    grant execute on function public.funnel_summary(integer) to service_role;
    insert into auth.users values ('${U1}');
    -- 키 도입 전 정확 중복 3행(같은 시각·주체·이벤트·표면·meta) + 다른 meta 1행
    insert into public.funnel_events (occurred_at, user_id, event, surface, meta) values
      (now(), '${U1}', 'csat_workspace_opened', 'csat', '{"a":1}'),
      (now(), '${U1}', 'csat_workspace_opened', 'csat', '{"a":1}'),
      (now(), '${U1}', 'csat_workspace_opened', 'csat', '{"a":1}'),
      (now(), '${U1}', 'csat_workspace_opened', 'csat', '{"a":2}');
  `)
  await db.exec(SQL)
  await db.exec(`select set_config('test.uid', '${U1}', false)`)
  return db
}

describe('funnel_events client_event_id 마이그레이션(PGlite)', () => {
  it('같은 키 두 번 → 한 행 · 두 번째는 NULL · 키 없는 호출은 매번 기록', async () => {
    const db = await boot()
    const a = await db.query<{ id: number | null }>(`select public.record_funnel_event('visit', 'landing', '{}'::jsonb, '${K}') as id`)
    const b = await db.query<{ id: number | null }>(`select public.record_funnel_event('visit', 'landing', '{}'::jsonb, '${K}') as id`)
    expect(a.rows[0]!.id).not.toBeNull()
    expect(b.rows[0]!.id).toBeNull()
    await db.exec(`select public.record_funnel_event('visit'); select public.record_funnel_event('visit', 'x', '{}'::jsonb);`)
    const n = await db.query<{ n: number }>(`select count(*)::int as n from funnel_events where event = 'visit'`)
    expect(n.rows[0]!.n).toBe(3)
    await db.close()
  })

  it('오버로드 하나 · EXECUTE anon/authenticated/service_role · PUBLIC 없음 · funnel_summary ACL 보존', async () => {
    const db = await boot()
    const fns = await db.query<{ sig: string; acl: string }>(
      `select p.oid::regprocedure::text as sig, p.proacl::text as acl from pg_proc p
        where p.proname in ('record_funnel_event', 'funnel_summary') order by 1`,
    )
    expect(fns.rows.map((r) => r.sig)).toEqual(['funnel_summary(integer)', 'record_funnel_event(text,text,jsonb,uuid)'])
    const rec = fns.rows[1]!.acl
    for (const r of ['anon=X', 'authenticated=X', 'service_role=X']) expect(rec).toContain(r)
    expect(rec).not.toMatch(/[{,]=X/)
    expect(fns.rows[0]!.acl).toContain('service_role=X')
    expect(fns.rows[0]!.acl).not.toContain('anon=')
    expect(fns.rows[0]!.acl).not.toContain('authenticated=')
    await db.close()
  })

  it('정확 중복은 뷰 · funnel_summary 에서만 접히고 원본 행은 남는다', async () => {
    const db = await boot()
    const raw = await db.query<{ n: number }>(`select count(*)::int as n from funnel_events`)
    const dedup = await db.query<{ n: number }>(`select count(*)::int as n from funnel_events_dedup`)
    expect(raw.rows[0]!.n).toBe(4)
    expect(dedup.rows[0]!.n).toBe(2)
    const s = await db.query<{ event: string; events: number }>(`select event, events::int as events from public.funnel_summary(30)`)
    expect(s.rows).toEqual([{ event: 'csat_workspace_opened', events: 2 }])
    await db.close()
  })
})
