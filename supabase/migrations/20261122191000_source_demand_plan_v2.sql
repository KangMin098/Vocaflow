-- supabase/migrations/20261122191000_source_demand_plan_v2.sql
-- 작업 S · 수요원 계획 값에 상태(proposed/confirmed) · 근거 열을 더한다. 더하기만 — 기존 RPC 는 그대로 두고 _v2 를 새로 만든다.
alter table public.source_demand_plan
  add column if not exists status text not null default 'confirmed' check (status in ('proposed','confirmed')),
  add column if not exists evidence text;

create or replace function public.admin_source_demand_plans_v2()
returns table(demand_id text, books int, passages_per_book int, items_per_book int, note text,
              status text, evidence text, updated_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin_or_curator() then raise exception 'forbidden' using errcode = '42501'; end if;
  return query select p.demand_id, p.books, p.passages_per_book, p.items_per_book, p.note, p.status, p.evidence, p.updated_at
    from public.source_demand_plan p order by p.demand_id;
end $$;

create or replace function public.admin_set_source_demand_plan_v2(
  p_demand_id text, p_books int, p_passages_per_book int, p_items_per_book int, p_note text,
  p_status text, p_evidence text)
returns void language plpgsql volatile security definer set search_path = public as $$
begin
  if not public.is_admin_or_curator() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_demand_id is null or p_demand_id !~ '^[a-z0-9_]{1,64}$' then
    raise exception 'invalid demand_id' using errcode = '22023'; end if;
  if (p_books is not null and p_books not between 1 and 10000)
    or (p_passages_per_book is not null and p_passages_per_book not between 1 and 10000)
    or (p_items_per_book is not null and p_items_per_book not between 1 and 10000) then
    raise exception 'value out of range (1..10000 or null)' using errcode = '22023'; end if;
  if coalesce(p_status, 'confirmed') not in ('proposed','confirmed') then
    raise exception 'invalid status' using errcode = '22023'; end if;
  insert into public.source_demand_plan as d
    (demand_id, books, passages_per_book, items_per_book, note, status, evidence, updated_by, updated_at)
  values (p_demand_id, p_books, p_passages_per_book, p_items_per_book, p_note, coalesce(p_status, 'confirmed'), p_evidence, auth.uid(), now())
  on conflict (demand_id) do update set books = excluded.books, passages_per_book = excluded.passages_per_book,
    items_per_book = excluded.items_per_book, note = excluded.note, status = excluded.status, evidence = excluded.evidence,
    updated_by = excluded.updated_by, updated_at = now();
end $$;

revoke all on function public.admin_source_demand_plans_v2() from public, anon;
revoke all on function public.admin_set_source_demand_plan_v2(text, int, int, int, text, text, text) from public, anon;
grant execute on function public.admin_source_demand_plans_v2() to authenticated;
grant execute on function public.admin_set_source_demand_plan_v2(text, int, int, int, text, text, text) to authenticated;
