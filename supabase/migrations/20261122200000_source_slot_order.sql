-- supabase/migrations/20261122200000_source_slot_order.sql
-- 작업 S 3단계 · 원천 자리 주문(읽어서 채움 read / 써서 채움 write) 뼈대. 더하기만.
-- 멈춤 규칙: progress.rounds = [{pass_rate}, …] 의 최근 max_fail_rounds 라운드가 모두 min_pass_rate 미만이면 stopped 로 강제.
create table if not exists public.source_slot_order (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('read','write')),
  band text not null check (band in ('hak1','hak2','top','below')),
  type text not null check (type in ('topic','main_point','claim','title','summary','blank','implication',
    'content_match','vocab_choice','grammar_choice','irrelevant','order_choice','insert','long_reference','purpose','mood')),
  source text,
  target_count int not null check (target_count between 1 and 5000),
  stop_rule jsonb not null default '{"min_pass_rate":0.6,"max_fail_rounds":2}'::jsonb check (jsonb_typeof(stop_rule) = 'object'),
  status text not null default 'queued' check (status in ('queued','running','done','stopped')),
  progress jsonb not null default '{}'::jsonb check (jsonb_typeof(progress) = 'object'),
  result jsonb,
  note text,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists source_slot_order_status_idx on public.source_slot_order(status, created_at desc);
alter table public.source_slot_order enable row level security;
revoke all on public.source_slot_order from public, anon, authenticated;

-- 순수 판정: 멈춰야 하는가
create or replace function public.source_slot_order_should_stop(p_stop_rule jsonb, p_progress jsonb)
returns boolean language sql immutable set search_path = public as $$
  with r as (
    select coalesce((p_stop_rule ->> 'min_pass_rate')::numeric, 0.6) as min_rate,
           greatest(coalesce((p_stop_rule ->> 'max_fail_rounds')::int, 2), 1) as k,
           case when jsonb_typeof(p_progress -> 'rounds') = 'array' then p_progress -> 'rounds' else '[]'::jsonb end as rounds
  ), last_k as (
    select (e.v ->> 'pass_rate')::numeric as rate
    from r, jsonb_array_elements(r.rounds) with ordinality as e(v, i)
    where e.i > jsonb_array_length(r.rounds) - r.k
  )
  select jsonb_array_length(r.rounds) >= r.k
     and (select bool_and(rate is not null and rate < r.min_rate) from last_k)
  from r
$$;
revoke all on function public.source_slot_order_should_stop(jsonb, jsonb) from public, anon;

create or replace function public.admin_source_slot_orders(p_status text default null)
returns table(id uuid, kind text, band text, type text, source text, target_count int, stop_rule jsonb, status text,
              progress jsonb, result jsonb, note text, created_by uuid, created_at timestamptz, updated_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' and not public.is_admin_or_curator() then raise exception 'forbidden' using errcode = '42501'; end if;
  return query select o.id, o.kind, o.band, o.type, o.source, o.target_count, o.stop_rule, o.status, o.progress, o.result,
    o.note, o.created_by, o.created_at, o.updated_at
  from public.source_slot_order o where p_status is null or o.status = p_status
  order by o.created_at desc;
end $$;

create or replace function public.admin_create_source_slot_order(
  p_kind text, p_band text, p_type text, p_source text, p_target_count int, p_note text)
returns uuid language plpgsql volatile security definer set search_path = public as $$
declare v_id uuid;
begin
  if coalesce(auth.role(), '') <> 'service_role' and not public.is_admin_or_curator() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_kind = 'read' and coalesce(btrim(p_source), '') = '' then
    raise exception 'read order needs source' using errcode = '22023'; end if;
  insert into public.source_slot_order(kind, band, type, source, target_count, note, created_by)
  values (p_kind, p_band, p_type, nullif(btrim(p_source), ''), p_target_count, p_note, auth.uid())
  returning source_slot_order.id into v_id;
  return v_id;
end $$;

create or replace function public.admin_set_source_slot_order_status(p_id uuid, p_status text, p_progress jsonb, p_result jsonb)
returns void language plpgsql volatile security definer set search_path = public as $$
declare v_rule jsonb; v_progress jsonb; v_status text;
begin
  if coalesce(auth.role(), '') <> 'service_role' and not public.is_admin_or_curator() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_status not in ('queued','running','done','stopped') then raise exception 'invalid status' using errcode = '22023'; end if;
  select o.stop_rule, o.progress into v_rule, v_progress from public.source_slot_order o where o.id = p_id for update;
  if not found then raise exception 'order not found' using errcode = 'P0002'; end if;
  v_progress := coalesce(p_progress, v_progress);
  v_status := case when public.source_slot_order_should_stop(v_rule, v_progress) then 'stopped' else p_status end;
  update public.source_slot_order set status = v_status, progress = v_progress, result = coalesce(p_result, result), updated_at = now()
  where id = p_id;
end $$;

revoke all on function public.admin_source_slot_orders(text) from public, anon;
revoke all on function public.admin_create_source_slot_order(text, text, text, text, int, text) from public, anon;
revoke all on function public.admin_set_source_slot_order_status(uuid, text, jsonb, jsonb) from public, anon;
grant execute on function public.admin_source_slot_orders(text) to authenticated, service_role;
grant execute on function public.admin_create_source_slot_order(text, text, text, text, int, text) to authenticated, service_role;
grant execute on function public.admin_set_source_slot_order_status(uuid, text, jsonb, jsonb) to authenticated, service_role;
grant execute on function public.source_slot_order_should_stop(jsonb, jsonb) to service_role;
