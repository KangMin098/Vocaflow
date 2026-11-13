-- supabase/migrations/20261113100000_dict_authored_mnemonic.sql
-- 자체 작성 사전 행의 기억법(mnemonic_ko) 복원 — dict_authored_apply 가 비운 3,024 행을 독립 작성 기억법으로 채운다.
-- NOT APPLIED — 사용자 승인(SHA) 뒤 apply_migration.
-- 채우는 조건: authored 표식 행 · 현재 mnemonic_ko 가 NULL/빈 값 — 기존 값은 절대 덮지 않는다(재실행 안전).
-- 표식: field_provenance.mnemonic_authored = run_id. 원본 기억법은 _dict_authored_backup_20261113 에 이미 보존돼 있다.
-- 롤백: dict_authored_mnemonic_rollback(run_id) — 이 run 이 채운(값이 그대로인) 행만 NULL 로 되돌린다.

create or replace function public.dict_authored_mnemonic_apply(payload jsonb, p_run_id text default 'run-20261113-mn')
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare n_in int; n_upd int;
begin
  if jsonb_typeof(payload) <> 'array' then raise exception 'payload must be an array'; end if;
  n_in := jsonb_array_length(payload);
  if n_in = 0 or n_in > 1000 then raise exception 'batch size % out of range', n_in; end if;

  with p as (
    select lower(trim(x->>'word')) as word, trim(x->>'mnemonic_ko') as m
      from jsonb_array_elements(payload) x
     where coalesce(trim(x->>'mnemonic_ko'), '') <> '' and length(trim(x->>'mnemonic_ko')) <= 120
  )
  update shared_dictionary d set
    mnemonic_ko = p.m,
    field_provenance = coalesce(d.field_provenance, '{}'::jsonb) || jsonb_build_object('mnemonic_authored', p_run_id),
    updated_at = now()
  from p
  where d.word = p.word
    and d.field_provenance ? 'authored'
    and coalesce(d.mnemonic_ko, '') = '';
  get diagnostics n_upd = row_count;
  return jsonb_build_object('received', n_in, 'updated', n_upd);
end $$;

create or replace function public.dict_authored_mnemonic_rollback(p_run_id text default 'run-20261113-mn')
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare n int;
begin
  update shared_dictionary set mnemonic_ko = null,
         field_provenance = field_provenance - 'mnemonic_authored', updated_at = now()
   where field_provenance->>'mnemonic_authored' = p_run_id;
  get diagnostics n = row_count;
  return jsonb_build_object('restored_null', n);
end $$;

revoke all on function public.dict_authored_mnemonic_apply(jsonb, text) from public, anon, authenticated;
revoke all on function public.dict_authored_mnemonic_rollback(text) from public, anon, authenticated;
grant execute on function public.dict_authored_mnemonic_apply(jsonb, text) to service_role;
grant execute on function public.dict_authored_mnemonic_rollback(text) to service_role;
