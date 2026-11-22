-- supabase/migrations/20261122170000_source_demand_plan.sql
-- 작업 S · 수요원 계획 값 저장소. 더하기만 · 행은 넣지 않는다(시리즈 값은 지어내지 않는다).
create table if not exists public.source_demand_plan (
  demand_id text primary key check (demand_id ~ '^[a-z0-9_]{1,64}$'),
  books int check (books is null or books between 1 and 10000),
  passages_per_book int check (passages_per_book is null or passages_per_book between 1 and 10000),
  items_per_book int check (items_per_book is null or items_per_book between 1 and 10000),
  note text,
  updated_by uuid,
  updated_at timestamptz not null default now()
);
alter table public.source_demand_plan enable row level security;
revoke all on public.source_demand_plan from public, anon, authenticated;

create or replace function public.admin_source_demand_plans()
returns table(demand_id text, books int, passages_per_book int, items_per_book int, note text, updated_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin_or_curator() then raise exception 'forbidden' using errcode = '42501'; end if;
  return query select p.demand_id, p.books, p.passages_per_book, p.items_per_book, p.note, p.updated_at
    from public.source_demand_plan p order by p.demand_id;
end $$;

create or replace function public.admin_set_source_demand_plan(
  p_demand_id text, p_books int, p_passages_per_book int, p_items_per_book int, p_note text)
returns void language plpgsql volatile security definer set search_path = public as $$
begin
  if not public.is_admin_or_curator() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_demand_id is null or p_demand_id !~ '^[a-z0-9_]{1,64}$' then
    raise exception 'invalid demand_id' using errcode = '22023'; end if;
  if (p_books is not null and p_books not between 1 and 10000)
    or (p_passages_per_book is not null and p_passages_per_book not between 1 and 10000)
    or (p_items_per_book is not null and p_items_per_book not between 1 and 10000) then
    raise exception 'value out of range (1..10000 or null)' using errcode = '22023'; end if;
  insert into public.source_demand_plan as d (demand_id, books, passages_per_book, items_per_book, note, updated_by, updated_at)
  values (p_demand_id, p_books, p_passages_per_book, p_items_per_book, p_note, auth.uid(), now())
  on conflict (demand_id) do update set books = excluded.books, passages_per_book = excluded.passages_per_book,
    items_per_book = excluded.items_per_book, note = excluded.note, updated_by = excluded.updated_by, updated_at = now();
end $$;

revoke all on function public.admin_source_demand_plans() from public, anon;
revoke all on function public.admin_set_source_demand_plan(text, int, int, int, text) from public, anon;
grant execute on function public.admin_source_demand_plans() to authenticated;
grant execute on function public.admin_set_source_demand_plan(text, int, int, int, text) to authenticated;
