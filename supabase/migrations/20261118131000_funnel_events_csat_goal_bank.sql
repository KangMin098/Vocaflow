-- supabase/migrations/20261118131000_funnel_events_csat_goal_bank.sql (S41 §0 승인 · 개발 DB 적용 2026-11-18 · 이전 이름 _pending_funnel_events_csat_goal_bank.sql)
-- 트랙 B S25 §1-7 — 학습지도 v5 교재 은행 이벤트 3개(품목 넣음 · 꼭지 시작 · 꼭지 끝)를 funnel_events 허용 목록에 더한다. 개발 DB 에만.
-- 방식: 20261114233000_funnel_events_hub_cause_clicked.sql 과 같다(지금 정의를 읽어 OR 절을 덧붙임 · 기존 행 0 변경 · 이름을 더하기만).
-- 실패 닫힘: funnel_events_event_check 가 정확히 1개가 아님(S41 — 표에는 이 제약과 상관없는 check 제약 funnel_events_story_discovery_props 가 하나 더 있어 「표의 check 제약 1개」 조건을 이 이름으로 좁혔다 · 그 제약은 건드리지 않는다) · 원래 NOT VALID · 새 이름 가운데 하나라도 이미 있음 · 적용 후 VALID 아님 → 전부 되돌림.
--
-- 복구 SQL(새 이름의 행이 0행일 때만 · 행이 있으면 지우지 말고 멈춘다):
--   DO $$ DECLARE v_def text; v_names constant text[] := ARRAY['csat_goal_bank_product_added','csat_goal_bank_lesson_started','csat_goal_bank_lesson_finished']; v_tail text := ''; n text; BEGIN
--     IF (SELECT count(*) FROM public.funnel_events WHERE event = ANY (v_names)) > 0 THEN RAISE EXCEPTION 'csat_goal_bank_* 행이 있다 — 되돌리지 않는다'; END IF;
--     FOREACH n IN ARRAY v_names LOOP v_tail := v_tail || ' OR (event = ''' || n || '''::text)'; END LOOP;
--     v_tail := v_tail || '))';
--     SELECT pg_get_constraintdef(oid) INTO STRICT v_def FROM pg_constraint WHERE conrelid = 'public.funnel_events'::regclass AND conname = 'funnel_events_event_check';
--     IF right(v_def, length(v_tail)) <> v_tail THEN RAISE EXCEPTION '정의 꼬리가 예상과 다르다'; END IF;
--     ALTER TABLE public.funnel_events DROP CONSTRAINT funnel_events_event_check;
--     EXECUTE 'ALTER TABLE public.funnel_events ADD CONSTRAINT funnel_events_event_check ' || left(v_def, length(v_def) - length(v_tail)) || '))';
--   END $$;
-- 적용 전 정의 md5 는 적용 직전에 다시 조회해 적는다(S13 이후 정의가 바뀌었다).
-- 개발 DB 적용 기록(2026-11-18 · S41 · apply_migration name=funnel_events_csat_goal_bank · DB version 20261118041229 · 파일 sha256 은 이 줄을 더하기 전 c16168d8…f2dbc):
--   funnel_events_event_check 앞 md5 2637e382283debb1acfd30aa8bacd2b2(3685자) → 뒤 24868f7bb9e5dc31ac3aa3001bb1569c(3838자) · VALID
--   뒤 정의에서 새 세 OR 절을 빼면 앞 md5 와 같다 · 위 복구 SQL 의 계산(꼬리 떼고 "))")도 앞 md5 와 같다(조회로 확인 · 실행하지 않음)
--   funnel_events_story_discovery_props 앞뒤 md5 950ef2a86da395ac5db1bd8d10635fbc 그대로 · funnel_events 58,813행 그대로

set local lock_timeout = '3s';
set local statement_timeout = '60s';
lock table public.funnel_events in access exclusive mode;

do $$
declare
  v_names constant text[] := array[
    'csat_goal_bank_product_added', 'csat_goal_bank_lesson_started', 'csat_goal_bank_lesson_finished'
  ];
  v_def text;
  v_valid boolean;
  v_comment text;
  v_inner text;
  v_add text := '';
  v_n integer;
  v_after_valid boolean;
  n text;
begin
  select count(*) into v_n from pg_catalog.pg_constraint c where c.conrelid = 'public.funnel_events'::regclass and c.contype = 'c' and c.conname = 'funnel_events_event_check';
  if v_n <> 1 then raise exception 'csat_goal: funnel_events_event_check 가 정확히 1개가 아니다(%)', v_n; end if;
  select pg_catalog.pg_get_constraintdef(c.oid), c.convalidated, pg_catalog.obj_description(c.oid, 'pg_constraint')
    into strict v_def, v_valid, v_comment
    from pg_catalog.pg_constraint c
   where c.conrelid = 'public.funnel_events'::regclass and c.conname = 'funnel_events_event_check' and c.contype = 'c';
  if not v_valid then raise exception 'csat_goal: 원래 제약이 NOT VALID'; end if;
  foreach n in array v_names loop
    if pg_catalog.strpos(v_def, '''' || n || '''') > 0 then raise exception 'csat_goal: % 이(가) 이미 정의에 있다', n; end if;
    v_add := v_add || pg_catalog.format(' or (event = %L::text)', n);
  end loop;
  v_inner := pg_catalog.substring(v_def, '^CHECK \((.*)\)$');
  if v_inner is null then raise exception 'csat_goal: CHECK 식을 꺼내지 못했다'; end if;

  alter table public.funnel_events drop constraint funnel_events_event_check;
  execute 'alter table public.funnel_events add constraint funnel_events_event_check check (' || v_inner || v_add || ')';
  if v_comment is not null then
    execute pg_catalog.format('comment on constraint funnel_events_event_check on public.funnel_events is %L', v_comment);
  end if;

  select c.convalidated into strict v_after_valid from pg_catalog.pg_constraint c
   where c.conrelid = 'public.funnel_events'::regclass and c.conname = 'funnel_events_event_check';
  if not v_after_valid then raise exception 'csat_goal: 적용 후 제약이 VALID 가 아니다'; end if;
end
$$;
