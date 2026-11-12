-- supabase/migrations/20261113010000_dict_authored_apply.sql
-- 자체 작성 어휘 콘텐츠 적용 경로(출처 미확인 사전 행 대체). NOT APPLIED — 사용자 승인 뒤 apply_migration.
--
-- 1) _dict_authored_backup_20261113 — 대체 전 표현 열 원본을 word 단위로 보존(덮지 않음).
-- 2) dict_authored_apply(payload jsonb) — 배치 하나를 한 트랜잭션으로: 대상 확인 → 원본 백업 → 표현 열 대체 + field_provenance.authored 표식.
--    source in ('imported','kice-orphan') 이고 아직 authored 표식이 없는 행만 바꾼다(재실행 안전 — 이미 바뀐 행은 건너뛴다).
--    source 열은 바꾸지 않는다(원 출처 기록 유지). 표제어·발음·품사·수준·빈도 열은 건드리지 않는다.
-- 3) dict_authored_rollback() — 백업에서 표현 열을 원복하고 authored 표식을 지운다.
-- 실행 권한: service_role 만(anon·authenticated 회수). 호출은 scripts/vcb/authored-dict/apply.mjs(payload SHA 확인 후).

create table if not exists public._dict_authored_backup_20261113 (
  word text primary key,
  original jsonb not null,
  backed_up_at timestamptz not null default now()
);
alter table public._dict_authored_backup_20261113 enable row level security;
revoke all on public._dict_authored_backup_20261113 from anon, authenticated;

create or replace function public.dict_authored_apply(payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  n_in int;
  n_target int;
  n_backup int;
  n_updated int;
begin
  create temp table _authored on commit drop as
    select * from jsonb_to_recordset(payload)
      as x(word text, meaning_ko text, meanings_ko jsonb, example_en text, example_ko text,
           synonyms text[], collocations text[], korean_learner_note text);
  select count(*) into n_in from _authored;
  if n_in = 0 or n_in > 1000 then raise exception 'batch size out of range: %', n_in; end if;
  if exists (select 1 from _authored where coalesce(meaning_ko, '') = '' or coalesce(example_en, '') = '') then
    raise exception 'batch has empty meaning_ko/example_en';
  end if;

  select count(*) into n_target
    from shared_dictionary d join _authored a using (word)
   where d.source in ('imported', 'kice-orphan') and not coalesce(d.field_provenance ? 'authored', false);

  insert into _dict_authored_backup_20261113 (word, original)
  select d.word, jsonb_build_object(
           'meaning_ko', to_jsonb(d.meaning_ko), 'meanings_ko', d.meanings_ko, 'senses', d.senses,
           'example_en', to_jsonb(d.example_en), 'example_ko', to_jsonb(d.example_ko),
           'synonyms', to_jsonb(d.synonyms), 'antonyms', to_jsonb(d.antonyms), 'collocations', to_jsonb(d.collocations),
           'korean_learner_note', to_jsonb(d.korean_learner_note), 'mnemonic_ko', to_jsonb(d.mnemonic_ko),
           'field_provenance', d.field_provenance, 'source', to_jsonb(d.source))
    from shared_dictionary d join _authored a using (word)
   where d.source in ('imported', 'kice-orphan') and not coalesce(d.field_provenance ? 'authored', false)
  on conflict (word) do nothing;
  get diagnostics n_backup = row_count;

  update shared_dictionary d set
    meaning_ko = a.meaning_ko,
    meanings_ko = a.meanings_ko,
    senses = '[]'::jsonb,
    example_en = a.example_en,
    example_ko = a.example_ko,
    synonyms = a.synonyms,
    antonyms = null,
    collocations = a.collocations,
    korean_learner_note = a.korean_learner_note,
    mnemonic_ko = null,
    field_provenance = coalesce(d.field_provenance, '{}'::jsonb) || jsonb_build_object('authored', 'vocaflow-authored-20261113'),
    updated_at = now()
  from _authored a
  where d.word = a.word and d.source in ('imported', 'kice-orphan') and not coalesce(d.field_provenance ? 'authored', false);
  get diagnostics n_updated = row_count;

  if n_updated <> n_target then raise exception 'updated % <> target %', n_updated, n_target; end if;
  -- 백업은 대상과 같아야 한다(이미 백업된 낱말은 앞선 부분 적용 흔적 — 그 경우 원본은 이미 보존돼 있다).
  if n_backup > n_target then raise exception 'backup % > target %', n_backup, n_target; end if;
  return jsonb_build_object('input', n_in, 'target', n_target, 'backed_up', n_backup, 'updated', n_updated);
end $$;

create or replace function public.dict_authored_rollback()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare n int;
begin
  update shared_dictionary d set
    meaning_ko = b.original->>'meaning_ko',
    meanings_ko = b.original->'meanings_ko',
    senses = b.original->'senses',
    example_en = b.original->>'example_en',
    example_ko = b.original->>'example_ko',
    synonyms = case when jsonb_typeof(b.original->'synonyms') = 'array' then array(select jsonb_array_elements_text(b.original->'synonyms')) end,
    antonyms = case when jsonb_typeof(b.original->'antonyms') = 'array' then array(select jsonb_array_elements_text(b.original->'antonyms')) end,
    collocations = case when jsonb_typeof(b.original->'collocations') = 'array' then array(select jsonb_array_elements_text(b.original->'collocations')) end,
    korean_learner_note = b.original->>'korean_learner_note',
    mnemonic_ko = b.original->>'mnemonic_ko',
    field_provenance = case when jsonb_typeof(b.original->'field_provenance') = 'object' then b.original->'field_provenance' end,
    updated_at = now()
  from _dict_authored_backup_20261113 b
  where d.word = b.word and d.field_provenance->>'authored' = 'vocaflow-authored-20261113';
  get diagnostics n = row_count;
  return jsonb_build_object('restored', n);
end $$;

revoke all on function public.dict_authored_apply(jsonb) from public, anon, authenticated;
revoke all on function public.dict_authored_rollback() from public, anon, authenticated;
grant execute on function public.dict_authored_apply(jsonb) to service_role;
grant execute on function public.dict_authored_rollback() to service_role;
