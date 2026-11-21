-- supabase/migrations/20261121210000_bank_grade_item_grammar_choice.sql
-- 교재 어법 5밑줄(grammar_choice · 수능 29번 꼴)을 은행 채점에 받는다 — vocab_choice · irrelevant 와 같은 분기(answer_key.position).
-- 바뀐 것: ELSIF it.type IN ('vocab_choice', 'irrelevant') → ('vocab_choice', 'grammar_choice', 'irrelevant') 한 줄. 나머지 본문은 2026-11-21 개발 DB 의 pg_get_functiondef 그대로.
-- 되돌리기: 같은 본문에서 'grammar_choice' 를 뺀 CREATE OR REPLACE.
CREATE OR REPLACE FUNCTION public.bank_grade_item(p_lesson_id uuid, p_item_id uuid, p_answer jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_uid uuid := auth.uid(); it record; v_correct boolean; v_attempt_id uuid; v_choice int;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Forbidden'; END IF;
  IF NOT public.bank_lesson_open(p_lesson_id) THEN RAISE EXCEPTION 'Lesson not available'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.bank_lesson_item WHERE lesson_id = p_lesson_id AND item_id = p_item_id) THEN
    RAISE EXCEPTION 'Item not in lesson';
  END IF;
  IF NOT public.bank_item_is_current(p_item_id) THEN RAISE EXCEPTION 'Item not in bank'; END IF;

  SELECT type, answer_key, ref_id INTO it FROM public.csat_dcp_items WHERE id = p_item_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Item not found'; END IF;

  -- 채점 규칙은 grade_dcp_item 과 같다(원천 관문만 뺐다 — 은행 관문이 대신한다).
  IF it.type = 'insert' THEN
    v_correct := (p_answer->>'position')::int = (it.answer_key->>'position')::int;
  ELSIF it.type = 'order' THEN
    WITH la AS (SELECT (value)::int AS pidx, (ordinality-1) AS pos FROM jsonb_array_elements_text(p_answer->'order') WITH ORDINALITY),
         so AS (SELECT (value)::int AS orig, (ordinality-1) AS j    FROM jsonb_array_elements_text(it.answer_key->'source_order') WITH ORDINALITY)
    SELECT bool_and(so.orig = la.pos) INTO v_correct FROM la JOIN so ON so.j = la.pidx;
    v_correct := coalesce(v_correct, false);
  ELSIF it.type = ANY (ARRAY['topic','blank','main_point','title','summary',
                             'purpose','implication','content_match','claim','mood',
                             'long_order','long_reference','long_match',
                             'long_title','long_vocab',
                             'order_choice']) THEN
    IF coalesce(p_answer->>'choice', '') !~ '^[1-5]$' THEN RAISE EXCEPTION 'Bad choice'; END IF;
    v_choice := (p_answer->>'choice')::int;
    v_correct := v_choice = (it.answer_key->>'answer')::int;
  ELSIF it.type IN ('vocab_choice', 'grammar_choice', 'irrelevant') THEN
    -- vocab_choice: 밑줄 다섯 중 어색하게 바꾼 자리 · grammar_choice(수능 29번): 밑줄 다섯 중 어법상 틀린 자리 · irrelevant(S65 · 수능 35번): ①~⑤ 가운데 끼운 문장 자리 — 모두 answer_key.position(1부터)
    IF coalesce(p_answer->>'choice', '') !~ '^[1-5]$' THEN RAISE EXCEPTION 'Bad choice'; END IF;
    IF coalesce(it.answer_key->>'position', '') !~ '^[1-5]$' THEN RAISE EXCEPTION 'Item has no position'; END IF;
    v_choice := (p_answer->>'choice')::int;
    v_correct := v_choice = (it.answer_key->>'position')::int;
  ELSE RAISE EXCEPTION 'Unknown type'; END IF;

  INSERT INTO public.csat_item_attempts (user_id, dcp_item_id, text_id, is_correct, item_role)
  VALUES (v_uid, p_item_id, it.ref_id, v_correct, 'practice')
  RETURNING id INTO v_attempt_id;

  INSERT INTO public.bank_attempt (user_id, lesson_id, item_id, csat_attempt_id, is_correct)
  VALUES (v_uid, p_lesson_id, p_item_id, v_attempt_id, v_correct);

  RETURN jsonb_build_object('correct', v_correct, 'attempt_id', v_attempt_id,
    'answer_key', CASE WHEN v_correct
      THEN jsonb_strip_nulls(jsonb_build_object(
             'explanation_ko',     it.answer_key->>'explanation_ko',
             'explanation_writer', it.answer_key->>'explanation_writer',
             'rationale_ko',       it.answer_key->>'rationale_ko'))
      ELSE it.answer_key END);
END $function$;
