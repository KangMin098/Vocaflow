-- scripts/db/play-method-round2/a-unit-skip.down.sql
-- a-unit-skip.up.sql 되돌리기(승인 대기 · 적용하지 않음). 데이터를 지우지 않는다:
-- 건너뛰기 기록이 한 건이라도 있으면 멈춘다(그 아이의 진도가 건너뛴 유닛 자리에서 끊기기 때문 — 별도 결정 필요).
-- play_unit_checks 행은 그대로 둔다. 1차 되돌리기(scripts/db/play-method/rollback.sql)보다 먼저 돌린다(FK).
BEGIN;

DO $guard$
BEGIN
  IF EXISTS (SELECT 1 FROM public.play_unit_skips) THEN
    RAISE EXCEPTION 'play_unit_skips has rows — rollback would break curriculum continuity; decide separately';
  END IF;
END
$guard$;

-- play_curriculum_write: 2026-12-21 pg_get_functiondef 원문으로 되돌린다.
CREATE OR REPLACE FUNCTION public.play_curriculum_write(p_guardian uuid, p_child uuid, p_operation text, p_ordinal integer, p_revision text, p_activity_index integer DEFAULT NULL::integer, p_attempt_no integer DEFAULT NULL::integer, p_answers jsonb DEFAULT NULL::jsonb, p_score integer DEFAULT NULL::integer)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  course_ids text[];
  unit_ids text[];
  manifest jsonb;
  authored jsonb;
  activity_total integer;
  authored_quiz jsonb;
  question jsonb;
  actual_score integer;
  base_ordinal integer;
  current_progress public.kids_curriculum_progress%ROWTYPE;
  prior_quiz public.kids_curriculum_quiz_receipts%ROWTYPE;
  replay public.kids_curriculum_quiz_receipts%ROWTYPE;
  completed_count integer;
  unit_index integer;
  stamp timestamptz := clock_timestamp();
  receipt_id uuid;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'Server writer required'; END IF;
  IF p_guardian IS NULL OR p_child IS NULL OR p_ordinal IS NULL OR p_ordinal < 0 OR p_revision IS NULL OR char_length(p_revision) NOT BETWEEN 1 AND 100 OR p_operation IS NULL OR p_operation NOT IN ('course','quiz','support') THEN RAISE EXCEPTION 'Invalid curriculum operation'; END IF;
  -- One child row lock serializes all completion/quiz/support operations, including retries.
  PERFORM 1 FROM public.kids_child_profiles WHERE id = p_child AND guardian_id = p_guardian FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Child ownership required'; END IF;
  SELECT b.manifest INTO manifest FROM public.play_bundle_releases r JOIN public.play_content_bundles b ON b.id=r.bundle_id AND b.revision=r.bundle_revision WHERE r.channel='default';
  IF manifest IS NULL THEN RAISE EXCEPTION 'Published bundle required'; END IF;
  SELECT array_agg(c->>'id' ORDER BY n) INTO course_ids FROM jsonb_array_elements(manifest->'courses') WITH ORDINALITY x(c,n);
  SELECT array_agg(u->>'id' ORDER BY n) INTO unit_ids FROM jsonb_array_elements(manifest->'units') WITH ORDINALITY x(u,n);
  IF p_ordinal>=array_length(course_ids,1) THEN RAISE EXCEPTION 'Published course required'; END IF;
  IF p_operation='course' THEN
    authored:=public.play_resolve_course(p_child,course_ids[p_ordinal+1],p_revision);
    activity_total:=jsonb_array_length(authored->'activities');
  END IF;
  SELECT coalesce((SELECT start_ordinal FROM public.play_level_assignments WHERE child_id=p_child ORDER BY created_at DESC,id DESC LIMIT 1),0) INTO base_ordinal;
  completed_count:=base_ordinal;
  WHILE EXISTS(SELECT 1 FROM public.kids_curriculum_progress WHERE child_id=p_child AND ordinal=completed_count AND completed_at IS NOT NULL) LOOP completed_count:=completed_count+1; END LOOP;
  unit_index := p_ordinal / 5 + 1;
  IF p_operation = 'course' THEN
    IF p_activity_index IS NULL OR p_activity_index NOT BETWEEN 1 AND activity_total THEN RAISE EXCEPTION 'Invalid activity cursor'; END IF;
    SELECT * INTO current_progress FROM public.kids_curriculum_progress WHERE child_id = p_child AND ordinal = p_ordinal;
    IF FOUND THEN
      IF current_progress.revision <> p_revision THEN RAISE EXCEPTION 'Course revision changed'; END IF;
      IF p_activity_index <= current_progress.activity_index THEN RETURN NULL; END IF;
    END IF;
    IF p_ordinal <> completed_count OR p_activity_index <> coalesce(current_progress.activity_index,0) + 1 THEN RAISE EXCEPTION 'Course sequence required'; END IF;
    PERFORM public.play_require_level_boundary(p_child,manifest,p_ordinal,base_ordinal);
    IF p_answers IS NULL OR jsonb_typeof(p_answers)<>'object' OR p_answers->>'activityId' IS DISTINCT FROM authored->'activities'->(p_activity_index-1)->>'id' OR p_answers->>'kind' IS DISTINCT FROM authored->'activities'->(p_activity_index-1)->>'kind' OR jsonb_typeof(p_answers->'assisted') IS DISTINCT FROM 'boolean' THEN RAISE EXCEPTION 'Canonical activity receipt required'; END IF;
    IF EXISTS (SELECT 1 FROM public.kids_curriculum_progress WHERE child_id=p_child AND completed_at IS NOT NULL AND (completed_at AT TIME ZONE 'Asia/Seoul')::date >= (stamp AT TIME ZONE 'Asia/Seoul')::date) THEN RAISE EXCEPTION 'One course per KST day'; END IF;
    IF unit_index > base_ordinal/5+1 AND NOT EXISTS (SELECT 1 FROM public.kids_curriculum_quiz_receipts WHERE child_id=p_child AND unit_id=unit_ids[unit_index-1] AND score>=4) THEN RAISE EXCEPTION 'Unit quiz pass required'; END IF;
    INSERT INTO public.kids_curriculum_progress(child_id,guardian_id,ordinal,course_id,revision,activity_index,completed_at,activity_count)
    VALUES(p_child,p_guardian,p_ordinal,course_ids[p_ordinal+1],p_revision,p_activity_index,CASE WHEN p_activity_index=activity_total THEN stamp ELSE NULL END,activity_total)
    ON CONFLICT(child_id,ordinal) DO UPDATE SET activity_index=EXCLUDED.activity_index, completed_at=EXCLUDED.completed_at;
    INSERT INTO public.play_activity_receipts(child_id,guardian_id,course_id,revision,activity_id,activity_index,response) VALUES(p_child,p_guardian,course_ids[p_ordinal+1],p_revision,p_answers->>'activityId',p_activity_index,p_answers);
    RETURN NULL;
  END IF;
  IF p_ordinal % 5 <> 4 OR completed_count < unit_index * 5 THEN RAISE EXCEPTION 'Five courses required'; END IF;
  SELECT * INTO prior_quiz FROM public.kids_curriculum_quiz_receipts WHERE child_id=p_child AND unit_id=unit_ids[unit_index] ORDER BY attempt_no DESC LIMIT 1;
  IF prior_quiz.id IS NOT NULL AND prior_quiz.revision IS DISTINCT FROM p_revision THEN RAISE EXCEPTION 'Started quiz revision is immutable'; END IF;
  SELECT q INTO authored_quiz FROM public.play_content_bundles b CROSS JOIN LATERAL jsonb_array_elements(b.manifest->'quizzes') q WHERE q->>'unitId'=unit_ids[unit_index] AND q->>'revision'=p_revision LIMIT 1;
  IF authored_quiz IS NULL OR (prior_quiz.id IS NULL AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(manifest->'quizzes') q WHERE q->>'unitId'=unit_ids[unit_index] AND q->>'revision'=p_revision)) THEN RAISE EXCEPTION 'Published quiz required'; END IF;
  IF p_operation = 'support' THEN
    IF prior_quiz.id IS NULL OR prior_quiz.attempt_no IS DISTINCT FROM p_attempt_no OR prior_quiz.revision <> p_revision OR prior_quiz.score>=4 THEN RAISE EXCEPTION 'Failed receipt required'; END IF;
    IF p_activity_index IS NULL OR p_activity_index NOT BETWEEN 1 AND 5 OR p_answers IS NULL OR jsonb_typeof(p_answers)<>'object' OR jsonb_typeof(p_answers->'questionId') IS DISTINCT FROM 'string' OR jsonb_typeof(p_answers->'choiceWord') IS DISTINCT FROM 'string' THEN RAISE EXCEPTION 'Support response required'; END IF;
    question:=authored_quiz->'questions'->(p_activity_index-1);
    IF p_answers->>'questionId' IS DISTINCT FROM question->>'id' OR p_answers->>'choiceWord' IS DISTINCT FROM question->>'answer' THEN RAISE EXCEPTION 'Authored support response required'; END IF;
    IF p_activity_index <= jsonb_array_length(prior_quiz.support_answers) THEN
      IF prior_quiz.support_answers->(p_activity_index-1) <> p_answers THEN RAISE EXCEPTION 'Support response conflict'; END IF;
      RETURN prior_quiz.id;
    END IF;
    IF p_activity_index <> jsonb_array_length(prior_quiz.support_answers)+1 THEN RAISE EXCEPTION 'Support sequence required'; END IF;
    UPDATE public.kids_curriculum_quiz_receipts SET support_answers=support_answers || jsonb_build_array(p_answers), support_completed_at=CASE WHEN p_activity_index=5 THEN stamp ELSE NULL END WHERE id=prior_quiz.id;
    RETURN prior_quiz.id;
  END IF;
  IF p_attempt_no IS NULL OR p_attempt_no < 1 OR p_answers IS NULL OR jsonb_typeof(p_answers) <> 'array' OR jsonb_array_length(p_answers) <> 5 OR p_score IS NULL OR p_score NOT BETWEEN 0 AND 5 THEN RAISE EXCEPTION 'Invalid quiz answers'; END IF;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(p_answers) a WHERE jsonb_typeof(a) <> 'object' OR jsonb_typeof(a->'questionId') IS DISTINCT FROM 'string' OR jsonb_typeof(a->'choiceWord') IS DISTINCT FROM 'string') THEN RAISE EXCEPTION 'Invalid answer shape'; END IF;
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_answers) WITH ORDINALITY x(a,n) WHERE a->>'questionId' IS DISTINCT FROM authored_quiz->'questions'->(n::integer-1)->>'id' OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(authored_quiz->'questions'->(n::integer-1)->'choices') c WHERE c->>'word'=a->>'choiceWord')) THEN RAISE EXCEPTION 'Authored quiz response required'; END IF;
  SELECT count(*) INTO actual_score FROM jsonb_array_elements(p_answers) WITH ORDINALITY x(a,n) WHERE a->>'choiceWord'=authored_quiz->'questions'->(n::integer-1)->>'answer';
  IF actual_score<>p_score THEN RAISE EXCEPTION 'Server grade mismatch'; END IF;
  SELECT * INTO replay FROM public.kids_curriculum_quiz_receipts WHERE child_id=p_child AND unit_id=unit_ids[unit_index] AND attempt_no=p_attempt_no;
  IF FOUND THEN
    IF replay.revision <> p_revision OR replay.answers <> p_answers OR replay.score <> p_score THEN RAISE EXCEPTION 'Immutable quiz response conflict'; END IF;
    RETURN replay.id;
  END IF;
  IF p_attempt_no <> coalesce(prior_quiz.attempt_no,0)+1 OR (prior_quiz.id IS NOT NULL AND (prior_quiz.score>=4 OR prior_quiz.support_completed_at IS NULL OR prior_quiz.revision<>p_revision)) THEN RAISE EXCEPTION 'Support before retry required'; END IF;
  INSERT INTO public.kids_curriculum_quiz_receipts(child_id,guardian_id,unit_id,revision,attempt_no,answers,score,assisted,submitted_at)
  VALUES(p_child,p_guardian,unit_ids[unit_index],p_revision,p_attempt_no,p_answers,p_score,p_attempt_no>1,stamp) RETURNING id INTO receipt_id;
  RETURN receipt_id;
END;
$function$;

DROP FUNCTION IF EXISTS public.play_unit_skip(uuid, uuid, text, jsonb, integer);
DROP TABLE IF EXISTS public.play_unit_skips;

-- 보호자 직접 INSERT 를 1차(20261221100000) 상태로 되돌린다.
GRANT INSERT ON public.play_unit_checks TO authenticated;
DROP POLICY IF EXISTS play_unit_checks_create ON public.play_unit_checks;
CREATE POLICY play_unit_checks_create ON public.play_unit_checks FOR INSERT TO authenticated
  WITH CHECK (guardian_id = (SELECT auth.uid()));

COMMIT;
