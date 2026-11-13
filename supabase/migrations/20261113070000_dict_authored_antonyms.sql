-- supabase/migrations/20261113070000_dict_authored_antonyms.sql
-- 자체 작성 반의어(run-20261113-ant/antonyms.json)를 shared_dictionary.antonyms 에만 적용한다.
-- DRAFT — 사용자 승인 전 적용 금지. 다른 컬럼(meaning·synonyms 등)은 건드리지 않는다.
--
-- 대상 행: field_provenance->>'authored' 가 있거나 source IN ('ai-generated','derivational-seed').
--   imported·kice-orphan(비작성)·manual 등 출처 미확인 행은 건너뛰고 skipped 로 센다.
-- 각 반의어는 실제 표제어여야 한다(존재하지 않으면 그 반의어만 버린다).
-- 기존 antonyms 는 dict_authored_antonyms_backup 에 run_id 별로 보관 → rollback 으로 복원.
-- 기존 antonyms 는 지우지 않는다(사용자 규칙 — 일괄 덮어쓰기 금지):
--   p_mode='fill'   : 현재 antonyms 가 NULL/빈 배열인 행만 채운다(payload.fill.json).
--   p_mode='append' : 요청 배열이 기존 원소로 그대로 시작해야 하며(삭제·재정렬 시 거부) 뒤에만 더한다, 최대 3(payload.append.json).
-- RPC: dict_authored_antonyms_apply(payload jsonb, p_run_id text, p_mode text) · dict_authored_antonyms_rollback(p_run_id text)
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

drop function if exists public.dict_authored_antonyms_apply(jsonb, text);

create or replace function public.dict_authored_antonyms_apply(payload jsonb, p_run_id text default 'run-20261113-ant', p_mode text default 'fill')
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item     jsonb;
  v_word     text;
  v_cur      text[];
  v_req      text[];
  v_add      text[];
  v_ants     text[];
  v_row      public.shared_dictionary%rowtype;
  v_updated  int := 0;
  v_skipped  int := 0;
  v_nonempty int := 0;
  v_mismatch int := 0;
  v_missing  int := 0;
  v_dropped  int := 0;
  v_n        int;
  v_k        int;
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
  if p_mode is null or p_mode not in ('fill', 'append') then
    raise exception 'p_mode must be fill or append';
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

    -- 현재 값(빈 문자열 제거). 기존 반의어는 어떤 모드에서도 지우거나 순서를 바꾸지 않는다.
    select coalesce(array_agg(x order by o), '{}') into v_cur
      from unnest(coalesce(v_row.antonyms, '{}')) with ordinality u(x, o)
     where x is not null and length(trim(x)) > 0;

    select coalesce(array_agg(lower(trim(x)) order by o), '{}') into v_req
      from jsonb_array_elements_text(coalesce(v_item->'antonyms', '[]'::jsonb)) with ordinality t(x, o)
     where length(trim(x)) > 0;

    if p_mode = 'fill' then
      -- fill: 현재 antonyms 가 NULL/빈 배열일 때만
      if cardinality(v_cur) > 0 then
        v_nonempty := v_nonempty + 1;
        continue;
      end if;
      v_k := 0;
    else
      -- append: 요청 배열이 기존 원소로 시작해야 한다(삭제·재정렬 거부), 새 원소가 1개 이상
      v_k := cardinality(v_cur);
      if v_k = 0 or cardinality(v_req) <= v_k
         or array(select lower(trim(x)) from unnest(v_cur) x) <> v_req[1:v_k] then
        v_mismatch := v_mismatch + 1;
        continue;
      end if;
    end if;

    -- 새로 더할 원소: 실제 표제어(보관 제외)·자기 자신 제외·기존과 중복 제외
    select coalesce(array_agg(a order by ord), '{}') into v_add
    from (
      select distinct on (a) a, ord
      from unnest(v_req[v_k + 1:cardinality(v_req)]) with ordinality t(a, ord)
      where a <> v_word
        and not (a = any (array(select lower(trim(x)) from unnest(v_cur) x)))
        and exists (select 1 from public.shared_dictionary d where d.word = a and not coalesce(d.archived, false))
      order by a, ord
    ) s;
    v_dropped := v_dropped + (cardinality(v_req) - v_k) - cardinality(v_add);
    if cardinality(v_add) = 0 or v_k >= 3 then
      v_skipped := v_skipped + 1;
      continue;
    end if;
    v_ants := (v_cur || v_add)[1:greatest(3, v_k)];

    insert into public.dict_authored_antonyms_backup (run_id, word, old_antonyms, old_provenance, new_antonyms)
    values (p_run_id, v_word, v_row.antonyms, v_row.field_provenance, v_ants)
    on conflict (run_id, word) do update set new_antonyms = excluded.new_antonyms;
    -- 재실행 시 최초 백업(old_*)은 보존한다.

    update public.shared_dictionary
       set antonyms = v_ants,
           field_provenance = coalesce(field_provenance, '{}'::jsonb)
             || jsonb_build_object('antonyms_authored', p_run_id,
                                   'antonyms_mode', p_mode,
                                   'antonyms_confidence', coalesce(v_item->>'confidence', 'high')),
           updated_at = now()
     where word = v_word;
    v_updated := v_updated + 1;
  end loop;

  return jsonb_build_object('run_id', p_run_id, 'mode', p_mode, 'received', v_n, 'updated', v_updated,
                            'skipped_unverified_or_empty', v_skipped,
                            'skipped_fill_nonempty', v_nonempty,
                            'skipped_append_prefix_mismatch', v_mismatch,
                            'missing_headword', v_missing,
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
     and d.field_provenance->>'antonyms_authored' = p_run_id
     and d.antonyms is not distinct from b.new_antonyms;  -- 이후 다른 작업이 덮은 행은 건드리지 않는다
  get diagnostics v_restored = row_count;
  return jsonb_build_object('run_id', p_run_id, 'restored', v_restored);
end;
$$;

revoke all on function public.dict_authored_antonyms_apply(jsonb, text, text) from public, anon, authenticated;
revoke all on function public.dict_authored_antonyms_rollback(text) from public, anon, authenticated;
grant execute on function public.dict_authored_antonyms_apply(jsonb, text, text) to service_role;
grant execute on function public.dict_authored_antonyms_rollback(text) to service_role;
