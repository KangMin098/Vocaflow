-- supabase/migrations/20261114190000_funnel_events_judge_first_events.sql
-- 판단 먼저(트랙 A · A6) — funnel_events 허용 목록에 이벤트 이름 3개 추가. 개발 DB(jajenrevcbmrpaliomxv)에만 적용.
-- 승인: 2026-11-14 사용자(NEXT_A #3). 적용 SQL 은 아래 본문 = A6_funnel_events_judge_first.apply.sql(sha256 29d39ccb240a1dd246859ebeb9839ce89109fd851c91c9ee94017762c11c3f54) 그대로.
-- 복구 SQL(새 이름의 행이 0행일 때만 동작 · 실행은 별도 승인) — 이 파일 끝의 주석 블록.

-- A6_funnel_events_judge_first.apply.sql — 제안(DRAFT) · 미적용 · 사용자 DB 승인 전 실행 금지
-- 목적: funnel_events_event_check 를 「스냅숏 허용 목록 ∪ {csat_judge_submitted, csat_judge_skipped, csat_contrast_viewed}」 로 다시 건다.
--       기존 행 0 변경(허용 이름을 **더하기만** 한다 — 지금 있는 55,796행은 모두 그대로 유효).
-- 대상: public.funnel_events 의 CHECK 제약 funnel_events_event_check 하나. 표 구조 · 다른 제약 · 함수 · 정책 · 권한 변경 없음.
-- 실행: 승인 뒤 apply_migration(한 트랜잭션) 또는 승인형 러너로만.
-- 실패 닫힘(전부 되돌림):
--   · check 제약이 정확히 1개가 아님 · 적용 전 정의 sha256 ≠ 스냅숏(2f8653c2…530b · 2026-11-14 조회) · NOT VALID
--   · 새 이름이 이미 정의에 있음
--   · 적용 후 정의 sha256 ≠ 기대값(e435087b…f48c) · 적용 후 VALID 아님
-- 잠금: ACCESS EXCLUSIVE(제약 교체 동안 · lock_timeout 3초 — 못 잡으면 실패하고 아무것도 바뀌지 않는다). 재검증은 55,796행 전수 스캔 1회.
-- 방식: 2026-10-28 `20261028015035_fit_trial_telemetry_events.sql` 과 같은 방식(현재 정의를 읽어 OR 절 하나를 덧붙임).

set local lock_timeout = '3s';
set local statement_timeout = '60s';
lock table public.funnel_events in access exclusive mode;

do $$
declare
  v_snapshot_sha constant text := '2f8653c2d7a55beb0172139b0232c4124ab6f9c1b9a1ec9c0868dbcde5a0530b';
  v_expected_sha constant text := 'e435087b6e191eb88f076949761ef7056da3ffb5123009c5da928e0ba5bff48c';
  v_def text;
  v_valid boolean;
  v_comment text;
  v_inner text;
  v_n integer;
  v_after text;
  v_after_valid boolean;
begin
  select count(*) into v_n from pg_catalog.pg_constraint c
   where c.conrelid = 'public.funnel_events'::regclass and c.contype = 'c';
  if v_n <> 1 then
    raise exception 'judge-first events: funnel_events check 제약이 정확히 1개가 아니다(%)', v_n;
  end if;
  select pg_catalog.pg_get_constraintdef(c.oid), c.convalidated, pg_catalog.obj_description(c.oid, 'pg_constraint')
    into strict v_def, v_valid, v_comment
    from pg_catalog.pg_constraint c
   where c.conrelid = 'public.funnel_events'::regclass and c.conname = 'funnel_events_event_check' and c.contype = 'c';
  if pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(v_def, 'UTF8')), 'hex') <> v_snapshot_sha then
    raise exception 'judge-first events: 제약 정의가 스냅숏과 다르다(드리프트) — 새 SELECT 로 제안을 다시 만든다';
  end if;
  if not v_valid then
    raise exception 'judge-first events: 원래 제약이 NOT VALID';
  end if;
  if pg_catalog.strpos(v_def, 'csat_judge_') > 0 or pg_catalog.strpos(v_def, 'csat_contrast_viewed') > 0 then
    raise exception 'judge-first events: 새 이름이 이미 정의에 있다';
  end if;
  v_inner := pg_catalog.substring(v_def, '^CHECK \((.*)\)$');
  if v_inner is null then
    raise exception 'judge-first events: CHECK 식을 꺼내지 못했다';
  end if;

  alter table public.funnel_events drop constraint funnel_events_event_check;
  execute 'alter table public.funnel_events add constraint funnel_events_event_check check ('
       || v_inner
       || ' or (event = any (array[''csat_judge_submitted''::text, ''csat_judge_skipped''::text, ''csat_contrast_viewed''::text])))';
  if v_comment is not null then
    execute pg_catalog.format('comment on constraint funnel_events_event_check on public.funnel_events is %L', v_comment);
  end if;

  select pg_catalog.pg_get_constraintdef(c.oid), c.convalidated into strict v_after, v_after_valid
    from pg_catalog.pg_constraint c
   where c.conrelid = 'public.funnel_events'::regclass and c.conname = 'funnel_events_event_check';
  if pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(v_after, 'UTF8')), 'hex') <> v_expected_sha then
    raise exception 'judge-first events: 적용 후 정의가 기대값과 다르다 — 전부 되돌린다';
  end if;
  if not v_after_valid then
    raise exception 'judge-first events: 적용 후 제약이 VALID 가 아니다';
  end if;
end
$$;

-- ── 복구 SQL ─────────────────────────────────────────────
-- -- A6_funnel_events_judge_first.rollback.sql — 복구(DRAFT) · 적용분을 되돌릴 때만 · 사용자 승인 뒤 실행
-- -- 전제: 지금 정의가 적용 후 기대값(e435087b…f48c)과 정확히 같고, 새 이름 세 가지의 행이 **0행**일 때만 되돌린다.
-- --       새 이름의 행이 있으면 실패하고 아무것도 바꾸지 않는다(그 행들을 지우는 것은 데이터 삭제 — 별도 명시 승인 사항).
-- -- 결과: 제약 정의가 적용 전 스냅숏(2f8653c2…530b)으로 돌아간다. 기존 행 0 변경.
-- 
-- set local lock_timeout = '3s';
-- set local statement_timeout = '60s';
-- lock table public.funnel_events in access exclusive mode;
-- 
-- do $$
-- declare
--   v_applied_sha constant text := 'e435087b6e191eb88f076949761ef7056da3ffb5123009c5da928e0ba5bff48c';
--   v_snapshot_sha constant text := '2f8653c2d7a55beb0172139b0232c4124ab6f9c1b9a1ec9c0868dbcde5a0530b';
--   v_tail constant text := ' OR (event = ANY (ARRAY[''csat_judge_submitted''::text, ''csat_judge_skipped''::text, ''csat_contrast_viewed''::text]))))';
--   v_def text;
--   v_comment text;
--   v_inner text;
--   v_rows bigint;
--   v_after text;
-- begin
--   select pg_catalog.pg_get_constraintdef(c.oid), pg_catalog.obj_description(c.oid, 'pg_constraint')
--     into strict v_def, v_comment
--     from pg_catalog.pg_constraint c
--    where c.conrelid = 'public.funnel_events'::regclass and c.conname = 'funnel_events_event_check' and c.contype = 'c';
--   if pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(v_def, 'UTF8')), 'hex') <> v_applied_sha then
--     raise exception 'judge-first events rollback: 지금 정의가 적용 후 기대값과 다르다 — 되돌리지 않는다';
--   end if;
--   select count(*) into v_rows from public.funnel_events
--    where event in ('csat_judge_submitted', 'csat_judge_skipped', 'csat_contrast_viewed');
--   if v_rows > 0 then
--     raise exception 'judge-first events rollback: 새 이름의 행이 % 건 있다 — 되돌리지 않는다', v_rows;
--   end if;
--   if pg_catalog.right(v_def, pg_catalog.length(v_tail)) <> v_tail then
--     raise exception 'judge-first events rollback: 정의의 꼬리가 예상과 다르다';
--   end if;
--   -- 적용 전 식 = 지금 정의에서 덧붙인 OR 절을 뗀 것
--   v_inner := pg_catalog.substring(pg_catalog.left(v_def, pg_catalog.length(v_def) - pg_catalog.length(v_tail)) || '))', '^CHECK \((.*)\)$');
--   if v_inner is null then
--     raise exception 'judge-first events rollback: CHECK 식을 꺼내지 못했다';
--   end if;
--   alter table public.funnel_events drop constraint funnel_events_event_check;
--   execute 'alter table public.funnel_events add constraint funnel_events_event_check check (' || v_inner || ')';
--   if v_comment is not null then
--     execute pg_catalog.format('comment on constraint funnel_events_event_check on public.funnel_events is %L', v_comment);
--   end if;
--   select pg_catalog.pg_get_constraintdef(c.oid) into strict v_after
--     from pg_catalog.pg_constraint c
--    where c.conrelid = 'public.funnel_events'::regclass and c.conname = 'funnel_events_event_check';
--   if pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(v_after, 'UTF8')), 'hex') <> v_snapshot_sha then
--     raise exception 'judge-first events rollback: 되돌린 정의가 스냅숏과 다르다 — 전부 되돌린다';
--   end if;
-- end
-- $$;
