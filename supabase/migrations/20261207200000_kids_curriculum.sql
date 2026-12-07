-- supabase/migrations/20261207200000_kids_curriculum.sql
-- DRAFT: apply only after explicit approval of this exact SQL/SHA.
-- Additive 20-course exposure and assessment receipts. No mastery/FSRS writes.
-- Recovery: disable the curriculum feature/use prior application revision; preserve these
-- tables and legacy kids_course_progress. No DROP, DELETE, or destructive rollback.
-- Reviewed basic meanings only. Preserve every existing true/false decision.
UPDATE public.shared_dictionary d SET kid_safe = true
WHERE d.kid_safe IS NULL
AND d.word IN ('red','blue','yellow','green','orange','pink','brown','black','white',
  'one','two','three','four','five','six','seven','eight','nine','ten',
  'star','rain','book','cup','hat','egg','bear','bird','cat','cow','dog','fish')
AND EXISTS (SELECT 1 FROM public.dictionary_kid_core c WHERE c.word=d.word AND c.kid_v_level=0);
CREATE TABLE public.kids_curriculum_progress (
  child_id uuid NOT NULL,
  guardian_id uuid NOT NULL,
  ordinal smallint NOT NULL CHECK (ordinal BETWEEN 0 AND 19),
  course_id text NOT NULL CHECK (char_length(course_id) BETWEEN 1 AND 100),
  revision text NOT NULL CHECK (char_length(revision) BETWEEN 1 AND 100),
  activity_index smallint NOT NULL CHECK (activity_index BETWEEN 1 AND 5),
  completed_at timestamptz,
  origin text NOT NULL DEFAULT 'curriculum' CHECK (origin IN ('curriculum','legacy_snapshot')),
  PRIMARY KEY (child_id, ordinal),
  UNIQUE (child_id, course_id),
  FOREIGN KEY (child_id, guardian_id) REFERENCES public.kids_child_profiles(id, guardian_id),
  CHECK ((activity_index = 5) = (completed_at IS NOT NULL))
);
CREATE UNIQUE INDEX kids_curriculum_one_completion_per_kst_day
  ON public.kids_curriculum_progress(child_id, ((completed_at AT TIME ZONE 'Asia/Seoul')::date)) WHERE completed_at IS NOT NULL;
CREATE TABLE public.kids_curriculum_quiz_receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  child_id uuid NOT NULL,
  guardian_id uuid NOT NULL,
  unit_id text NOT NULL CHECK (unit_id IN ('sky-things','colors','numbers','animals')),
  revision text NOT NULL CHECK (char_length(revision) BETWEEN 1 AND 100),
  attempt_no integer NOT NULL CHECK (attempt_no > 0),
  answers jsonb NOT NULL CHECK (jsonb_typeof(answers) = 'array' AND jsonb_array_length(answers) = 5),
  score smallint NOT NULL CHECK (score BETWEEN 0 AND 5),
  assisted boolean NOT NULL,
  submitted_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  support_answers jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(support_answers)='array' AND jsonb_array_length(support_answers)<=5),
  support_completed_at timestamptz,
  UNIQUE(child_id, unit_id, attempt_no),
  FOREIGN KEY (child_id, guardian_id) REFERENCES public.kids_child_profiles(id, guardian_id),
  CHECK (assisted = (attempt_no > 1)),
  CHECK (support_completed_at IS NULL OR score < 4),
  CHECK ((jsonb_array_length(support_answers)=5) = (support_completed_at IS NOT NULL))
);
ALTER TABLE public.kids_curriculum_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kids_curriculum_quiz_receipts ENABLE ROW LEVEL SECURITY;
CREATE POLICY kids_curriculum_progress_read ON public.kids_curriculum_progress FOR SELECT TO authenticated USING (guardian_id = (SELECT auth.uid()));
CREATE POLICY kids_curriculum_quiz_read ON public.kids_curriculum_quiz_receipts FOR SELECT TO authenticated USING (guardian_id = (SELECT auth.uid()));
REVOKE ALL ON public.kids_curriculum_progress, public.kids_curriculum_quiz_receipts FROM anon, authenticated;
GRANT SELECT ON public.kids_curriculum_progress, public.kids_curriculum_quiz_receipts TO authenticated;
CREATE INDEX kids_curriculum_progress_guardian_idx ON public.kids_curriculum_progress(guardian_id);
CREATE INDEX kids_curriculum_quiz_guardian_idx ON public.kids_curriculum_quiz_receipts(guardian_id);
COMMENT ON TABLE public.kids_curriculum_quiz_receipts IS 'Immutable first/retry raw answers and server assessment score; assisted retry is never independent mastery. Support completion is exposure only.';
-- One-time additive migration snapshot. Never import subsequently mutable legacy rows.
-- updated_at is a legacy position snapshot timestamp, not a claimed original completion time.
INSERT INTO public.kids_curriculum_progress(child_id,guardian_id,ordinal,course_id,revision,activity_index,completed_at,origin)
SELECT child_id,guardian_id,0,course_id,revision,activity_index,
  CASE WHEN activity_index=5 THEN updated_at ELSE NULL END,'legacy_snapshot'
FROM public.kids_course_progress WHERE course_id='sun-moon-v0-01' AND revision='1' AND activity_index>0;

CREATE FUNCTION public.kids_curriculum_write(
  p_guardian uuid, p_child uuid, p_operation text, p_ordinal integer,
  p_revision text, p_activity_index integer DEFAULT NULL,
  p_attempt_no integer DEFAULT NULL, p_answers jsonb DEFAULT NULL, p_score integer DEFAULT NULL
) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
  course_ids text[] := ARRAY['sun-moon-v0-01','sky-things-v0-02','sky-things-v0-03','sky-things-v0-04','sky-things-v0-05','colors-v0-01','colors-v0-02','colors-v0-03','colors-v0-04','colors-v0-05','numbers-v0-01','numbers-v0-02','numbers-v0-03','numbers-v0-04','numbers-v0-05','animals-v0-01','animals-v0-02','animals-v0-03','animals-v0-04','animals-v0-05'];
  unit_ids text[] := ARRAY['sky-things','colors','numbers','animals'];
  current_progress public.kids_curriculum_progress%ROWTYPE;
  prior_quiz public.kids_curriculum_quiz_receipts%ROWTYPE;
  replay public.kids_curriculum_quiz_receipts%ROWTYPE;
  completed_count integer;
  unit_index integer;
  stamp timestamptz := clock_timestamp();
  receipt_id uuid;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'Server writer required'; END IF;
  IF p_guardian IS NULL OR p_child IS NULL OR p_ordinal IS NULL OR p_ordinal NOT BETWEEN 0 AND 19 OR p_revision IS NULL OR char_length(p_revision) NOT BETWEEN 1 AND 100 OR p_operation IS NULL OR p_operation NOT IN ('course','quiz','support') THEN RAISE EXCEPTION 'Invalid curriculum operation'; END IF;
  -- One child row lock serializes all completion/quiz/support operations, including retries.
  PERFORM 1 FROM public.kids_child_profiles WHERE id = p_child AND guardian_id = p_guardian FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Child ownership required'; END IF;
  SELECT count(*) INTO completed_count FROM public.kids_curriculum_progress WHERE child_id = p_child AND completed_at IS NOT NULL;
  unit_index := p_ordinal / 5 + 1;
  IF p_operation = 'course' THEN
    IF p_activity_index IS NULL OR p_activity_index NOT BETWEEN 1 AND 5 THEN RAISE EXCEPTION 'Invalid activity cursor'; END IF;
    SELECT * INTO current_progress FROM public.kids_curriculum_progress WHERE child_id = p_child AND ordinal = p_ordinal;
    IF FOUND THEN
      IF current_progress.revision <> p_revision THEN RAISE EXCEPTION 'Course revision changed'; END IF;
      IF p_activity_index <= current_progress.activity_index THEN RETURN NULL; END IF;
    END IF;
    IF p_ordinal <> completed_count OR p_activity_index <> coalesce(current_progress.activity_index,0) + 1 THEN RAISE EXCEPTION 'Course sequence required'; END IF;
    IF EXISTS (SELECT 1 FROM public.kids_curriculum_progress WHERE child_id=p_child AND completed_at IS NOT NULL AND (completed_at AT TIME ZONE 'Asia/Seoul')::date >= (stamp AT TIME ZONE 'Asia/Seoul')::date) THEN RAISE EXCEPTION 'One course per KST day'; END IF;
    IF unit_index > 1 AND NOT EXISTS (SELECT 1 FROM public.kids_curriculum_quiz_receipts WHERE child_id=p_child AND unit_id=unit_ids[unit_index-1] AND score>=4) THEN RAISE EXCEPTION 'Unit quiz pass required'; END IF;
    INSERT INTO public.kids_curriculum_progress(child_id,guardian_id,ordinal,course_id,revision,activity_index,completed_at)
    VALUES(p_child,p_guardian,p_ordinal,course_ids[p_ordinal+1],p_revision,p_activity_index,CASE WHEN p_activity_index=5 THEN stamp ELSE NULL END)
    ON CONFLICT(child_id,ordinal) DO UPDATE SET activity_index=EXCLUDED.activity_index, completed_at=EXCLUDED.completed_at;
    RETURN NULL;
  END IF;
  IF p_ordinal % 5 <> 4 OR completed_count < unit_index * 5 THEN RAISE EXCEPTION 'Five courses required'; END IF;
  SELECT * INTO prior_quiz FROM public.kids_curriculum_quiz_receipts WHERE child_id=p_child AND unit_id=unit_ids[unit_index] ORDER BY attempt_no DESC LIMIT 1;
  IF p_operation = 'support' THEN
    IF prior_quiz.id IS NULL OR prior_quiz.attempt_no IS DISTINCT FROM p_attempt_no OR prior_quiz.revision <> p_revision OR prior_quiz.score>=4 THEN RAISE EXCEPTION 'Failed receipt required'; END IF;
    IF p_activity_index IS NULL OR p_activity_index NOT BETWEEN 1 AND 5 OR p_answers IS NULL OR jsonb_typeof(p_answers)<>'object' OR jsonb_typeof(p_answers->'questionId') IS DISTINCT FROM 'string' OR jsonb_typeof(p_answers->'choiceWord') IS DISTINCT FROM 'string' THEN RAISE EXCEPTION 'Support response required'; END IF;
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
$$;
REVOKE ALL ON FUNCTION public.kids_curriculum_write(uuid,uuid,text,integer,text,integer,integer,jsonb,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.kids_curriculum_write(uuid,uuid,text,integer,text,integer,integer,jsonb,integer) TO service_role;
