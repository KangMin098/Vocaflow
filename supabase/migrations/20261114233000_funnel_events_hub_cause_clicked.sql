-- supabase/migrations/20261114233000_funnel_events_hub_cause_clicked.sql
-- 트랙 B 지시 #13 — `/hub` 반복 오답 원인 한 줄의 클릭 이벤트 `hub_cause_clicked` 를 funnel_events 허용 목록에 더한다. 개발 DB 에만.
-- 방식: 20261114190000_funnel_events_judge_first_events.sql 과 같다(지금 정의를 읽어 OR 절 하나를 덧붙임 · 기존 행 0 변경 · 이름을 더하기만).
-- 실패 닫힘: check 제약이 정확히 1개가 아님 · 원래 NOT VALID · 새 이름이 이미 있음 · 적용 후 VALID 아님 → 전부 되돌림.
--
-- 복구 SQL(새 이름의 행이 0행일 때만 · 행이 있으면 지우지 말고 멈춘다) — 적용 뒤 읽기 전용 계산으로 되돌린 정의 md5 = 적용 전 64bda414…6571 일치 확인:
--   DO $$ DECLARE v_def text; v_tail constant text := ' OR (event = ''hub_cause_clicked''::text)))'; BEGIN
--     IF (SELECT count(*) FROM public.funnel_events WHERE event = 'hub_cause_clicked') > 0 THEN RAISE EXCEPTION 'hub_cause_clicked 행이 있다 — 되돌리지 않는다'; END IF;
--     SELECT pg_get_constraintdef(oid) INTO STRICT v_def FROM pg_constraint WHERE conrelid = 'public.funnel_events'::regclass AND conname = 'funnel_events_event_check';
--     IF right(v_def, length(v_tail)) <> v_tail THEN RAISE EXCEPTION '정의 꼬리가 예상과 다르다'; END IF;
--     ALTER TABLE public.funnel_events DROP CONSTRAINT funnel_events_event_check;
--     EXECUTE 'ALTER TABLE public.funnel_events ADD CONSTRAINT funnel_events_event_check ' || left(v_def, length(v_def) - length(v_tail)) || '))';
--   END $$;

set local lock_timeout = '3s';
set local statement_timeout = '60s';
lock table public.funnel_events in access exclusive mode;

do $$
declare
  v_def text;
  v_valid boolean;
  v_comment text;
  v_inner text;
  v_n integer;
  v_after_valid boolean;
begin
  select count(*) into v_n from pg_catalog.pg_constraint c where c.conrelid = 'public.funnel_events'::regclass and c.contype = 'c';
  if v_n <> 1 then raise exception 'hub_cause_clicked: funnel_events check 제약이 정확히 1개가 아니다(%)', v_n; end if;
  select pg_catalog.pg_get_constraintdef(c.oid), c.convalidated, pg_catalog.obj_description(c.oid, 'pg_constraint')
    into strict v_def, v_valid, v_comment
    from pg_catalog.pg_constraint c
   where c.conrelid = 'public.funnel_events'::regclass and c.conname = 'funnel_events_event_check' and c.contype = 'c';
  if not v_valid then raise exception 'hub_cause_clicked: 원래 제약이 NOT VALID'; end if;
  if pg_catalog.strpos(v_def, 'hub_cause_clicked') > 0 then raise exception 'hub_cause_clicked: 이미 정의에 있다'; end if;
  v_inner := pg_catalog.substring(v_def, '^CHECK \((.*)\)$');
  if v_inner is null then raise exception 'hub_cause_clicked: CHECK 식을 꺼내지 못했다'; end if;

  alter table public.funnel_events drop constraint funnel_events_event_check;
  execute 'alter table public.funnel_events add constraint funnel_events_event_check check (' || v_inner || ' or (event = ''hub_cause_clicked''::text))';
  if v_comment is not null then
    execute pg_catalog.format('comment on constraint funnel_events_event_check on public.funnel_events is %L', v_comment);
  end if;

  select c.convalidated into strict v_after_valid from pg_catalog.pg_constraint c
   where c.conrelid = 'public.funnel_events'::regclass and c.conname = 'funnel_events_event_check';
  if not v_after_valid then raise exception 'hub_cause_clicked: 적용 후 제약이 VALID 가 아니다'; end if;
end
$$;
