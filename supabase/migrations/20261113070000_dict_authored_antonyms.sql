-- supabase/migrations/20261113070000_dict_authored_antonyms.sql
-- 자체 작성 반의어(run-20261113-ant/antonyms.json)를 shared_dictionary.antonyms 에만 적용한다.
-- DRAFT — 사용자 승인 전 적용 금지. 다른 컬럼(meaning·synonyms 등)은 건드리지 않는다.
--
-- 대상 행: field_provenance->>'authored' 가 있거나 source IN ('ai-generated','derivational-seed').
--   imported·kice-orphan(비작성)·manual 등 출처 미확인 행은 건너뛰고 skipped 로 센다.
-- 각 반의어는 실제 표제어여야 한다(존재하지 않으면 그 반의어만 버린다).
-- 기존 antonyms 는 dict_authored_antonyms_backup 에 run_id 별로 보관 → rollback 으로 복원.
-- RPC: dict_authored_antonyms_apply(payload jsonb, p_run_id text) · dict_authored_antonyms_rollback(p_run_id text)
--   둘 다 service_role 전용. 한 호출 최대 500 항목.

create table if not exists public.dict_authored_antonyms_backup (
  run_id          text        not null,
  word            text        not null,
  old_antonyms    text[],
  old_provenance  jsonb,
  new_antonyms    text[]      not null,
  applied_at      timestamptz not null default now(),
  primary key (run_id, word)
);

alter table public.dict_authored_antonyms_backup enable row level security;
revoke all on public.dict_authored_antonyms_backup from public, anon, authenticated;
grant select, insert, delete on public.dict_authored_antonyms_backup to service_role;

create or replace function public.dict_authored_antonyms_apply(payload jsonb, p_run_id text default 'run-20261113-ant')
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item     jsonb;
  v_word     text;
  v_ants     text[];
  v_row      public.shared_dictionary%rowtype;
  v_updated  int := 0;
  v_skipped  int := 0;
  v_missing  int := 0;
  v_dropped  int := 0;
  v_n        int;
begin
  if jsonb_typeof(payload) <> 'array' then
    raise exception 'payload must be a JSON array';
  end if;
  v_n := jsonb_array_length(payload);
  if v_n = 0 or v_n > 500 then
    raise exception 'batch size % out of range (1..500)', v_n;
  end if;
  if p_run_id is null or length(p_run_id) = 0 then
    raise exception 'run_id required';
  end if;

  for v_item in select * from jsonb_array_elements(payload) loop
    v_word := lower(trim(v_item->>'word'));
    select * into v_row from public.shared_dictionary where word = v_word for update;
    if not found then
      v_missing := v_missing + 1;
      continue;
    end if;
    if not ((v_row.field_provenance->>'authored') is not null
            or v_row.source in ('ai-generated', 'derivational-seed')) then
      v_skipped := v_skipped + 1;
      continue;
    end if;

    -- 실제 표제어인 반의어만, 자기 자신 제외, 최대 3개
    select array_agg(a order by ord) into v_ants
    from (
      select distinct on (lower(trim(x))) lower(trim(x)) as a, ord
      from jsonb_array_elements_text(coalesce(v_item->'antonyms', '[]'::jsonb)) with ordinality t(x, ord)
      where lower(trim(x)) <> v_word
        and exists (select 1 from public.shared_dictionary d where d.word = lower(trim(x)))
      order by lower(trim(x)), ord
    ) s
    where ord is not null;
    v_dropped := v_dropped + coalesce(jsonb_array_length(v_item->'antonyms'), 0) - coalesce(array_length(v_ants, 1), 0);
    if v_ants is null or array_length(v_ants, 1) = 0 then
      v_skipped := v_skipped + 1;
      continue;
    end if;
    v_ants := v_ants[1:3];

    insert into public.dict_authored_antonyms_backup (run_id, word, old_antonyms, old_provenance, new_antonyms)
    values (p_run_id, v_word, v_row.antonyms, v_row.field_provenance, v_ants)
    on conflict (run_id, word) do update set new_antonyms = excluded.new_antonyms;
    -- 재실행 시 최초 백업(old_*)은 보존한다.

    update public.shared_dictionary
       set antonyms = v_ants,
           field_provenance = coalesce(field_provenance, '{}'::jsonb)
             || jsonb_build_object('antonyms_authored', p_run_id,
                                   'antonyms_confidence', coalesce(v_item->>'confidence', 'high')),
           updated_at = now()
     where word = v_word;
    v_updated := v_updated + 1;
  end loop;

  return jsonb_build_object('run_id', p_run_id, 'received', v_n, 'updated', v_updated,
                            'skipped_unverified_or_empty', v_skipped, 'missing_headword', v_missing,
                            'dropped_antonyms', v_dropped);
end;
$$;

create or replace function public.dict_authored_antonyms_rollback(p_run_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_restored int;
begin
  if p_run_id is null or length(p_run_id) = 0 then
    raise exception 'run_id required';
  end if;
  update public.shared_dictionary d
     set antonyms = b.old_antonyms,
         field_provenance = b.old_provenance,
         updated_at = now()
    from public.dict_authored_antonyms_backup b
   where b.run_id = p_run_id and d.word = b.word
     and d.field_provenance->>'antonyms_authored' = p_run_id;  -- 이후 다른 작업이 덮은 행은 건드리지 않는다
  get diagnostics v_restored = row_count;
  return jsonb_build_object('run_id', p_run_id, 'restored', v_restored);
end;
$$;

revoke all on function public.dict_authored_antonyms_apply(jsonb, text) from public, anon, authenticated;
revoke all on function public.dict_authored_antonyms_rollback(text) from public, anon, authenticated;
grant execute on function public.dict_authored_antonyms_apply(jsonb, text) to service_role;
grant execute on function public.dict_authored_antonyms_rollback(text) to service_role;
