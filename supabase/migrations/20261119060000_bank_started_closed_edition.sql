-- supabase/migrations/20261119060000_bank_started_closed_edition.sql
--
-- 교재 은행 — 「하던 판을 끝까지」(S49 작업 B 규칙 · LONG_A 1단계) + 어휘 vocab_choice 채점.
--   ① bank_lesson_open · bank_product_outline: 열린(open) 판, **또는** 닫힌(closed) 판이고 부른 학습자(auth.uid())가
--      그 판의 어느 꼭지든 시작한 기록(bank_lesson_progress)이 있을 때만. 시작하지 않은 학습자 · 서비스 키(uid 없음)에게는
--      닫힌 판이 그대로 닫혀 있다. 고르기(bank_products_for)는 그대로 open 만 — 닫힌 판을 새로 고를 수는 없다.
--      bank_lesson_items · bank_lesson_start · bank_grade_item 은 bank_lesson_open 을 따르므로 함께 풀린다.
--   ② bank_grade_item: vocab_choice(밑줄 다섯 중 문맥에 어색한 것) — 고른 번호 {choice:1..5} = answer_key.position
--      (화면 dcp-underline.gradeUnderlineChoice 와 같은 규칙). 나머지 분기는 20261117173000 그대로.
--      함께 고침: choice 가 없는 제출이 NULL 로 검사를 지나 is_correct NOT NULL 에서 터지던 것 → 'Bad choice' 로 거절(coalesce).
-- 구조(표 · 열 · 권한)는 바꾸지 않는다 — 함수 본문만. 되돌리기: _rollback_20261119060000_bank_started_closed_edition.sql

create or replace function public.bank_lesson_open(p_lesson_id uuid)
returns boolean
language sql
stable
security definer
set search_path to 'public'
as $$
  select exists (
    select 1 from public.bank_lesson l
    join public.bank_unit u on u.id = l.unit_id
    join public.bank_product p on p.id = u.product_id
    where l.id = p_lesson_id
      and (p.state = 'open'
           or (p.state = 'closed' and exists (
                 select 1 from public.bank_lesson_progress pr
                 join public.bank_lesson l2 on l2.id = pr.lesson_id
                 join public.bank_unit u2 on u2.id = l2.unit_id
                 where u2.product_id = p.id and pr.user_id = auth.uid())))
  )
$$;

create or replace function public.bank_product_outline(p_product_id uuid)
returns table (unit_id uuid, unit_no smallint, item_type text, lesson_id uuid, lesson_no smallint,
               est_minutes smallint, item_count integer)
language sql
stable
security definer
set search_path to 'public'
as $$
  select u.id, u.no, u.item_type, l.id, l.no, l.est_minutes,
         (select count(*)::int from public.bank_lesson_item li where li.lesson_id = l.id)
  from public.bank_product p
  join public.bank_unit u on u.product_id = p.id
  join public.bank_lesson l on l.unit_id = u.id
  where p.id = p_product_id
    and (p.state = 'open'
         or (p.state = 'closed' and exists (
               select 1 from public.bank_lesson_progress pr
               join public.bank_lesson l2 on l2.id = pr.lesson_id
               join public.bank_unit u2 on u2.id = l2.unit_id
               where u2.product_id = p.id and pr.user_id = auth.uid())))
  order by u.no, l.no
$$;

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
    IF coalesce(p_answer->>'choice', '') !~ '^[1-5]$' THEN RAISE EXCEPTION 'Bad choice'; END IF;
    v_choice := (p_answer->>'choice')::int;
    v_correct := v_choice = (it.answer_key->>'answer')::int;
  ELSIF it.type = 'vocab_choice' THEN
    -- 밑줄 다섯 중 하나 — 고른 번호 = 어색하게 바꾼 자리(answer_key.position · 1부터)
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
END $$;
