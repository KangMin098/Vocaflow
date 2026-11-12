-- supabase/migrations/20261112120000_funnel_events_client_event_id.sql
--
-- funnel_events 멱등 키(client_event_id) — R0-EVENT-INTEGRITY-20261112 FINDING 조치.
-- 사용자 승인 2026-11-12(스키마 변경). 기존 중복 28행은 지우지 않는다 — 집계에서만 접는다.
--
-- 기준: 적용 직전 dev 실측(2026-11-12) — 컬럼 id·occurred_at·user_id·event·surface·meta(anon_id 없음),
--   record_funnel_event(text,text,jsonb) 단일 오버로드 · EXECUTE anon/authenticated/service_role,
--   funnel_summary(integer) · EXECUTE service_role 만(anon/authenticated 없음 — 그대로 보존).
-- 이벤트 이름 CHECK(funnel_events_event_check)는 건드리지 않는다.
--
-- 인덱스: 부분 인덱스 대신 **전체 UNIQUE** — Postgres UNIQUE 는 NULL 끼리 충돌하지 않으므로 의미는
--   `WHERE client_event_id IS NOT NULL` 부분 인덱스와 같고, PostgREST upsert(on_conflict=client_event_id)
--   가 술어 없이 추론할 수 있다(서버 라우트가 service_role upsert 로 쓴다). 표 ~55k행이라 일반 CREATE INDEX.

SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '60s';

ALTER TABLE public.funnel_events ADD COLUMN IF NOT EXISTS client_event_id uuid;

COMMENT ON COLUMN public.funnel_events.client_event_id IS
  '클라이언트가 이벤트마다 만든 멱등 키(uuid). 같은 이벤트의 재전송(sendBeacon 실패→fetch 등)은 같은 값을 써 한 행만 남는다. NULL = 키 도입 전 행 또는 키 없는 호출.';

CREATE UNIQUE INDEX IF NOT EXISTS funnel_events_client_event_id_uniq
  ON public.funnel_events (client_event_id);

-- 인자가 하나 늘면 새 오버로드가 생기므로 옛 3인자를 지우고 4인자(마지막 DEFAULT NULL)로 다시 만든다.
-- 옛 3인자/2인자/1인자 호출은 DEFAULT 로 새 함수에 그대로 해석된다.
DROP FUNCTION IF EXISTS public.record_funnel_event(text, text, jsonb);

CREATE FUNCTION public.record_funnel_event(
  p_event           text,
  p_surface         text  DEFAULT NULL,
  p_meta            jsonb DEFAULT '{}'::jsonb,
  p_client_event_id uuid  DEFAULT NULL
) RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_id  bigint;
BEGIN
  -- 비로그인 호출은 조용히 버린다. 예외를 던지면 계측이 화면을 깨뜨린다.
  IF v_uid IS NULL THEN
    RETURN NULL;
  END IF;

  INSERT INTO funnel_events (user_id, event, surface, meta, client_event_id)
  VALUES (v_uid, p_event, p_surface, COALESCE(p_meta, '{}'::jsonb), p_client_event_id)
  ON CONFLICT (client_event_id) DO NOTHING
  RETURNING id INTO v_id;
  -- 중복(같은 client_event_id)이면 v_id 는 NULL — 이미 기록됐다는 뜻이다.
  RETURN v_id;
END;
$function$;

COMMENT ON FUNCTION public.record_funnel_event(text, text, jsonb, uuid) IS
  '퍼널 이벤트 1건 기록. user_id 는 auth.uid() 로 함수가 찍는다. p_client_event_id 가 같으면 두 번째부터 기록하지 않고 NULL 반환(멱등).';

REVOKE ALL ON FUNCTION public.record_funnel_event(text, text, jsonb, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_funnel_event(text, text, jsonb, uuid) TO anon, authenticated, service_role;

-- 집계용 뷰 — 키 도입 전 정확 중복(occurred_at·user_id·event·surface·meta 동일)을 한 행으로 접는다.
-- security_invoker: 읽는 사람의 RLS(본인 + admin/curator)를 그대로 따른다.
CREATE OR REPLACE VIEW public.funnel_events_dedup
WITH (security_invoker = true) AS
SELECT DISTINCT ON (e.occurred_at, e.user_id, e.event, e.surface, e.meta) e.*
FROM public.funnel_events e
ORDER BY e.occurred_at, e.user_id, e.event, e.surface, e.meta, e.id;

COMMENT ON VIEW public.funnel_events_dedup IS
  'funnel_events 집계 정본 — 정확 중복(occurred_at·user_id·event·surface·meta)을 가장 작은 id 한 행으로 접는다. 원본 중복행은 삭제하지 않는다(R0-EVENT-INTEGRITY-20261112).';

REVOKE ALL ON public.funnel_events_dedup FROM PUBLIC, anon;
GRANT SELECT ON public.funnel_events_dedup TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.funnel_summary(p_days integer DEFAULT 30)
RETURNS TABLE(event text, subjects bigint, events bigint)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT e.event, count(DISTINCT e.user_id) AS subjects, count(*) AS events
  FROM funnel_events_dedup e
  WHERE e.occurred_at > now() - make_interval(days => GREATEST(p_days, 1))
  GROUP BY e.event
$function$;
-- funnel_summary ACL 은 CREATE OR REPLACE 로 보존된다(service_role 만).

-- ── 되돌리기(rollback) ───────────────────────────────────────────────
-- CREATE OR REPLACE FUNCTION public.funnel_summary(p_days integer DEFAULT 30)
-- RETURNS TABLE(event text, subjects bigint, events bigint) LANGUAGE sql STABLE SECURITY DEFINER
-- SET search_path TO 'public' AS $f$
--   SELECT e.event, count(DISTINCT e.user_id) AS subjects, count(*) AS events
--   FROM funnel_events e
--   WHERE e.occurred_at > now() - make_interval(days => GREATEST(p_days, 1))
--   GROUP BY e.event
-- $f$;
-- DROP VIEW IF EXISTS public.funnel_events_dedup;
-- DROP FUNCTION IF EXISTS public.record_funnel_event(text, text, jsonb, uuid);
-- CREATE FUNCTION public.record_funnel_event(p_event text, p_surface text DEFAULT NULL, p_meta jsonb DEFAULT '{}'::jsonb)
-- RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $f$
-- DECLARE v_uid uuid := auth.uid(); v_id bigint;
-- BEGIN
--   IF v_uid IS NULL THEN RETURN NULL; END IF;
--   INSERT INTO funnel_events (user_id, event, surface, meta)
--   VALUES (v_uid, p_event, p_surface, COALESCE(p_meta, '{}'::jsonb)) RETURNING id INTO v_id;
--   RETURN v_id;
-- END; $f$;
-- REVOKE ALL ON FUNCTION public.record_funnel_event(text, text, jsonb) FROM PUBLIC;
-- GRANT EXECUTE ON FUNCTION public.record_funnel_event(text, text, jsonb) TO anon, authenticated, service_role;
-- DROP INDEX IF EXISTS public.funnel_events_client_event_id_uniq;
-- ALTER TABLE public.funnel_events DROP COLUMN IF EXISTS client_event_id;   -- 키 값 소실(데이터 삭제 · 별도 승인)
