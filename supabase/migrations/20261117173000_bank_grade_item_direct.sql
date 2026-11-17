-- supabase/migrations/20261117173000_bank_grade_item_direct.sql
--
-- 교재 은행 — 은행 문항은 bank_grade_item 이 **직접** 채점한다(S32 · 사용자 승인 「(나)」).
--
-- 왜: 지금까지 bank_grade_item 은 grade_dcp_item 을 감싸 썼고, 그 함수는 csat_source_is_gradeable(글 상태 준비/발행 +
--     적격 판정 행)을 묻는다. 원장 길(S31)로 은행에 든 문항은 대기 글에서도 나오므로 거기서 막혔다(자리 「가」 16문항 중 0).
--     은행 문항의 원천은 은행 관문 K1 이 이미 본다(bank_item.state = admitted · 들인 판 = 지금 판). 그래서 은행 문항은 은행 함수가 채점한다.
-- 바꾸지 않는 것: grade_dcp_item · csat_source_is_gradeable(다른 길이 함께 쓰는 관문 — 바꾸면 은행 밖까지 열린다).
-- 이 길이 열리는 조건(전과 같다 · 넷 모두): 로그인 · 꼭지가 열린 품목의 것 · 문항이 그 꼭지의 차례에 있음 · bank_item_is_current(문항).
--     은행에 없는 문항 id · 판이 바뀐 문항 · 그 꼭지에 없는 문항은 전처럼 예외로 막힌다.
-- 채점 규칙 · 돌려주는 꼴 · 시도 기록(csat_item_attempts → bank_attempt)은 grade_dcp_item 과 같다 — 정답 · 해설은 답을 낸 뒤의 응답에만.
-- 권한: 그대로(authenticated · service_role 실행) — create or replace 는 권한을 바꾸지 않는다.
-- 되돌리기: _rollback_20261117173000_bank_grade_item_direct.sql (바꾸기 전 본문 그대로)

create or replace function public.bank_grade_item(p_lesson_id uuid, p_item_id uuid, p_answer jsonb)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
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
                             'long_title','long_vocab']) THEN
    IF (p_answer->>'choice') !~ '^[1-5]$' THEN RAISE EXCEPTION 'Bad choice'; END IF;
    v_choice := (p_answer->>'choice')::int;
    v_correct := v_choice = (it.answer_key->>'answer')::int;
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
END $$;
