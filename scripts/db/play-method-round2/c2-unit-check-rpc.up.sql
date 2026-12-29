-- scripts/db/play-method-round2/c2-unit-check-rpc.up.sql
-- 들머리 확인 기록(play_unit_checks)의 서버 강제 — 승인 ③(2026-12-22 「들머리 확인 기록을 서버 함수로만」). 승인 대기.
-- A(아는 유닛 건너뛰기 · 보류)와 따로다: 건너뛰기 표·play_curriculum_write 는 건드리지 않는다.
-- 1) play_record_unit_check RPC(서버 전용) — 호출자 service_role, 아이 소유, 응답 모양, 한 아이·한 유닛 한 번(같은 응답 재전송은 통과)
-- 2) play_unit_checks 의 보호자 직접 INSERT 를 막는다(읽기 정책 play_unit_checks_read 는 그대로)
-- 채점(first_correct)은 앱 서버가 들머리 묶음으로 한다(DB 밖 자료). 데이터를 지우지 않는다(지금 0행).
BEGIN;

CREATE OR REPLACE FUNCTION public.play_record_unit_check(p_guardian uuid, p_child uuid, p_unit_id text, p_answers jsonb, p_first_correct integer)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  prior public.play_unit_checks%ROWTYPE;
  check_id uuid;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'Server writer required'; END IF;
  IF p_guardian IS NULL OR p_child IS NULL OR p_unit_id IS NULL OR p_unit_id !~ '^[a-zA-Z0-9:_-]{1,120}$'
     OR p_answers IS NULL OR jsonb_typeof(p_answers) <> 'array' OR jsonb_array_length(p_answers) <> 5
     OR p_first_correct IS NULL OR p_first_correct NOT BETWEEN 0 AND 5 THEN RAISE EXCEPTION 'Invalid unit check'; END IF;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(p_answers) a WHERE jsonb_typeof(a) <> 'object') THEN RAISE EXCEPTION 'Invalid answer shape'; END IF;
  -- 아이 행 잠금: 같은 아이의 동시 제출을 한 줄로 세운다.
  PERFORM 1 FROM public.kids_child_profiles WHERE id = p_child AND guardian_id = p_guardian FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Child ownership required'; END IF;
  -- 같은 응답의 재전송은 그대로 통과, 다른 응답은 거절(첫 응답은 바뀌지 않는다).
  SELECT * INTO prior FROM public.play_unit_checks WHERE child_id = p_child AND unit_id = p_unit_id;
  IF FOUND THEN
    IF prior.guardian_id <> p_guardian OR prior.answers <> p_answers OR prior.first_correct <> p_first_correct THEN RAISE EXCEPTION 'Immutable unit check conflict'; END IF;
    RETURN prior.id;
  END IF;
  INSERT INTO public.play_unit_checks(child_id, guardian_id, unit_id, answers, first_correct)
  VALUES (p_child, p_guardian, p_unit_id, p_answers, p_first_correct) RETURNING id INTO check_id;
  RETURN check_id;
END;
$function$;
REVOKE ALL ON FUNCTION public.play_record_unit_check(uuid, uuid, text, jsonb, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.play_record_unit_check(uuid, uuid, text, jsonb, integer) TO service_role;

-- 보호자 세션의 직접 쓰기를 막는다(읽기 정책 play_unit_checks_read 는 그대로).
DROP POLICY IF EXISTS play_unit_checks_create ON public.play_unit_checks;
REVOKE INSERT ON public.play_unit_checks FROM authenticated;

COMMIT;
