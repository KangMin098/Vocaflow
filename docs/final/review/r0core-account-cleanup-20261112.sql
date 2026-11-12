-- docs/final/review/r0core-account-cleanup-20261112.sql
--
-- R0 core journey 검증 계정 2개 정리 (dev 프로젝트 jajenrevcbmrpaliomxv) — 준비만, 미적용.
-- 대상: auth.users.email LIKE 'r0core+%@example.com' (2026-11-12 조회 시점 2명)
--   13aa528a-1fe2-4f3d-9462-d1e857995fe1  r0core+202611120500@example.com
--   0fa96744-5872-4d5d-bff6-9760938b9930  r0core+202611120530@example.com
--
-- 기대 행 수(2026-11-12 read-only 실측 · 두 계정 합계) · 처리 · FK ON DELETE
--   public.fit_trial_claims             2  DELETE            (FK 없음 · records/pending 를 NO ACTION 참조 → 먼저 지운다)
--   public.fit_trial_pending            2  DELETE            (FK 없음)
--   public.fit_trial_records            2  UPDATE user_id=NULL (탈퇴 경로 fit_trial_withdraw 와 같음 · 익명 시도 행은 보존)
--   public.article_practice_receipt     6  DELETE            (auth.users CASCADE · csat_item_attempts CASCADE)
--   public.csat_item_attempts           6  DELETE            (auth.users CASCADE · factory_dcp_attempt NO ACTION 참조 0행)
--   public.vocabularies                19  DELETE            (auth.users CASCADE · learning_records 자식 0행)
--   public.texts                        2  DELETE            (auth.users CASCADE · reading_sessions/quiz/echo 자식 0 · scores/dictation/pending_words SET NULL 0)
--   public.user_word_set_subscriptions  2  DELETE            (auth.users CASCADE)
--   public.user_profiles                2  DELETE            (auth.users CASCADE)
--   public.user_level_snapshots        2  DELETE            (⑧ 재평가 · 2026-11-12 추가)
--   public.user_diagnostic_results     2  DELETE            (⑧ 재평가 · 2026-11-12 추가)
--   public.funnel_events               41  DELETE            (auth.users SET NULL — 남기지 않고 지운다)
--   auth.identities                     2  DELETE            (auth.users CASCADE)
--   auth.sessions                       5  DELETE            (auth.users CASCADE · 실행 시점에 늘 수 있어 하한만 확인)
--   auth.users                          2  DELETE
--   그 밖: public/auth/storage 의 user 계열 uuid 열(FK 포함) 전수 조회 0행 · storage.objects owner 0행.
--
-- 되돌리기: 불가능하다. 삭제는 비가역이며 복구 SQL 은 없다(필요하면 실행 전 /db-checkpoint 스냅샷 또는
--   PITR 백업에서만 복원). fit_trial_records 의 user_id NULL 화도 원래 값을 이 파일 헤더의 uuid 로만 복원할 수 있다.
-- 안전장치: 한 트랜잭션. 대상 수가 2가 아니거나 표마다 실제 처리 행 수가 기대와 다르면 RAISE EXCEPTION → 전체 롤백.
-- 적용: 사용자 대화 승인(SQL 전문 · SHA-256 확인) 뒤에만. 데이터 삭제 별도 명시 승인 대상.

begin;

do $$
declare
  v_ids uuid[];
  n int;
begin
  select array_agg(id order by id) into v_ids from auth.users where email like 'r0core+%@example.com';
  if coalesce(array_length(v_ids, 1), 0) <> 2 then
    raise exception 'target users: expected 2, got %', coalesce(array_length(v_ids, 1), 0);
  end if;
  if not (v_ids @> array['13aa528a-1fe2-4f3d-9462-d1e857995fe1','0fa96744-5872-4d5d-bff6-9760938b9930']::uuid[]) then
    raise exception 'target user ids differ from the reviewed ids: %', v_ids;
  end if;

  delete from public.fit_trial_claims where user_id = any(v_ids);
  get diagnostics n = row_count; if n <> 2 then raise exception 'fit_trial_claims: expected 2, got %', n; end if;

  delete from public.fit_trial_pending where user_id = any(v_ids);
  get diagnostics n = row_count; if n <> 2 then raise exception 'fit_trial_pending: expected 2, got %', n; end if;

  update public.fit_trial_records set user_id = null where user_id = any(v_ids);
  get diagnostics n = row_count; if n <> 2 then raise exception 'fit_trial_records(user_id->null): expected 2, got %', n; end if;

  delete from public.article_practice_receipt where user_id = any(v_ids);
  get diagnostics n = row_count; if n <> 6 then raise exception 'article_practice_receipt: expected 6, got %', n; end if;

  select count(*) into n from public.factory_dcp_attempt
   where csat_attempt_id in (select id from public.csat_item_attempts where user_id = any(v_ids));
  if n <> 0 then raise exception 'factory_dcp_attempt references: expected 0, got %', n; end if;

  delete from public.csat_item_attempts where user_id = any(v_ids);
  get diagnostics n = row_count; if n <> 6 then raise exception 'csat_item_attempts: expected 6, got %', n; end if;

  select count(*) into n from public.learning_records
   where vocabulary_id in (select id from public.vocabularies where user_id = any(v_ids));
  if n <> 0 then raise exception 'learning_records children: expected 0, got %', n; end if;

  delete from public.vocabularies where user_id = any(v_ids);
  get diagnostics n = row_count; if n <> 19 then raise exception 'vocabularies: expected 19, got %', n; end if;

  select (select count(*) from public.reading_sessions  where text_id in (select id from public.texts where user_id = any(v_ids)))
       + (select count(*) from public.quiz_questions    where text_id in (select id from public.texts where user_id = any(v_ids)))
       + (select count(*) from public.echo_match_sessions where text_id in (select id from public.texts where user_id = any(v_ids)))
       + (select count(*) from public.scores            where text_id in (select id from public.texts where user_id = any(v_ids)))
       + (select count(*) from public.dictation_sessions where text_id in (select id from public.texts where user_id = any(v_ids)))
       + (select count(*) from public.pending_words     where text_id in (select id from public.texts where user_id = any(v_ids)))
    into n;
  if n <> 0 then raise exception 'texts children: expected 0, got %', n; end if;

  delete from public.texts where user_id = any(v_ids);
  get diagnostics n = row_count; if n <> 2 then raise exception 'texts: expected 2, got %', n; end if;

  delete from public.user_word_set_subscriptions where user_id = any(v_ids);
  get diagnostics n = row_count; if n <> 2 then raise exception 'user_word_set_subscriptions: expected 2, got %', n; end if;

  delete from public.user_profiles where user_id = any(v_ids);
  get diagnostics n = row_count; if n <> 2 then raise exception 'user_profiles: expected 2, got %', n; end if;

  -- 2026-11-12 추가(⑧ 재평가 실행분): 진단 결과·레벨 스냅숏 각 2 (auth.users CASCADE 지만 명시 삭제로 행 수를 확인한다)
  delete from public.user_level_snapshots where user_id = any(v_ids);
  get diagnostics n = row_count; if n <> 2 then raise exception 'user_level_snapshots: expected 2, got %', n; end if;
  delete from public.user_diagnostic_results where user_id = any(v_ids);
  get diagnostics n = row_count; if n <> 2 then raise exception 'user_diagnostic_results: expected 2, got %', n; end if;

  delete from public.funnel_events where user_id = any(v_ids);
  get diagnostics n = row_count; if n <> 41 then raise exception 'funnel_events: expected 41, got %', n; end if;

  delete from auth.identities where user_id = any(v_ids);
  get diagnostics n = row_count; if n <> 2 then raise exception 'auth.identities: expected 2, got %', n; end if;

  delete from auth.sessions where user_id = any(v_ids);
  get diagnostics n = row_count; if n < 5 then raise exception 'auth.sessions: expected >= 5, got %', n; end if;

  delete from auth.users where id = any(v_ids);
  get diagnostics n = row_count; if n <> 2 then raise exception 'auth.users: expected 2, got %', n; end if;

  select count(*) into n from public.fit_trial_records where user_id = any(v_ids);
  if n <> 0 then raise exception 'post-check fit_trial_records still linked: %', n; end if;
end $$;

commit;
