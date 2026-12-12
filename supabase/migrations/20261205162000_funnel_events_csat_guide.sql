-- supabase/migrations/20261205162000_funnel_events_csat_guide.sql
-- ✅ 적용됨 · 2026-12-05 16:2x KST · 개발 DB(jajenrevcbmrpaliomxv) · 사용자 승인 · 적용 전 funnel_events_event_check 정의 md5 2244482dfa4430772f80eb4996d7428e(길이 3955 → 4330).
--   이 파일은 적용한 내용의 기록이다 — DB 에 다시 돌리지 않는다(다시 돌리면 md5 가드에서 멈춘다).
--   (옛 보류 파일 _pending_funnel_events_csat_guide.sql 를 정식 이름으로 옮김)
-- 학습지도 새 화면(CSAT_MAP_SCREEN_V2)의 전달 측정 이벤트 9개를 funnel_events 허용 목록에 더한다.
-- 방식: 20261115181000_funnel_events_csat_goal.sql 과 같다(지금 정의를 읽어 OR 절을 덧붙임 · 기존 행 0 변경 · 이름을 더하기만).
-- 실패 닫힘: funnel_events_event_check 가 없음 · 그 정의 md5 가 적용 전 값과 다름 · 원래 NOT VALID · 새 이름 가운데 하나라도 이미 있음 · 적용 후 VALID 아님 → 전부 되돌림.
--   (예전 가드 「check 제약이 정확히 1개」는 다른 작업의 funnel_events_story_discovery_props 가 더해져 2개라 실패한다 — 적용 때 이 가드로 바꿔 돌렸다)
-- 속성은 숫자 · 불리언 · 닫힌 열거형만(apps/web/src/lib/analytics/events.ts · csat-guide-events.test.ts).
--
-- 복구 SQL(새 이름의 행이 0행일 때만 · 행이 있으면 지우지 말고 멈춘다):
--   DO $$ DECLARE v_def text; v_names constant text[] := ARRAY['csat_guide_film','csat_guide_sheet_scene','csat_guide_first_action','csat_guide_next_step','csat_guide_card_step','csat_guide_lesson_next','csat_guide_lecture','csat_guide_round','csat_guide_engine_off']; v_tail text := ''; n text; BEGIN
--     IF (SELECT count(*) FROM public.funnel_events WHERE event = ANY (v_names)) > 0 THEN RAISE EXCEPTION 'csat_guide_* 행이 있다 — 되돌리지 않는다'; END IF;
--     FOREACH n IN ARRAY v_names LOOP v_tail := v_tail || ' OR (event = ''' || n || '''::text)'; END LOOP;
--     v_tail := v_tail || '))';
--     SELECT pg_get_constraintdef(oid) INTO STRICT v_def FROM pg_constraint WHERE conrelid = 'public.funnel_events'::regclass AND conname = 'funnel_events_event_check';
--     IF right(v_def, length(v_tail)) <> v_tail THEN RAISE EXCEPTION '정의 꼬리가 예상과 다르다'; END IF;
--     ALTER TABLE public.funnel_events DROP CONSTRAINT funnel_events_event_check;
--     EXECUTE 'ALTER TABLE public.funnel_events ADD CONSTRAINT funnel_events_event_check ' || left(v_def, length(v_def) - length(v_tail)) || '))';
--   END $$;
-- 되돌린 뒤의 정의 md5 가 2244482dfa4430772f80eb4996d7428e 와 같은지 본다.

set local lock_timeout = '3s';
set local statement_timeout = '60s';
lock table public.funnel_events in access exclusive mode;

do $$
declare
  v_names constant text[] := array[
    'csat_guide_film', 'csat_guide_sheet_scene', 'csat_guide_first_action',
    'csat_guide_next_step', 'csat_guide_card_step', 'csat_guide_lesson_next',
    'csat_guide_lecture', 'csat_guide_round', 'csat_guide_engine_off'
  ];
  v_expected_md5 constant text := '2244482dfa4430772f80eb4996d7428e';
  v_def text;
  v_valid boolean;
  v_comment text;
  v_inner text;
  v_add text := '';
  v_n integer;
  v_after_valid boolean;
  n text;
begin
  select count(*) into v_n from pg_catalog.pg_constraint c
   where c.conrelid = 'public.funnel_events'::regclass and c.conname = 'funnel_events_event_check' and c.contype = 'c';
  if v_n <> 1 then raise exception 'csat_guide: funnel_events_event_check 가 하나가 아니다(%)', v_n; end if;
  select pg_catalog.pg_get_constraintdef(c.oid), c.convalidated, pg_catalog.obj_description(c.oid, 'pg_constraint')
    into strict v_def, v_valid, v_comment
    from pg_catalog.pg_constraint c
   where c.conrelid = 'public.funnel_events'::regclass and c.conname = 'funnel_events_event_check' and c.contype = 'c';
  if pg_catalog.md5(v_def) <> v_expected_md5 then
    raise exception 'csat_guide: 정의 md5 가 적용 전 값과 다르다(% · 이미 적용됐거나 다른 작업이 바꿈)', pg_catalog.md5(v_def);
  end if;
  if not v_valid then raise exception 'csat_guide: 원래 제약이 NOT VALID'; end if;
  foreach n in array v_names loop
    if pg_catalog.strpos(v_def, '''' || n || '''') > 0 then raise exception 'csat_guide: % 이(가) 이미 정의에 있다', n; end if;
    v_add := v_add || pg_catalog.format(' or (event = %L::text)', n);
  end loop;
  v_inner := pg_catalog.substring(v_def, '^CHECK \((.*)\)$');
  if v_inner is null then raise exception 'csat_guide: CHECK 식을 꺼내지 못했다'; end if;

  alter table public.funnel_events drop constraint funnel_events_event_check;
  execute 'alter table public.funnel_events add constraint funnel_events_event_check check (' || v_inner || v_add || ')';
  if v_comment is not null then
    execute pg_catalog.format('comment on constraint funnel_events_event_check on public.funnel_events is %L', v_comment);
  end if;

  select c.convalidated into strict v_after_valid from pg_catalog.pg_constraint c
   where c.conrelid = 'public.funnel_events'::regclass and c.conname = 'funnel_events_event_check';
  if not v_after_valid then raise exception 'csat_guide: 적용 후 제약이 VALID 가 아니다'; end if;
end
$$;
