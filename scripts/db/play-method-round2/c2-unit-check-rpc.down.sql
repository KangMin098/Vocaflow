-- scripts/db/play-method-round2/c2-unit-check-rpc.down.sql
-- c2-unit-check-rpc.up.sql 되돌리기. 데이터를 지우지 않는다 — RPC 로 쓴 행은 그대로 남는다.
-- 보호자 직접 INSERT 를 지금(2026-12-22 적용 전)과 같은 상태로 되돌린다(정책 원문은 pg_policies 에서 읽은 값).
BEGIN;

GRANT INSERT ON public.play_unit_checks TO authenticated;
DROP POLICY IF EXISTS play_unit_checks_create ON public.play_unit_checks;
CREATE POLICY play_unit_checks_create ON public.play_unit_checks FOR INSERT TO authenticated
  WITH CHECK (guardian_id = (SELECT auth.uid()));

DROP FUNCTION IF EXISTS public.play_record_unit_check(uuid, uuid, text, jsonb, integer);

COMMIT;
