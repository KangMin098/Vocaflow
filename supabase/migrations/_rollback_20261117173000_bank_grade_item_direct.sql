-- 되돌리기: 20261117173000_bank_grade_item_direct.sql — 바꾸기 전 본문 그대로(2026-11-17 적용 직전 pg_get_functiondef · md5 7a2d8ddb4b9c4d5b4b904495afa4581b).
-- ⚠️ 되돌리면 대기 글에서 나온 은행 문항(원장 길)은 다시 채점에서 막힌다 — 그런 문항이 든 품목은 먼저 닫는다.
CREATE OR REPLACE FUNCTION public.bank_grade_item(p_lesson_id uuid, p_item_id uuid, p_answer jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_uid uuid := auth.uid(); g jsonb;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Forbidden'; END IF;
  IF NOT public.bank_lesson_open(p_lesson_id) THEN RAISE EXCEPTION 'Lesson not available'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.bank_lesson_item WHERE lesson_id = p_lesson_id AND item_id = p_item_id) THEN
    RAISE EXCEPTION 'Item not in lesson';
  END IF;
  IF NOT public.bank_item_is_current(p_item_id) THEN RAISE EXCEPTION 'Item not in bank'; END IF;
  g := public.grade_dcp_item(p_item_id, p_answer);
  INSERT INTO public.bank_attempt (user_id, lesson_id, item_id, csat_attempt_id, is_correct)
  VALUES (v_uid, p_lesson_id, p_item_id, (g->>'attempt_id')::uuid, (g->>'correct')::boolean);
  RETURN g;
END $function$
;
