-- output/claude-team/r0-trial-link-d2/proposed.check.sql
-- R0-TRIAL-LINK-D2-WIRING-20261101 v1 · T-0360 — PROPOSAL ONLY · 미적용 · 사용자 DB 승인 전 실행 금지
-- T-0359 다섯 표 제안과 묶지 않는다(독립 CHECK 하나만).
--
-- 목적: funnel_events_event_check 를 「현재 허용 목록 ∪ {fit_trial_link_opened, fit_trial_link_action}」 으로 다시 건다.
--   · 기존 허용 이름은 하나도 빼지 않는다(기존 식 전문을 그대로 두고 OR 하나만 덧붙인다).
--   · 기존 행 0 변경 · 0 삭제(UPDATE/DELETE 없음). 새 제약은 일반 ADD 라 기존 행 전부를 다시 검증한다(VALID).
--
-- ⚠️ 실제 동작 공개: ALTER TABLE … DROP CONSTRAINT funnel_events_event_check 뒤 같은 이름으로 ADD CONSTRAINT 한다.
--   한 트랜잭션 · ACCESS EXCLUSIVE 잠금(lock_timeout 3s) — 그 사이 다른 쓰기는 기다리고, 실패하면 전부 되돌린다.
--
-- 사전 단언(실패 닫힘):
--   · funnel_events 의 check 제약이 정확히 1개 · 이름 funnel_events_event_check · VALID
--   · 정의 MD5 = af34458710b52fdc08ee0ce8554288e9 (constraint.readonly.json definition_md5)
--   · 정의 sha256 = 3a5bf338d85d2cf1ce1aec73210528433eaf855d270e221c4bb30a94beab231d
--   · fit_trial_link_ 이 아직 정의에 없음
-- 사후 단언(실패 닫힘):
--   · 정의 sha256 = 2f8653c2d7a55beb0172139b0232c4124ab6f9c1b9a1ec9c0868dbcde5a0530b
--     기대 정의 전문: expected-after.definition.txt. 결정적 유도(식 트리를 자르지 않는다):
--       원래 정의 = 'CHECK ((' || L || '))' 이고 L 은 최상위 OR 피연산자 목록 `(event = ANY (...)) OR … OR (event = ANY (...))` 전체다
--       (정규식 ^CHECK \(\((.*)\)\)$ 로 꺼낸다 — 바깥 두 겹만 벗기고 각 ANY(ARRAY[…]) 의 괄호는 그대로 둔다).
--       아래 DDL 은 check (<원래 CHECK 안 식> or (event = any (array[...두 이름...]))) 이고, Postgres 는 중첩 OR 를 한 BoolExpr 로
--       평탄화해 'CHECK ((' || L || ' OR (event = ANY (ARRAY[''fit_trial_link_opened''::text, ''fit_trial_link_action''::text]))))' 로 되읽는다.
--       같은 평탄화는 스냅숏 자체가 증거다(story_* 뒤 20261028015035 의 fit_trial_* 가 같은 층의 OR 피연산자로 붙어 있다).
--     되읽은 정의가 다르면 사후 단언이 예외를 내고 트랜잭션 전체가 되돌려진다(데이터 무변경).
--   · convalidated = true · 새 두 이름이 정의에 있음 · 행 수 불변
-- 메타데이터: 제약 설명이 있으면 다시 붙인다. 마이그레이션 이름 제안 = fit_trial_link_telemetry_events
--   (apply_migration 으로 적용하면 supabase_migrations 에 한 행이 기록된다).
--
-- 비삭제 비활성화 경로(롤백 없이 끄기): DB 를 건드리지 않는다 — 서버 env FIT_TRIAL_LINK_ENABLED 를 비우거나 '1' 이 아닌 값으로 두면
--   수신구가 두 이벤트를 세션 · 클라이언트 생성 전에 버린다(기본값이 꺼짐). 이미 들어간 행은 지우지 않는다.
-- 제약 되돌리기가 필요하면 별도 승인: 두 이름의 행이 0 일 때만 원래 정의(af34…)로 DROP/ADD 를 다시 한다 — 행이 있으면 중단(삭제하지 않는다).

-- 트랜잭션 경계: 아래 BEGIN … COMMIT 한 덩어리가 전부다. SET LOCAL · LOCK · DROP/ADD · 사후 단언이 모두 그 안에서 돌고,
--   DO 블록이 예외를 내면 COMMIT 은 ROLLBACK 으로 끝난다(잠금은 COMMIT/ROLLBACK 에서 풀린다). apply_migration 처럼 바깥에서
--   이미 트랜잭션을 여는 실행기에서는 BEGIN/COMMIT 두 줄을 빼고 그 실행기의 단일 트랜잭션을 경계로 삼는다.
begin;
set local lock_timeout = '3s';
set local statement_timeout = '60s';
lock table public.funnel_events in access exclusive mode;

do $$
declare
  v_snapshot_md5 constant text := 'af34458710b52fdc08ee0ce8554288e9';
  v_snapshot_sha constant text := '3a5bf338d85d2cf1ce1aec73210528433eaf855d270e221c4bb30a94beab231d';
  v_expected_sha constant text := '2f8653c2d7a55beb0172139b0232c4124ab6f9c1b9a1ec9c0868dbcde5a0530b';
  v_def text;
  v_valid boolean;
  v_comment text;
  v_inner text;
  v_n integer;
  v_rows_before bigint;
  v_rows_after bigint;
  v_after text;
  v_after_valid boolean;
begin
  select count(*) into v_n from pg_catalog.pg_constraint c
   where c.conrelid = 'public.funnel_events'::regclass and c.contype = 'c';
  if v_n <> 1 then
    raise exception 'trial link telemetry: funnel_events check 제약이 정확히 1개가 아니다(%)', v_n;
  end if;
  select pg_catalog.pg_get_constraintdef(c.oid), c.convalidated, pg_catalog.obj_description(c.oid, 'pg_constraint')
    into strict v_def, v_valid, v_comment
    from pg_catalog.pg_constraint c
   where c.conrelid = 'public.funnel_events'::regclass and c.conname = 'funnel_events_event_check' and c.contype = 'c';
  if pg_catalog.md5(v_def) <> v_snapshot_md5
     or pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(v_def, 'UTF8')), 'hex') <> v_snapshot_sha then
    raise exception 'trial link telemetry: 제약 정의가 스냅숏과 다르다(드리프트) — 새 SELECT 로 제안을 다시 만든다';
  end if;
  if not v_valid then
    raise exception 'trial link telemetry: 원래 제약이 NOT VALID';
  end if;
  if pg_catalog.strpos(v_def, 'fit_trial_link_') > 0 then
    raise exception 'trial link telemetry: fit_trial_link_ 이 이미 정의에 있다';
  end if;
  v_inner := pg_catalog.substring(v_def, '^CHECK \((.*)\)$');
  if v_inner is null then
    raise exception 'trial link telemetry: CHECK 식을 꺼내지 못했다';
  end if;
  select count(*) into v_rows_before from public.funnel_events;

  alter table public.funnel_events drop constraint funnel_events_event_check;
  execute 'alter table public.funnel_events add constraint funnel_events_event_check check ('
       || v_inner
       || ' or (event = any (array[''fit_trial_link_opened''::text, ''fit_trial_link_action''::text])))';
  if v_comment is not null then
    execute pg_catalog.format('comment on constraint funnel_events_event_check on public.funnel_events is %L', v_comment);
  end if;

  select pg_catalog.pg_get_constraintdef(c.oid), c.convalidated into strict v_after, v_after_valid
    from pg_catalog.pg_constraint c
   where c.conrelid = 'public.funnel_events'::regclass and c.conname = 'funnel_events_event_check';
  if pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(v_after, 'UTF8')), 'hex') <> v_expected_sha then
    raise exception 'trial link telemetry: 적용 후 정의가 기대값과 다르다 — 전부 되돌린다';
  end if;
  if not v_after_valid then
    raise exception 'trial link telemetry: 적용 후 제약이 VALID 가 아니다';
  end if;
  if pg_catalog.strpos(v_after, '''fit_trial_link_opened''') = 0 or pg_catalog.strpos(v_after, '''fit_trial_link_action''') = 0 then
    raise exception 'trial link telemetry: 새 이름이 정의에 없다';
  end if;
  select count(*) into v_rows_after from public.funnel_events;
  if v_rows_after <> v_rows_before then
    raise exception 'trial link telemetry: 행 수가 바뀌었다(% → %)', v_rows_before, v_rows_after;
  end if;
end
$$;

commit;
