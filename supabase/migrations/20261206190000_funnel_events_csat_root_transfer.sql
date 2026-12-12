-- supabase/migrations/20261206190000_funnel_events_csat_root_transfer.sql (검수 세션이 2026-12-06 19:00 전 개발 DB 에 적용 · 이 파일은 저장소 기록)
-- 뿌리 화면 선택(csat_root_selected) · 전이 링크 열기(csat_transfer_link_opened) 이벤트를 funnel_events 허용 목록에 더한다.
-- 방식: 20261118131000_funnel_events_csat_goal_bank.sql 과 같다(지금 정의를 읽어 OR 절 하나를 덧붙임 · 기존 행 0 변경 · 이름을 더하기만).
-- 개발 DB 에는 이미 적용돼 있다(정의 꼬리 「OR (event = ANY (ARRAY['csat_root_selected'::text, 'csat_transfer_link_opened'::text]))」 — 2026-12-06 조회 확인) — 다시 돌리지 않는다.
--   다른 환경에서 돌리면: 두 이름이 이미 다 있으면 아무것도 안 하고 끝낸다 · 하나만 있으면 멈춘다.
-- 실패 닫힘: funnel_events_event_check 가 정확히 1개가 아님 · 원래 NOT VALID · 적용 후 VALID 아님 → 전부 되돌림.
--
-- 복구 SQL(두 이름의 행이 0행일 때만 · 행이 있으면 지우지 말고 멈춘다):
--   DO $$ DECLARE v_def text; v_tail constant text := ' OR (event = ANY (ARRAY[''csat_root_selected''::text, ''csat_transfer_link_opened''::text]))))'; BEGIN
--     IF (SELECT count(*) FROM public.funnel_events WHERE event IN ('csat_root_selected','csat_transfer_link_opened')) > 0 THEN RAISE EXCEPTION '행이 있다 — 되돌리지 않는다'; END IF;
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
  v_names constant text[] := array['csat_root_selected', 'csat_transfer_link_opened'];
  v_def text;
  v_valid boolean;
  v_comment text;
  v_inner text;
  v_n integer;
  v_have integer := 0;
  v_after_valid boolean;
  n text;
begin
  select count(*) into v_n from pg_catalog.pg_constraint c where c.conrelid = 'public.funnel_events'::regclass and c.contype = 'c' and c.conname = 'funnel_events_event_check';
  if v_n <> 1 then raise exception 'csat_root: funnel_events_event_check 가 정확히 1개가 아니다(%)', v_n; end if;
  select pg_catalog.pg_get_constraintdef(c.oid), c.convalidated, pg_catalog.obj_description(c.oid, 'pg_constraint')
    into strict v_def, v_valid, v_comment
    from pg_catalog.pg_constraint c
   where c.conrelid = 'public.funnel_events'::regclass and c.conname = 'funnel_events_event_check' and c.contype = 'c';
  if not v_valid then raise exception 'csat_root: 원래 제약이 NOT VALID'; end if;
  foreach n in array v_names loop
    if pg_catalog.strpos(v_def, '''' || n || '''') > 0 then v_have := v_have + 1; end if;
  end loop;
  if v_have = 2 then raise notice 'csat_root: 두 이름이 이미 있다 — 건너뜀'; return; end if;
  if v_have = 1 then raise exception 'csat_root: 두 이름 가운데 하나만 있다 — 멈춤'; end if;
  v_inner := pg_catalog.substring(v_def, '^CHECK \((.*)\)$');
  if v_inner is null then raise exception 'csat_root: CHECK 식을 꺼내지 못했다'; end if;

  alter table public.funnel_events drop constraint funnel_events_event_check;
  execute 'alter table public.funnel_events add constraint funnel_events_event_check check (' || v_inner
    || ' OR (event = ANY (ARRAY[''csat_root_selected''::text, ''csat_transfer_link_opened''::text])))';
  if v_comment is not null then
    execute pg_catalog.format('comment on constraint funnel_events_event_check on public.funnel_events is %L', v_comment);
  end if;

  select c.convalidated into strict v_after_valid from pg_catalog.pg_constraint c
   where c.conrelid = 'public.funnel_events'::regclass and c.conname = 'funnel_events_event_check';
  if not v_after_valid then raise exception 'csat_root: 적용 후 제약이 VALID 가 아니다'; end if;
end
$$;
