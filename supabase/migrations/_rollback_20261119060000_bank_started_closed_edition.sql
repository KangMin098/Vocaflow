-- supabase/migrations/_rollback_20261119060000_bank_started_closed_edition.sql
--
-- 되돌리기: 세 함수를 20261119060000 앞의 본문(적용 전 개발 DB 의 pg_get_functiondef 그대로)으로.
--   bank_lesson_open · bank_product_outline → open 만 · bank_grade_item → vocab_choice 분기 없음(Unknown type).
-- 표 · 행은 건드리지 않는다(이 마이그레이션이 만든 행이 없다).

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
    where l.id = p_lesson_id and p.state = 'open'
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
  where p.id = p_product_id and p.state = 'open'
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
