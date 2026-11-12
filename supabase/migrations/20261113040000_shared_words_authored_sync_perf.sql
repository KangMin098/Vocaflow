-- supabase/migrations/20261113040000_shared_words_authored_sync_perf.sql
-- shared_words_authored_sync 성능 보정: 배치 자르기의 NOT IN(임시표 전체 x 전체) 을 OFFSET 조인 삭제로 바꾸고 임시표 인덱스·통계를 만든다.
-- 남은 수는 전체 재스캔 대신 이번 대상 수 - 갱신 수(모든 열 기준 'remaining')로 돌려준다(재스캔이 120초 제한을 넘던 원인).
-- 동작(대상 판정·백업·갱신·검증)은 20261113020000 과 같다. 데이터 변경 없음(함수 교체만).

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
  select count(*) into n_remaining from _sw_target;
  delete from _sw_target t using (select id from _sw_target order by id offset p_limit) x where t.id = x.id;
  create index on _sw_target (id);
  analyze _sw_target;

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

  n_remaining := n_remaining - n_updated;

  return jsonb_build_object('backed_up', n_backup, 'updated', n_updated, 'remaining', n_remaining);
end;
$$;

revoke all on function public.shared_words_authored_sync(int) from public, anon, authenticated;
grant execute on function public.shared_words_authored_sync(int) to service_role;
