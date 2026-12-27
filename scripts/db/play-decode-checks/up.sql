-- scripts/db/play-decode-checks/up.sql
-- 10.4 「New words!」 낱말 읽기 확인 기록(29차 · 승인 대기 · 적용 전 SQL 전문·sha256 승인). 대상: 개발 DB jajenrevcbmrpaliomxv.
-- 앱(decode-check.ts)은 지금 결과를 기기(localStorage)에만 둔다. 이 SQL 은 같은 기록을 서버에 남길 자리다.
--   표 play_decode_checks — 확인 한 번이 한 행(아이 · 차례 attempt). 낱말 10 · 고른 자리 10 · 맞은 수 · 틀린 낱말 · 그때까지 마친 유닛 수.
--   통과(passed)는 서버가 계산한다: 낱말 10개이고 맞은 수 8 이상(앱 DECODE_PASS_MIN). 앱이 보낸 「통과」를 믿지 않는다.
--   보호자 「읽었어요」는 아이마다 한 번 · 그 확인의 낱말 중 1~5개(앱 GUARDIAN_READ_WORDS).
-- 쓰기는 서버 함수 셋으로만(service_role) — 보호자 세션은 결과만 읽고 정답표는 읽지 못한다.
-- 발급 함수의 words/choices 는 반드시 인증된 서버가 기존 기록을 확인하고 자체 생성한다. 클라이언트 값을 그대로 넘기지 않는다.
-- 되돌리기: down.sql (DROP FUNCTION ×3 · DROP TABLE ×2 = 쌓인 확인·발급 기록 삭제 — 따로 명시 승인).
BEGIN;

CREATE TABLE public.play_decode_checks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  child_id uuid NOT NULL,
  guardian_id uuid NOT NULL,
  attempt smallint NOT NULL CHECK (attempt BETWEEN 1 AND 100),
  check_day date NOT NULL,
  words jsonb NOT NULL CHECK (jsonb_typeof(words) = 'array' AND jsonb_array_length(words) = 10),
  answers jsonb NOT NULL CHECK (jsonb_typeof(answers) = 'array' AND jsonb_array_length(answers) = 10),
  correct smallint NOT NULL CHECK (correct BETWEEN 0 AND 10),
  passed boolean GENERATED ALWAYS AS (correct >= 8) STORED,
  wrong_words jsonb NOT NULL CHECK (jsonb_typeof(wrong_words) = 'array' AND jsonb_array_length(wrong_words) <= 10),
  units_done smallint NOT NULL CHECK (units_done BETWEEN 0 AND 1000),
  guardian_read_words jsonb CHECK (guardian_read_words IS NULL OR (jsonb_typeof(guardian_read_words) = 'array' AND jsonb_array_length(guardian_read_words) BETWEEN 1 AND 5)),
  guardian_read_at timestamptz,
  checked_at timestamptz NOT NULL DEFAULT now(),
  CHECK (jsonb_array_length(wrong_words) = 10 - correct),
  CHECK ((guardian_read_words IS NULL) = (guardian_read_at IS NULL)),
  UNIQUE (child_id, attempt),
  FOREIGN KEY (child_id, guardian_id) REFERENCES public.kids_child_profiles(id, guardian_id)
);
-- 보호자 「읽었어요」는 아이마다 한 행에만.
CREATE UNIQUE INDEX play_decode_checks_read_once ON public.play_decode_checks (child_id) WHERE guardian_read_at IS NOT NULL;
CREATE INDEX play_decode_checks_child_idx ON public.play_decode_checks (child_id, attempt DESC);
ALTER TABLE public.play_decode_checks ENABLE ROW LEVEL SECURITY;
CREATE POLICY play_decode_checks_read ON public.play_decode_checks FOR SELECT TO authenticated USING (guardian_id = (SELECT auth.uid()));
GRANT SELECT ON public.play_decode_checks TO authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.play_decode_checks FROM authenticated;
REVOKE ALL ON public.play_decode_checks FROM anon;

-- Trusted server issues each question set before collecting answers. Answer keys are never exposed to authenticated users.
CREATE TABLE public.play_decode_check_issues (
  child_id uuid NOT NULL,
  guardian_id uuid NOT NULL,
  attempt smallint NOT NULL CHECK (attempt BETWEEN 1 AND 100),
  words jsonb NOT NULL,
  choices jsonb NOT NULL,
  answer_key jsonb NOT NULL,
  PRIMARY KEY (child_id, attempt),
  FOREIGN KEY (child_id, guardian_id) REFERENCES public.kids_child_profiles(id, guardian_id)
);
ALTER TABLE public.play_decode_check_issues ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.play_decode_check_issues FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.play_decode_check_issues TO service_role;

CREATE FUNCTION public.play_decode_check_issue(p_guardian uuid, p_child uuid, p_attempt integer, p_words jsonb, p_choices jsonb)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE prior public.play_decode_check_issues%ROWTYPE;
  derived_key jsonb;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'Server issuer required'; END IF;
  IF p_guardian IS NULL OR p_child IS NULL OR p_attempt IS NULL OR p_attempt NOT BETWEEN 1 AND 100
    OR p_words IS NULL OR jsonb_typeof(p_words) <> 'array' OR jsonb_array_length(p_words) <> 10
    OR p_choices IS NULL OR jsonb_typeof(p_choices) <> 'array' OR jsonb_array_length(p_choices) <> 10 THEN RAISE EXCEPTION 'Invalid decode issue'; END IF;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(p_words) w WHERE jsonb_typeof(w) <> 'string' OR (w #>> '{}') !~ '^[a-z]{1,20}$')
    OR (SELECT count(DISTINCT w #>> '{}') FROM jsonb_array_elements(p_words) w) <> 10
    THEN RAISE EXCEPTION 'Invalid decode issue'; END IF;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(p_choices) q WHERE jsonb_typeof(q) <> 'array' OR jsonb_array_length(q) <> 3) THEN RAISE EXCEPTION 'Invalid decode choices'; END IF;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(p_choices) WITH ORDINALITY q(options, n) WHERE
      EXISTS (SELECT 1 FROM jsonb_array_elements(q.options) c WHERE jsonb_typeof(c) <> 'string' OR (c #>> '{}') !~ '^[a-z]{1,20}$')
      OR (SELECT count(DISTINCT c #>> '{}') FROM jsonb_array_elements(q.options) c) <> 3
      OR (SELECT count(*) FROM jsonb_array_elements(q.options) c WHERE c = p_words -> (q.n::integer - 1)) <> 1) THEN RAISE EXCEPTION 'Invalid decode choices'; END IF;
  SELECT jsonb_agg(to_jsonb(c.n - 1) ORDER BY q.n) INTO derived_key
    FROM jsonb_array_elements(p_choices) WITH ORDINALITY q(options,n)
    CROSS JOIN LATERAL jsonb_array_elements(q.options) WITH ORDINALITY c(value,n)
    WHERE c.value = p_words -> (q.n::integer - 1);
  PERFORM 1 FROM public.kids_child_profiles WHERE id = p_child AND guardian_id = p_guardian FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Child ownership required'; END IF;
  SELECT * INTO prior FROM public.play_decode_check_issues WHERE child_id=p_child AND attempt=p_attempt;
  IF FOUND THEN
    IF prior.guardian_id <> p_guardian OR prior.words <> p_words OR prior.choices <> p_choices OR prior.answer_key <> derived_key THEN RAISE EXCEPTION 'Immutable decode issue conflict'; END IF;
    RETURN;
  END IF;
  IF p_attempt <> (SELECT coalesce(max(attempt),0)+1 FROM public.play_decode_checks WHERE child_id=p_child) THEN RAISE EXCEPTION 'Decode issue attempt out of order'; END IF;
  INSERT INTO public.play_decode_check_issues(child_id,guardian_id,attempt,words,choices,answer_key) VALUES(p_child,p_guardian,p_attempt,p_words,p_choices,derived_key);
END;
$function$;
REVOKE ALL ON FUNCTION public.play_decode_check_issue(uuid, uuid, integer, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.play_decode_check_issue(uuid, uuid, integer, jsonb, jsonb) TO service_role;

-- 확인 한 번 쓰기. 차례는 앞 확인 바로 다음만(1, 2, 3 …). 같은 차례의 같은 내용 재전송은 그 행 id 를 돌려주고, 다른 내용은 거절한다.
CREATE OR REPLACE FUNCTION public.play_decode_check_write(p_guardian uuid, p_child uuid, p_attempt integer, p_day date, p_words jsonb, p_answers jsonb, p_correct integer, p_wrong jsonb, p_units_done integer)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  prior public.play_decode_checks%ROWTYPE;
  last_attempt integer;
  check_id uuid;
  issued public.play_decode_check_issues%ROWTYPE;
  computed_wrong jsonb;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'Server writer required'; END IF;
  IF p_guardian IS NULL OR p_child IS NULL OR p_attempt IS NULL OR p_attempt NOT BETWEEN 1 AND 100 OR p_day IS NULL
     OR p_words IS NULL OR jsonb_typeof(p_words) <> 'array' OR jsonb_array_length(p_words) <> 10
     OR p_answers IS NULL OR jsonb_typeof(p_answers) <> 'array' OR jsonb_array_length(p_answers) <> 10
     OR p_correct IS NULL OR p_correct NOT BETWEEN 0 AND 10
     OR p_wrong IS NULL OR jsonb_typeof(p_wrong) <> 'array' OR jsonb_array_length(p_wrong) <> 10 - p_correct
     OR p_units_done IS NULL OR p_units_done NOT BETWEEN 0 AND 1000 THEN RAISE EXCEPTION 'Invalid decode check'; END IF;
  -- 낱말: 소문자 영어 한 낱말 · 서로 다름. 고른 자리: 0..2 또는 null(안 고름). 틀린 낱말: 보인 낱말 안에서 서로 다름.
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(p_words) w WHERE jsonb_typeof(w) <> 'string' OR (w #>> '{}') !~ '^[a-z]{1,20}$')
     OR (SELECT count(DISTINCT w #>> '{}') FROM jsonb_array_elements(p_words) w) <> 10 THEN RAISE EXCEPTION 'Invalid decode words'; END IF;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(p_answers) a WHERE NOT (jsonb_typeof(a) = 'null' OR (jsonb_typeof(a) = 'number' AND (a #>> '{}') IN ('0', '1', '2')))) THEN RAISE EXCEPTION 'Invalid decode answers'; END IF;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(p_wrong) w WHERE jsonb_typeof(w) <> 'string' OR NOT (p_words @> jsonb_build_array(w)))
     OR (SELECT count(DISTINCT w #>> '{}') FROM jsonb_array_elements(p_wrong) w) <> jsonb_array_length(p_wrong) THEN RAISE EXCEPTION 'Invalid decode wrong words'; END IF;
  -- 아이 행 잠금: 같은 아이의 동시 제출을 한 줄로 세운다.
  PERFORM 1 FROM public.kids_child_profiles WHERE id = p_child AND guardian_id = p_guardian FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Child ownership required'; END IF;
  SELECT * INTO prior FROM public.play_decode_checks WHERE child_id = p_child AND attempt = p_attempt;
  IF FOUND THEN
    IF prior.guardian_id <> p_guardian OR prior.check_day <> p_day OR prior.words <> p_words OR prior.answers <> p_answers OR prior.correct <> p_correct
       OR prior.wrong_words <> p_wrong OR prior.units_done <> p_units_done THEN RAISE EXCEPTION 'Immutable decode check conflict'; END IF;
    RETURN prior.id;
  END IF;
  SELECT coalesce(max(attempt), 0) INTO last_attempt FROM public.play_decode_checks WHERE child_id = p_child;
  IF p_attempt <> last_attempt + 1 THEN RAISE EXCEPTION 'Decode check attempt out of order'; END IF;
  SELECT * INTO issued FROM public.play_decode_check_issues WHERE child_id=p_child AND guardian_id=p_guardian AND attempt=p_attempt;
  IF NOT FOUND OR issued.words <> p_words THEN RAISE EXCEPTION 'Trusted decode issue required'; END IF;
  SELECT coalesce(jsonb_agg(w.value ORDER BY w.ordinality), '[]'::jsonb) INTO computed_wrong
  FROM jsonb_array_elements(p_words) WITH ORDINALITY w(value, ordinality)
  JOIN jsonb_array_elements(p_answers) WITH ORDINALITY a(value, ordinality) USING (ordinality)
  JOIN jsonb_array_elements(issued.answer_key) WITH ORDINALITY k(value, ordinality) USING (ordinality)
  WHERE a.value IS DISTINCT FROM k.value;
  IF p_wrong <> computed_wrong OR p_correct <> 10 - jsonb_array_length(computed_wrong) THEN RAISE EXCEPTION 'Decode score mismatch'; END IF;
  INSERT INTO public.play_decode_checks(child_id, guardian_id, attempt, check_day, words, answers, correct, wrong_words, units_done)
  VALUES (p_child, p_guardian, p_attempt, p_day, p_words, p_answers, p_correct, p_wrong, p_units_done) RETURNING id INTO check_id;
  RETURN check_id;
END;
$function$;
REVOKE ALL ON FUNCTION public.play_decode_check_write(uuid, uuid, integer, date, jsonb, jsonb, integer, jsonb, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.play_decode_check_write(uuid, uuid, integer, date, jsonb, jsonb, integer, jsonb, integer) TO service_role;

-- 보호자 「읽었어요」: 아이마다 한 번 · 그 확인의 낱말 중 1~5개. 같은 내용 재전송은 통과, 다른 내용은 거절.
CREATE OR REPLACE FUNCTION public.play_decode_check_mark_read(p_guardian uuid, p_child uuid, p_attempt integer, p_words jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  target public.play_decode_checks%ROWTYPE;
  already public.play_decode_checks%ROWTYPE;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'Server writer required'; END IF;
  IF p_guardian IS NULL OR p_child IS NULL OR p_attempt IS NULL OR p_words IS NULL OR jsonb_typeof(p_words) <> 'array'
     OR jsonb_array_length(p_words) NOT BETWEEN 1 AND 5 THEN RAISE EXCEPTION 'Invalid guardian read'; END IF;
  PERFORM 1 FROM public.kids_child_profiles WHERE id = p_child AND guardian_id = p_guardian FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Child ownership required'; END IF;
  SELECT * INTO target FROM public.play_decode_checks WHERE child_id = p_child AND attempt = p_attempt AND guardian_id = p_guardian;
  IF NOT FOUND THEN RAISE EXCEPTION 'Decode check not found'; END IF;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(p_words) w WHERE jsonb_typeof(w) <> 'string' OR NOT (target.words @> jsonb_build_array(w)))
     OR (SELECT count(DISTINCT w #>> '{}') FROM jsonb_array_elements(p_words) w) <> jsonb_array_length(p_words) THEN RAISE EXCEPTION 'Invalid guardian read words'; END IF;
  SELECT * INTO already FROM public.play_decode_checks WHERE child_id = p_child AND guardian_read_at IS NOT NULL;
  IF FOUND THEN
    IF already.id <> target.id OR already.guardian_read_words <> p_words THEN RAISE EXCEPTION 'Guardian read already recorded'; END IF;
    RETURN already.id;
  END IF;
  UPDATE public.play_decode_checks SET guardian_read_words = p_words, guardian_read_at = now() WHERE id = target.id;
  RETURN target.id;
END;
$function$;
REVOKE ALL ON FUNCTION public.play_decode_check_mark_read(uuid, uuid, integer, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.play_decode_check_mark_read(uuid, uuid, integer, jsonb) TO service_role;

COMMIT;
