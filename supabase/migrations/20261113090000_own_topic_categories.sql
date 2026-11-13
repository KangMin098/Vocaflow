-- supabase/migrations/20261113090000_own_topic_categories.sql
-- Vocaflow 자체 주제 분류(scripts/vcb/own-topics) 저장 — NOT APPLIED (사용자 승인 대기 · SHA-256 결속).
--
-- 무엇: dictionary_word_categories.source 에 'vocaflow-own' 을 허용하고, 그 행만 넣는 service_role 전용 RPC
--       own_topics_apply(payload jsonb) 를 만든다. payload = scripts/vcb/own-topics/run-20261113/payload.json
--       ({source:'vocaflow-own', rows:[{word, category_id, rank, confidence}]}).
-- 영향: CHECK 제약 교체 1 · 함수 1. 기존 행(imported 28,067 · corpus-derived 708) 변경·삭제 0.
--       imported 행은 전부 L2/L3 노드에 붙어 있고(실측 2026-11-13 L1 직속 0건) 자체 분류는 L1 직속만 쓰므로
--       PK(word, category_id) 충돌이 없다. 충돌 시에도 ON CONFLICT DO NOTHING — 남의 행을 덮지 않는다.
-- rank_in_category = 그 낱말 안의 주제 순서(1 주 · 2 부). 외부 중심도가 아니다(compose 는 빈도순으로 정렬).
-- 롤백(별도 실행, 데이터 삭제 — 별도 명시 승인):
--   delete from public.dictionary_word_categories where source = 'vocaflow-own';
--   drop function if exists public.own_topics_apply(jsonb);
--   alter table public.dictionary_word_categories drop constraint dictionary_word_categories_source_check;
--   alter table public.dictionary_word_categories add constraint dictionary_word_categories_source_check
--     check (source = any (array['imported','manual','ai-suggested','corpus-derived']));

alter table public.dictionary_word_categories
  drop constraint dictionary_word_categories_source_check;
alter table public.dictionary_word_categories
  add constraint dictionary_word_categories_source_check
  check (source = any (array['imported', 'manual', 'ai-suggested', 'corpus-derived', 'vocaflow-own']));

create or replace function public.own_topics_apply(payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_rows      int;
  v_inserted  int;
  v_missing   int;
  v_bad_cat   int;
begin
  if coalesce(payload->>'source', '') <> 'vocaflow-own' then
    raise exception 'own_topics_apply: payload.source must be vocaflow-own';
  end if;
  if jsonb_typeof(payload->'rows') <> 'array' then
    raise exception 'own_topics_apply: payload.rows must be an array';
  end if;

  create temp table _own_rows on commit drop as
  select r->>'word' as word,
         r->>'category_id' as category_id,
         nullif(r->>'rank', '')::int as rank
  from jsonb_array_elements(payload->'rows') r;

  select count(*) into v_rows from _own_rows;

  -- 18 개 L1 노드만 받는다(L2/L3 이나 없는 id 는 거부 — 외부 트리에 섞이지 않게).
  select count(*) into v_bad_cat
  from _own_rows o
  left join dictionary_categories c on c.id = o.category_id and c.parent_id is null and c.level = 1
  where c.id is null;
  if v_bad_cat > 0 then
    raise exception 'own_topics_apply: % rows with non top-level category_id', v_bad_cat;
  end if;

  select count(*) into v_missing
  from _own_rows o
  where not exists (select 1 from shared_dictionary d where d.word = o.word);

  insert into dictionary_word_categories (word, category_id, rank_in_category, source)
  select o.word, o.category_id, o.rank, 'vocaflow-own'
  from _own_rows o
  join shared_dictionary d on d.word = o.word
  on conflict (word, category_id) do nothing;
  get diagnostics v_inserted = row_count;

  return jsonb_build_object(
    'rows', v_rows,
    'inserted', v_inserted,
    'skipped_existing', v_rows - v_missing - v_inserted,
    'skipped_missing_word', v_missing,
    'total_vocaflow_own', (select count(*) from dictionary_word_categories where source = 'vocaflow-own')
  );
end;
$$;

revoke all on function public.own_topics_apply(jsonb) from public, anon, authenticated;
grant execute on function public.own_topics_apply(jsonb) to service_role;

comment on function public.own_topics_apply(jsonb) is
  'Vocaflow 자체 주제 분류 적재(멱등, source=vocaflow-own, L1 노드만). service_role 전용. 롤백: source=vocaflow-own 행만 삭제.';
