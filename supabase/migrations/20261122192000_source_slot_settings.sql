-- supabase/migrations/20261122192000_source_slot_settings.sql
-- 작업 S · 자리표 설정값(겹쳐 쓰기 규칙). 새 표 + 첫 행 'reuse_rule' = {"mode":"one_open_book"}.
--   one_open_book = 한 글은 한 권에만 · shared = 여러 권이 같은 글을 같이 씀.
create table if not exists public.source_slot_settings (
  key text primary key check (key ~ '^[a-z0-9_]{1,64}$'),
  value jsonb not null,
  updated_by uuid,
  updated_at timestamptz not null default now(),
  constraint source_slot_settings_reuse_rule check (key <> 'reuse_rule' or value ->> 'mode' in ('one_open_book','shared'))
);
alter table public.source_slot_settings enable row level security;
revoke all on public.source_slot_settings from public, anon, authenticated;
insert into public.source_slot_settings(key, value) values ('reuse_rule', '{"mode":"one_open_book"}'::jsonb)
  on conflict (key) do nothing;

-- 화면 계약: 한 행 (reuse_rule jsonb)
create or replace function public.admin_source_slot_settings()
returns table(reuse_rule jsonb)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin_or_curator() then raise exception 'forbidden' using errcode = '42501'; end if;
  return query select coalesce((select s.value from public.source_slot_settings s where s.key = 'reuse_rule'),
    '{"mode":"one_open_book"}'::jsonb);
end $$;

create or replace function public.admin_set_source_slot_setting(p_key text, p_value jsonb)
returns void language plpgsql volatile security definer set search_path = public as $$
begin
  if not public.is_admin_or_curator() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_key is null or p_key !~ '^[a-z0-9_]{1,64}$' or p_value is null then
    raise exception 'invalid key/value' using errcode = '22023'; end if;
  if p_key = 'reuse_rule' and coalesce(p_value ->> 'mode', '') not in ('one_open_book','shared') then
    raise exception 'reuse_rule.mode must be one_open_book or shared' using errcode = '22023'; end if;
  insert into public.source_slot_settings(key, value, updated_by, updated_at) values (p_key, p_value, auth.uid(), now())
  on conflict (key) do update set value = excluded.value, updated_by = excluded.updated_by, updated_at = now();
end $$;

create or replace function public.admin_set_source_slot_reuse_rule(p_mode text)
returns void language plpgsql volatile security definer set search_path = public as $$
begin
  perform public.admin_set_source_slot_setting('reuse_rule', jsonb_build_object('mode', p_mode));
end $$;

revoke all on function public.admin_source_slot_settings() from public, anon;
revoke all on function public.admin_set_source_slot_setting(text, jsonb) from public, anon;
revoke all on function public.admin_set_source_slot_reuse_rule(text) from public, anon;
grant execute on function public.admin_source_slot_settings() to authenticated;
grant execute on function public.admin_set_source_slot_setting(text, jsonb) to authenticated;
grant execute on function public.admin_set_source_slot_reuse_rule(text) to authenticated;
