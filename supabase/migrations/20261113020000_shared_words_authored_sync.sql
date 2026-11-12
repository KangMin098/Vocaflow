-- supabase/migrations/20261113020000_shared_words_authored_sync.sql
-- 미적용 초안(승인 전 적용 금지). 선행: 20261113010000_dict_authored_apply 적용 + dict_authored_apply 실행 완료.
--
-- 목적: shared_words 는 발행 시점에 shared_dictionary 표현 열을 복사한다(apps/web/src/lib/vcb/compose/publish.ts toSharedWords).
--   사전 5,272낱말이 자체 작성(field_provenance.authored)으로 바뀐 뒤, 단어장 행에 남은 옛 출처 미확인 복사본을 새 값으로 맞춘다.
-- 원칙:
--   · 열 단위 일치 검사 — 각 열은 그 행 값이 백업(_dict_authored_backup_20261113.original)의 옛 사전 값과 정확히 같을 때만 바꾼다.
--     큐레이터가 고친 값 · 발행 때 원문 문장으로 덮인 example_en · 챕터 라벨로 쓰인 korean_learner_note 는 옛 값과 달라서 그대로 남는다.
--   · 사전 쪽이 authored 표식을 가진 낱말만 대상(롤백된 사전 행은 건너뛴다).
--   · 바뀌는 행은 먼저 _sw_authored_backup_20261113 에 행 단위로 옛 값을 보존한다(id PK, 덮지 않음 → 재실행 안전).
--   · 배치: p_limit 행씩. 반환 remaining 이 0 이 될 때까지 반복 호출.
--   · 사용자 소유 표(vocabularies 등)는 건드리지 않는다.
--   · service_role 전용.

create table if not exists public._sw_authored_backup_20261113 (
  id uuid primary key,                -- shared_words.id
  set_id uuid not null,
  word text not null,
  original jsonb not null,            -- 바뀐 열의 옛 값만
  synced_at timestamptz not null default now()
);
alter table public._sw_authored_backup_20261113 enable row level security;
revoke all on public._sw_authored_backup_20261113 from anon, authenticated;

create or replace function public.shared_words_authored_sync(p_limit int default 5000)
returns jsonb
language plpgsql
security definer
set search_path = public
set statement_timeout = '120s'
as $$
declare
  n_backup int;
  n_updated int;
  n_remaining int;
begin
  if p_limit is null or p_limit < 1 or p_limit > 20000 then
    raise exception 'p_limit must be 1..20000';
  end if;

  create temp table _sw_target on commit drop as
  select w.id, w.set_id, w.word,
         (w.meaning_ko is not distinct from b.original->>'meaning_ko' and d.meaning_ko is distinct from w.meaning_ko) as m_ko,
         (w.example_en is not distinct from b.original->>'example_en' and d.example_en is distinct from w.example_en) as m_ex,
         (jsonb_typeof(b.original->'synonyms') = 'array' and to_jsonb(w.synonyms) = b.original->'synonyms'
            and d.synonyms is distinct from w.synonyms) as m_syn,
         (jsonb_typeof(b.original->'collocations') = 'array' and to_jsonb(w.collocations) = b.original->'collocations'
            and d.collocations is distinct from w.collocations) as m_col,
         (w.korean_learner_note is not null and w.korean_learner_note = b.original->>'korean_learner_note'
            and d.korean_learner_note is distinct from w.korean_learner_note) as m_note,
         d.meaning_ko as new_meaning_ko, d.example_en as new_example_en, d.synonyms as new_synonyms,
         d.collocations as new_collocations, d.korean_learner_note as new_note,
         w.meaning_ko, w.example_en, w.synonyms, w.collocations, w.korean_learner_note
    from shared_words w
    join _dict_authored_backup_20261113 b on b.word = w.word
    join shared_dictionary d on d.word = w.word
   where d.field_provenance->>'authored' = 'vocaflow-authored-20261113'
     and not exists (select 1 from _sw_authored_backup_20261113 x where x.id = w.id)
     and coalesce(d.meaning_ko, '') <> '';

  delete from _sw_target where not (m_ko or m_ex or m_syn or m_col or m_note);
  delete from _sw_target t where t.id not in (select id from _sw_target order by id limit p_limit);

  insert into _sw_authored_backup_20261113 (id, set_id, word, original)
  select id, set_id, word, jsonb_strip_nulls(jsonb_build_object(
           'meaning_ko', case when m_ko then to_jsonb(meaning_ko) end,
           'example_en', case when m_ex then to_jsonb(example_en) end,
           'synonyms', case when m_syn then to_jsonb(synonyms) end,
           'collocations', case when m_col then to_jsonb(collocations) end,
           'korean_learner_note', case when m_note then to_jsonb(korean_learner_note) end))
    from _sw_target
  on conflict (id) do nothing;
  get diagnostics n_backup = row_count;

  update shared_words w set
    meaning_ko = case when t.m_ko then t.new_meaning_ko else w.meaning_ko end,
    example_en = case when t.m_ex then t.new_example_en else w.example_en end,
    synonyms = case when t.m_syn then t.new_synonyms else w.synonyms end,
    collocations = case when t.m_col then t.new_collocations else w.collocations end,
    korean_learner_note = case when t.m_note then t.new_note else w.korean_learner_note end
  from _sw_target t
  where w.id = t.id;
  get diagnostics n_updated = row_count;

  if n_updated <> n_backup then
    raise exception 'backup % <> updated % (rolled back)', n_backup, n_updated;
  end if;

  select count(*) into n_remaining
    from shared_words w
    join _dict_authored_backup_20261113 b on b.word = w.word
    join shared_dictionary d on d.word = w.word
   where d.field_provenance->>'authored' = 'vocaflow-authored-20261113'
     and not exists (select 1 from _sw_authored_backup_20261113 x where x.id = w.id)
     and w.meaning_ko is not distinct from b.original->>'meaning_ko'
     and d.meaning_ko is distinct from w.meaning_ko;

  return jsonb_build_object('backed_up', n_backup, 'updated', n_updated, 'remaining_meaning', n_remaining);
end;
$$;

-- 되돌리기: 백업에 기록된 열(이 동기화가 바꾼 열)만 옛 값으로 복원한다. 동기화 뒤 큐레이터 수정·재발행(publish 는 delete→insert 라 id 가 바뀜)된 행은
-- id 가 없어 건너뛴다. 동기화 뒤 같은 id 에서 손으로 고친 값은 덮일 수 있으므로 롤백은 동기화 직후 문제 발견 시에만 쓴다.
create or replace function public.shared_words_authored_sync_rollback(p_limit int default 20000)
returns jsonb
language plpgsql
security definer
set search_path = public
set statement_timeout = '120s'
as $$
declare
  n_restored int;
begin
  with batch as (
    select x.id, x.original from _sw_authored_backup_20261113 x order by x.id limit p_limit
  ), restored as (
    update shared_words w set
      meaning_ko = case when b.original ? 'meaning_ko' then b.original->>'meaning_ko' else w.meaning_ko end,
      example_en = case when b.original ? 'example_en' then b.original->>'example_en' else w.example_en end,
      synonyms = case when b.original ? 'synonyms'
                      then array(select jsonb_array_elements_text(b.original->'synonyms')) else w.synonyms end,
      collocations = case when b.original ? 'collocations'
                      then array(select jsonb_array_elements_text(b.original->'collocations')) else w.collocations end,
      korean_learner_note = case when b.original ? 'korean_learner_note'
                      then b.original->>'korean_learner_note' else w.korean_learner_note end
    from batch b
    where w.id = b.id
    returning w.id
  )
  delete from _sw_authored_backup_20261113 x using restored r where x.id = r.id;
  get diagnostics n_restored = row_count;
  return jsonb_build_object('restored', n_restored,
    'remaining', (select count(*) from _sw_authored_backup_20261113));
end;
$$;

revoke all on function public.shared_words_authored_sync(int) from public, anon, authenticated;
revoke all on function public.shared_words_authored_sync_rollback(int) from public, anon, authenticated;
grant execute on function public.shared_words_authored_sync(int) to service_role;
grant execute on function public.shared_words_authored_sync_rollback(int) to service_role;
