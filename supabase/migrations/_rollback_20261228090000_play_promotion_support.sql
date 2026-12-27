-- supabase/migrations/_rollback_20261228090000_play_promotion_support.sql
-- 되돌리기: ① 함수를 바꾸기 전 살아 있던 정의로(바꾸기 · 상시 승인 범위). ② 칸 셋 지우기는 DROP 이라 따로 승인 — 맨 아래 주석을 풀어 쓴다.
CREATE OR REPLACE FUNCTION public.play_expansion_write(p_guardian uuid, p_child uuid, p_operation text, p_key text DEFAULT NULL::text, p_request uuid DEFAULT NULL::uuid, p_value boolean DEFAULT NULL::boolean, p_answers jsonb DEFAULT NULL::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE manifest jsonb; level jsonb; target_level jsonb; quiz jsonb; unit text; assessment_kind text; revision text; computed_score integer; assignment_ordinal integer; existing public.play_assessment_receipts%ROWTYPE; stamp timestamptz:=clock_timestamp(); BEGIN
 IF auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'Server writer required'; END IF;
 PERFORM 1 FROM public.kids_child_profiles WHERE id=p_child AND guardian_id=p_guardian FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Child ownership required'; END IF;
 SELECT public.play_active_manifest(p_child) INTO manifest;
 IF manifest IS NULL THEN RAISE EXCEPTION 'Published bundle required'; END IF;
 IF p_operation='favorite' THEN
  IF p_value IS NULL OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(manifest->'courses') c CROSS JOIN LATERAL jsonb_array_elements(c->'activities') a WHERE a->>'kind'='book' AND CASE WHEN c->>'id'='sun-moon-v0-01' THEN 'sun-moon' ELSE c->>'unitId' END=p_key) THEN RAISE EXCEPTION 'Available book required'; END IF;
  INSERT INTO public.play_book_favorites(child_id,guardian_id,book_id,favorite) VALUES(p_child,p_guardian,p_key,p_value) ON CONFLICT(child_id,book_id) DO UPDATE SET favorite=EXCLUDED.favorite; RETURN jsonb_build_object('saved',true);
 ELSIF p_operation='praise' THEN
  IF p_request IS NULL OR p_key IS NULL OR p_key NOT IN('sun','heart','hug') THEN RAISE EXCEPTION 'Praise request required'; END IF;
  IF EXISTS(SELECT 1 FROM public.play_praise WHERE id=p_request AND (child_id<>p_child OR guardian_id<>p_guardian OR kind<>p_key)) THEN RAISE EXCEPTION 'Immutable praise conflict'; END IF;
  INSERT INTO public.play_praise(id,child_id,guardian_id,kind) VALUES(p_request,p_child,p_guardian,p_key) ON CONFLICT(id) DO NOTHING; RETURN jsonb_build_object('saved',true);
 ELSIF p_operation='praise_open' THEN
  UPDATE public.play_praise SET opened_at=coalesce(opened_at,stamp) WHERE id=p_request AND child_id=p_child AND guardian_id=p_guardian;
  IF NOT FOUND THEN RAISE EXCEPTION 'Owned praise required'; END IF; RETURN jsonb_build_object('saved',true);
 ELSIF p_operation NOT IN('level','assessment') OR p_operation IS NULL THEN RAISE EXCEPTION 'Unknown expansion operation'; END IF;
 SELECT l INTO level FROM jsonb_array_elements(manifest->'islands') i CROSS JOIN LATERAL jsonb_array_elements(i->'levels') l WHERE l->>'id'=CASE WHEN p_operation='level' THEN p_key ELSE split_part(p_key,':',2) END;
 IF level IS NULL THEN RAISE EXCEPTION 'Published level required'; END IF;
 target_level:=level;
 IF p_operation='assessment' THEN
  assessment_kind:=split_part(p_key,':',1); revision:=split_part(p_key,':',3);
  IF assessment_kind IS NULL OR assessment_kind NOT IN('placement','promotion') OR cardinality(string_to_array(p_key,':'))<>4 OR split_part(p_key,':',4)!~'^[1-9][0-9]*$' OR jsonb_typeof(p_answers) IS DISTINCT FROM 'array' OR jsonb_array_length(p_answers)<>5 THEN RAISE EXCEPTION 'Assessment responses required'; END IF;
  unit:=level->'unitIds'->>(jsonb_array_length(level->'unitIds')-1);
  SELECT q INTO quiz FROM jsonb_array_elements(manifest->'quizzes') q WHERE q->>'unitId'=unit AND q->>'revision'=revision;
  IF quiz IS NULL OR EXISTS(SELECT 1 FROM jsonb_array_elements(p_answers) WITH ORDINALITY x(a,n) WHERE a->>'questionId' IS DISTINCT FROM quiz->'questions'->(n::integer-1)->>'id' OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(quiz->'questions'->(n::integer-1)->'choices') c WHERE c->>'word'=a->>'choiceWord')) THEN RAISE EXCEPTION 'Authored assessment required'; END IF;
  IF assessment_kind='promotion' AND EXISTS(SELECT 1 FROM jsonb_array_elements_text(level->'unitIds') AS units(unit_id) WHERE NOT EXISTS(SELECT 1 FROM public.kids_curriculum_quiz_receipts r WHERE r.child_id=p_child AND r.unit_id=units.unit_id AND r.score>=4)) AND (SELECT count(DISTINCT r.unit_id) FROM public.kids_curriculum_quiz_receipts r WHERE r.child_id=p_child AND r.unit_id IN(SELECT jsonb_array_elements_text(level->'unitIds')) AND r.attempt_no=1 AND NOT r.assisted AND r.score=5)<3 THEN RAISE EXCEPTION 'Level or fast path evidence required'; END IF;
  SELECT count(*) INTO computed_score FROM jsonb_array_elements(p_answers) WITH ORDINALITY x(a,n) WHERE a->>'choiceWord'=quiz->'questions'->(n::integer-1)->>'answer';
  SELECT * INTO existing FROM public.play_assessment_receipts WHERE child_id=p_child AND id=p_key;
  IF FOUND THEN
   IF existing.answers<>p_answers OR existing.quiz_revision<>revision THEN RAISE EXCEPTION 'Immutable assessment conflict'; END IF; RETURN jsonb_build_object('saved',true);
  END IF;
  IF split_part(p_key,':',4)::integer<>(SELECT count(*)+1 FROM public.play_assessment_receipts WHERE child_id=p_child AND level_id=level->>'id' AND quiz_revision=revision AND play_assessment_receipts.kind=assessment_kind) OR (assessment_kind='promotion' AND EXISTS(SELECT 1 FROM public.play_assessment_receipts WHERE child_id=p_child AND level_id=level->>'id' AND quiz_revision=revision AND play_assessment_receipts.kind=assessment_kind AND score>=4)) THEN RAISE EXCEPTION 'Assessment sequence required'; END IF;
  INSERT INTO public.play_assessment_receipts(id,child_id,guardian_id,kind,level_id,quiz_revision,answers,score) VALUES(p_key,p_child,p_guardian,assessment_kind,level->>'id',revision,p_answers,computed_score);
  IF assessment_kind='promotion' AND computed_score<4 THEN RETURN jsonb_build_object('saved',true); END IF;
  IF (assessment_kind='promotion' AND computed_score>=4) OR (assessment_kind='placement' AND computed_score=5) THEN
   SELECT l INTO target_level FROM jsonb_array_elements(manifest->'islands') i CROSS JOIN LATERAL jsonb_array_elements(i->'levels') l WHERE (l->>'order')::integer=(level->>'order')::integer+1;
   IF target_level IS NULL THEN RETURN jsonb_build_object('saved',true); END IF;
  END IF;
 ELSE
  IF p_request IS NULL THEN RAISE EXCEPTION 'Level request required'; END IF;
  IF EXISTS(SELECT 1 FROM public.play_level_assignments WHERE id=p_request AND (child_id<>p_child OR guardian_id<>p_guardian OR level_id<>p_key OR source<>'guardian')) THEN RAISE EXCEPTION 'Level request conflict'; END IF;
  IF EXISTS(SELECT 1 FROM public.play_level_assignments WHERE id=p_request) THEN RETURN jsonb_build_object('saved',true); END IF;
 END IF;
 SELECT n::integer-1 INTO assignment_ordinal FROM jsonb_array_elements(manifest->'courses') WITH ORDINALITY x(c,n) WHERE c->>'unitId'=target_level->'unitIds'->>0 ORDER BY n LIMIT 1;
 IF assignment_ordinal IS NULL THEN RAISE EXCEPTION 'Level course required'; END IF;
 INSERT INTO public.play_level_assignments(id,child_id,guardian_id,level_id,source,start_ordinal) VALUES(coalesce(p_request,gen_random_uuid()),p_child,p_guardian,target_level->>'id',CASE WHEN p_operation='level' THEN 'guardian' ELSE assessment_kind END,assignment_ordinal);
 RETURN jsonb_build_object('saved',true);
END $function$;

-- ② (삭제 · 따로 승인) ALTER TABLE public.play_assessment_receipts DROP CONSTRAINT IF EXISTS play_assessment_receipts_support_answers_shape, DROP COLUMN IF EXISTS support_completed_at, DROP COLUMN IF EXISTS support_answers, DROP COLUMN IF EXISTS assisted;
