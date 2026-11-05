-- supabase/migrations/20261027090000_chapter_quiz_submit_grade.sql
-- T-0195 1단계(추가만) — 챕터 퀴즈: 정답 없는 조회 + **선택을 받아 그 답을 채점하는** 제출 함수.
--
-- 왜: select_book_chapter_quiz(uuid,int) 는 authenticated 에 EXECUTE 로 열려 correct_index · source_snippet 을
--     챕터 전체로 돌려준다 — 로그인 사용자가 PostgREST rpc 를 직접 부르면 정답표를 받는다(앱의 「채점 뒤 1문항」 우회).
-- 계약(T0195_MINIMUM_SECURITY_PLAN.md §2):
--   · 조회에는 정답·근거가 없다. 발행·권리·published_at 게이트.
--   · 제출은 (도서, 챕터, 문항, 선택) 4개가 다 있어야 하고 서버가 비교한다. 문항 id 만으로 정답을 주는 함수는 없다.
--   · POST(실제 제출)만, 로그인 + 정지·해지 아님, 선택은 그 문항 실제 선지 범위(또는 명시 미응답 -1).
--   · 쓰기 0 — 시도·점수·FSRS 기록을 만들지 않는다.
-- ⚠️ 보장 한계: 유효한 선택을 자동으로 반복 제출하면 연습 피드백은 받는다(공개 연습). 미노출 평가 보안·스크래핑 완전 방지가 아니다.
-- 기존 함수의 authenticated 회수는 앱 전환이 서빙된 뒤 2단계(scripts/db/t0195/phase2-revoke.sql).

BEGIN;

-- 학습자용 문항 조회 — 정답·근거 열이 **없다**.
CREATE OR REPLACE FUNCTION public.select_book_chapter_quiz_public(
  p_book_id uuid,
  p_chapter_idx int
)
RETURNS TABLE(
  id uuid,
  q_order int,
  type text,
  question text,
  question_ko text,
  options jsonb
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT q.id, q.q_order, q.type, q.question, q.question_ko, q.options
    FROM public.library_chapter_quiz q
    JOIN public.library_books b ON b.id = q.library_book_id
   WHERE q.library_book_id = p_book_id
     AND q.chapter_idx = p_chapter_idx
     AND b.status = 'published'
     AND b.copyright_safe_in_kr
     AND b.published_at IS NOT NULL
   ORDER BY q.q_order
$$;

REVOKE ALL ON FUNCTION public.select_book_chapter_quiz_public(uuid, int) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.select_book_chapter_quiz_public(uuid, int) FROM anon;
GRANT EXECUTE ON FUNCTION public.select_book_chapter_quiz_public(uuid, int) TO authenticated;

-- 제출 채점 — 선택이 필수다. 검사 순서: POST → 인증·계정 → 문항·범위·발행 → 선지·정답키 적합 → 선택 범위 → 비교.
-- 어느 검사든 실패하면 0행(정답·근거 없음). 0행은 「채점 불가」이지 오답이 아니다.
CREATE OR REPLACE FUNCTION public.submit_book_chapter_quiz_answer(
  p_book_id uuid,
  p_chapter_idx int,
  p_question_id uuid,
  p_selected_index int
)
RETURNS TABLE(
  id uuid,
  correct boolean,
  correct_index int,
  source_snippet text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_method text := current_setting('request.method', true);
  v_status text;
  v_options jsonb;
  v_correct int;
  v_snippet text;
  v_n int;
BEGIN
  -- 제출은 POST 만 — GET/HEAD·프리페치·설정 없는 호출(직접 SQL 등)은 피드백을 열지 않는다.
  IF v_method IS DISTINCT FROM 'POST' THEN RETURN; END IF;
  IF v_uid IS NULL THEN RETURN; END IF;
  SELECT up.status INTO v_status FROM public.user_profiles up WHERE up.user_id = v_uid;
  -- 프로필이 아직 없으면 막지 않는다(lib/auth/account.ts isUsableAccount 와 같은 의미)
  IF v_status IN ('suspended', 'deleted') THEN RETURN; END IF;
  IF p_book_id IS NULL OR p_chapter_idx IS NULL OR p_question_id IS NULL OR p_selected_index IS NULL THEN RETURN; END IF;

  SELECT q.options, q.correct_index, q.source_snippet
    INTO v_options, v_correct, v_snippet
    FROM public.library_chapter_quiz q
    JOIN public.library_books b ON b.id = q.library_book_id
   WHERE q.id = p_question_id
     AND q.library_book_id = p_book_id
     AND q.chapter_idx = p_chapter_idx
     AND b.status = 'published'
     AND b.copyright_safe_in_kr
     AND b.published_at IS NOT NULL;
  IF NOT FOUND THEN RETURN; END IF;

  -- 선지·등록 정답키가 부적격이면 채점 불가(오답 아님)
  IF v_options IS NULL OR jsonb_typeof(v_options) <> 'array' THEN RETURN; END IF;
  v_n := jsonb_array_length(v_options);
  IF v_n < 2 OR v_correct IS NULL OR v_correct < 0 OR v_correct >= v_n THEN RETURN; END IF;
  -- QuizOption is an object with nonempty text, matching the existing renderer and generator.
  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(v_options) AS option_value(value)
     WHERE jsonb_typeof(option_value.value) IS DISTINCT FROM 'object'
        OR jsonb_typeof(option_value.value -> 'text') IS DISTINCT FROM 'string'
        OR btrim(option_value.value ->> 'text', U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF') = ''
  ) THEN RETURN; END IF;

  -- 선택: 실제 선지 범위, 또는 명시 미응답 -1(시간 초과 — 연습 계약, 서버가 경과를 확인한 것은 아니다)
  IF NOT (p_selected_index = -1 OR (p_selected_index >= 0 AND p_selected_index < v_n)) THEN RETURN; END IF;

  RETURN QUERY SELECT p_question_id, (p_selected_index = v_correct), v_correct, COALESCE(v_snippet, '');
END;
$$;

REVOKE ALL ON FUNCTION public.submit_book_chapter_quiz_answer(uuid, int, uuid, int) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.submit_book_chapter_quiz_answer(uuid, int, uuid, int) FROM anon;
GRANT EXECUTE ON FUNCTION public.submit_book_chapter_quiz_answer(uuid, int, uuid, int) TO authenticated;

COMMIT;
