-- scripts/play/bundle/dev-channel/functions.sql
-- 승인 바 3단계(함수): 개발 아이 명단 표와 아이별 꾸러미 고르기 함수를 만들고, 네 함수의 채널 찾기 한 줄만 그 함수로 바꾼다.
-- play_factory_publish 는 바꾸지 않는다(발행은 계속 default 만). 학습 기록·영수증·꾸러미 행은 넣거나 바꾸지 않는다.
-- 명단에 없는 아이, 또는 dev 발행 행이 없으면 지금과 똑같이 default 꾸러미를 쓴다.
-- 네 함수 본문은 현재 DB 본문(prosrc md5 대조)에서 채널 찾기 한 문장만 바꾼 것이다(줄끝 CRLF 도 그대로).
-- 되돌리기: functions.rollback.sql
BEGIN;
CREATE TABLE public.play_dev_channel_children (
 child_id uuid PRIMARY KEY REFERENCES public.kids_child_profiles(id) ON DELETE CASCADE,
 added_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 note text CHECK(note IS NULL OR char_length(note) BETWEEN 1 AND 200)
);
ALTER TABLE public.play_dev_channel_children ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.play_dev_channel_children FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,DELETE ON public.play_dev_channel_children TO service_role;
CREATE FUNCTION public.play_active_manifest(p_child uuid) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path=pg_catalog,public AS $function$
SELECT b.manifest
FROM public.play_bundle_releases r
JOIN public.play_content_bundles b ON b.id=r.bundle_id AND b.revision=r.bundle_revision
WHERE r.channel='default'
   OR (r.channel='dev' AND EXISTS(SELECT 1 FROM public.play_dev_channel_children d WHERE d.child_id=p_child))
ORDER BY (r.channel='dev') DESC
LIMIT 1
$function$;
REVOKE ALL ON FUNCTION public.play_active_manifest(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.play_active_manifest(uuid) TO service_role;
CREATE OR REPLACE FUNCTION public.play_resolve_course(p_child uuid,p_id text,p_revision text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $function$
DECLARE course jsonb; active jsonb; pinned text; BEGIN
 IF auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'Server writer required'; END IF;
 SELECT revision INTO pinned FROM public.kids_curriculum_progress WHERE child_id=p_child AND course_id=p_id;
 IF pinned IS NULL THEN SELECT revision INTO pinned FROM public.kids_course_starts WHERE child_id=p_child AND course_id=p_id; END IF;
 SELECT c INTO active FROM jsonb_array_elements(public.play_active_manifest(p_child)->'courses') c WHERE c->>'id'=p_id;
 IF pinned IS NULL THEN
  IF active IS NULL OR active->>'revision' IS DISTINCT FROM p_revision THEN RAISE EXCEPTION 'Published course revision required'; END IF; RETURN active;
 END IF;
 IF pinned IS DISTINCT FROM p_revision THEN RAISE EXCEPTION 'Started revision is immutable'; END IF;
 SELECT c INTO course FROM public.play_content_bundles b CROSS JOIN LATERAL jsonb_array_elements(b.manifest->'courses') c WHERE c->>'id'=p_id AND c->>'revision'=p_revision LIMIT 1;
 IF course IS NULL THEN RAISE EXCEPTION 'Started revision unavailable'; END IF; RETURN course;
END $function$;
CREATE OR REPLACE FUNCTION public.play_curriculum_write(
  p_guardian uuid, p_child uuid, p_operation text, p_ordinal integer,
  p_revision text, p_activity_index integer DEFAULT NULL,
  p_attempt_no integer DEFAULT NULL, p_answers jsonb DEFAULT NULL, p_score integer DEFAULT NULL
) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $function$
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
  SELECT public.play_active_manifest(p_child) INTO manifest;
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
CREATE OR REPLACE FUNCTION public.play_rewards_write(
  p_guardian uuid,p_child uuid,p_operation text,p_key text DEFAULT NULL,
  p_revision text DEFAULT NULL,p_reference uuid DEFAULT NULL,p_index integer DEFAULT NULL,p_active boolean DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $function$
DECLARE
  course_ids text[];
  unit_ids text[];
  manifest jsonb;
  authored jsonb;
  book_activity jsonb;
  book_index integer;
  base_ordinal integer;
  course_ordinal integer;
  completed_count integer;
  stamp timestamptz;
  cost integer;
  earned bigint;
  spent bigint;
  book text;
  pages integer;
  cursor_value integer;
  daily_minutes integer;
  used_seconds numeric;
  today_start timestamptz;
  session_row public.kids_usage_sessions%ROWTYPE;
  last_tick public.kids_usage_receipts%ROWTYPE;
  replay_tick public.kids_usage_receipts%ROWTYPE;
  book_row public.kids_book_reads%ROWTYPE;
  previous_at timestamptz;
  latest_end timestamptz;
  segment_start timestamptz;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'Server writer required'; END IF;
  IF p_guardian IS NULL OR p_child IS NULL OR p_operation IS NULL OR p_operation NOT IN ('course_begin','purchase','equip','limit','book_begin','book_page','usage_begin','usage_tick') THEN RAISE EXCEPTION 'Invalid reward operation'; END IF;
  PERFORM 1 FROM public.kids_child_profiles WHERE id=p_child AND guardian_id=p_guardian FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Child ownership required'; END IF;
  stamp:=clock_timestamp();
  SELECT coalesce((SELECT start_ordinal FROM public.play_level_assignments WHERE child_id=p_child ORDER BY created_at DESC,id DESC LIMIT 1),0) INTO base_ordinal;
  SELECT public.play_active_manifest(p_child) INTO manifest;
  IF manifest IS NULL THEN RAISE EXCEPTION 'Published bundle required'; END IF;
  SELECT array_agg(c->>'id' ORDER BY n) INTO course_ids FROM jsonb_array_elements(manifest->'courses') WITH ORDINALITY x(c,n);
  SELECT array_agg(u->>'id' ORDER BY n) INTO unit_ids FROM jsonb_array_elements(manifest->'units') WITH ORDINALITY x(u,n);
  IF p_operation IN('course_begin','book_begin','book_page') THEN
    authored:=public.play_resolve_course(p_child,p_key,p_revision);
    SELECT a,n-1 INTO book_activity,book_index FROM jsonb_array_elements(authored->'activities') WITH ORDINALITY x(a,n) WHERE a->>'kind'='book' LIMIT 1;
  END IF;
  IF p_operation='course_begin' THEN
    course_ordinal:=array_position(course_ids,p_key)-1;
    IF course_ordinal IS NULL OR authored IS NULL THEN RAISE EXCEPTION 'Canonical course required'; END IF;
    completed_count:=base_ordinal;
    WHILE EXISTS(SELECT 1 FROM public.kids_curriculum_progress WHERE child_id=p_child AND ordinal=completed_count AND completed_at IS NOT NULL) LOOP completed_count:=completed_count+1; END LOOP;
    IF course_ordinal<>completed_count THEN RAISE EXCEPTION 'Current course required'; END IF;
    PERFORM public.play_require_level_boundary(p_child,manifest,course_ordinal,base_ordinal);
    IF EXISTS(SELECT 1 FROM public.kids_curriculum_progress WHERE child_id=p_child AND completed_at IS NOT NULL AND (completed_at AT TIME ZONE 'Asia/Seoul')::date >= (stamp AT TIME ZONE 'Asia/Seoul')::date) THEN RAISE EXCEPTION 'One course per KST day'; END IF;
    IF course_ordinal>=base_ordinal+5 AND NOT EXISTS(SELECT 1 FROM public.kids_curriculum_quiz_receipts WHERE child_id=p_child AND unit_id=unit_ids[course_ordinal/5] AND score>=4) THEN RAISE EXCEPTION 'Prior unit pass required'; END IF;
    IF EXISTS(SELECT 1 FROM public.kids_course_starts WHERE child_id=p_child AND course_id=p_key AND revision=p_revision) THEN RETURN jsonb_build_object('saved',true); END IF;
    -- Existing B4 progress is also raw evidence that this course already started before rollout.
    IF NOT EXISTS(SELECT 1 FROM public.kids_curriculum_progress WHERE child_id=p_child AND course_id=p_key AND revision=p_revision AND activity_index>0) THEN
      SELECT coalesce((SELECT daily_limit FROM public.kids_guardian_settings WHERE child_id=p_child),30) INTO daily_minutes;
      today_start:=date_trunc('day',stamp AT TIME ZONE 'Asia/Seoul') AT TIME ZONE 'Asia/Seoul';
      SELECT coalesce(sum(extract(epoch FROM interval_end-greatest(interval_start,today_start))),0) INTO used_seconds FROM public.kids_usage_receipts WHERE child_id=p_child AND interval_end>today_start;
      IF used_seconds>=daily_minutes*60 THEN RAISE EXCEPTION 'Daily time reached before course entry'; END IF;
    END IF;
    INSERT INTO public.kids_course_starts(child_id,guardian_id,course_id,revision,started_at) VALUES(p_child,p_guardian,p_key,p_revision,stamp);
    RETURN jsonb_build_object('saved',true);
  END IF;
  IF p_operation='limit' THEN
    IF p_index IS NULL OR p_index NOT IN (15,30,45) THEN RAISE EXCEPTION 'Invalid daily limit'; END IF;
    INSERT INTO public.kids_guardian_settings(child_id,guardian_id,daily_limit) VALUES(p_child,p_guardian,p_index)
    ON CONFLICT(child_id) DO UPDATE SET daily_limit=EXCLUDED.daily_limit,updated_at=stamp;
    RETURN jsonb_build_object('saved',true);
  END IF;
  IF p_operation='purchase' THEN
    cost:=CASE p_key WHEN 'shell-seat' THEN 3 WHEN 'leaf-lamp' THEN 5 WHEN 'star-rug' THEN 8 END;
    IF cost IS NULL THEN RAISE EXCEPTION 'Unknown room item'; END IF;
    IF EXISTS(SELECT 1 FROM public.kids_room_purchases WHERE child_id=p_child AND item_id=p_key) THEN RETURN jsonb_build_object('saved',true); END IF;
    SELECT (SELECT count(*)*3 FROM public.kids_curriculum_progress WHERE child_id=p_child AND guardian_id=p_guardian AND completed_at IS NOT NULL)
      +(SELECT count(DISTINCT unit_id)*5 FROM public.kids_curriculum_quiz_receipts WHERE child_id=p_child AND guardian_id=p_guardian AND score>=4)
      +(SELECT count(*) FROM (SELECT DISTINCT book_id,(completed_at AT TIME ZONE 'Asia/Seoul')::date FROM public.kids_book_reads WHERE child_id=p_child AND guardian_id=p_guardian AND completed_at IS NOT NULL) books) INTO earned;
    SELECT coalesce(sum(price),0) INTO spent FROM public.kids_room_purchases WHERE child_id=p_child AND guardian_id=p_guardian;
    IF earned-spent<cost THEN RAISE EXCEPTION 'Not enough earned stars'; END IF;
    INSERT INTO public.kids_room_purchases(child_id,guardian_id,item_id,price,purchased_at) VALUES(p_child,p_guardian,p_key,cost,stamp);
    RETURN jsonb_build_object('saved',true);
  END IF;
  IF p_operation='equip' THEN
    IF p_revision IS NULL OR p_revision NOT IN ('seat','lamp','rug') THEN RAISE EXCEPTION 'Invalid room slot'; END IF;
    IF p_key IS NOT NULL AND (p_key IS DISTINCT FROM CASE p_revision WHEN 'seat' THEN 'shell-seat' WHEN 'lamp' THEN 'leaf-lamp' WHEN 'rug' THEN 'star-rug' END OR NOT EXISTS(SELECT 1 FROM public.kids_room_purchases WHERE child_id=p_child AND item_id=p_key)) THEN RAISE EXCEPTION 'Purchased matching item required'; END IF;
    INSERT INTO public.kids_guardian_settings(child_id,guardian_id) VALUES(p_child,p_guardian) ON CONFLICT(child_id) DO NOTHING;
    UPDATE public.kids_guardian_settings SET equipped=CASE WHEN p_key IS NULL THEN equipped-p_revision ELSE jsonb_set(equipped,ARRAY[p_revision],to_jsonb(p_key)) END,updated_at=stamp WHERE child_id=p_child;
    RETURN jsonb_build_object('saved',true);
  END IF;
  IF p_operation IN ('book_begin','book_page') THEN
    IF p_reference IS NULL OR authored IS NULL OR book_activity IS NULL THEN RAISE EXCEPTION 'Book identity required'; END IF;
    course_ordinal:=array_position(course_ids,p_key)-1;
    completed_count:=base_ordinal;
    WHILE EXISTS(SELECT 1 FROM public.kids_curriculum_progress WHERE child_id=p_child AND ordinal=completed_count AND completed_at IS NOT NULL) LOOP completed_count:=completed_count+1; END LOOP;
    IF course_ordinal IS NULL THEN RAISE EXCEPTION 'Available course book required'; END IF;
    SELECT activity_index INTO cursor_value FROM public.kids_curriculum_progress WHERE child_id=p_child AND guardian_id=p_guardian AND course_id=p_key AND revision=p_revision;
    -- Independent published library is exposure, not access to a future daily course.
    book:=CASE WHEN p_key='sun-moon-v0-01' THEN 'sun-moon' ELSE authored->>'unitId' END;
    pages:=jsonb_array_length(book_activity->'pages');
    SELECT * INTO book_row FROM public.kids_book_reads WHERE read_id=p_reference;
    IF FOUND AND (book_row.child_id<>p_child OR book_row.guardian_id<>p_guardian OR book_row.course_id<>p_key OR book_row.revision<>p_revision OR book_row.book_id<>book) THEN RAISE EXCEPTION 'Book read identity conflict'; END IF;
    IF p_operation='book_begin' THEN
      IF book_row.read_id IS NOT NULL THEN RETURN jsonb_build_object('saved',true); END IF;
      -- An in-progress daily course can always finish its final book activity.
      IF cursor_value IS DISTINCT FROM book_index THEN
        SELECT coalesce((SELECT daily_limit FROM public.kids_guardian_settings WHERE child_id=p_child),30) INTO daily_minutes;
        today_start:=date_trunc('day',stamp AT TIME ZONE 'Asia/Seoul') AT TIME ZONE 'Asia/Seoul';
        SELECT coalesce(sum(extract(epoch FROM interval_end-greatest(interval_start,today_start))),0) INTO used_seconds FROM public.kids_usage_receipts WHERE child_id=p_child AND interval_end>today_start;
        IF used_seconds>=daily_minutes*60 THEN RAISE EXCEPTION 'Daily time reached before book entry'; END IF;
      END IF;
      INSERT INTO public.kids_book_reads(read_id,child_id,guardian_id,course_id,revision,book_id,page_count,opened_at) VALUES(p_reference,p_child,p_guardian,p_key,p_revision,book,pages,stamp);
      RETURN jsonb_build_object('saved',true);
    END IF;
    IF book_row.read_id IS NULL OR p_index IS NULL OR p_index NOT BETWEEN 0 AND pages-1 THEN RAISE EXCEPTION 'Open book and valid page required'; END IF;
    IF p_index<jsonb_array_length(book_row.page_receipts) THEN RETURN jsonb_build_object('saved',true); END IF;
    IF p_index<>jsonb_array_length(book_row.page_receipts) THEN RAISE EXCEPTION 'Read pages in order'; END IF;
    UPDATE public.kids_book_reads SET page_receipts=page_receipts || jsonb_build_array(jsonb_build_object('page',p_index,'at',stamp)),completed_at=CASE WHEN p_index=pages-1 THEN stamp ELSE NULL END WHERE read_id=p_reference;
    RETURN jsonb_build_object('saved',true);
  END IF;
  IF p_reference IS NULL THEN RAISE EXCEPTION 'Usage session required'; END IF;
  SELECT * INTO session_row FROM public.kids_usage_sessions WHERE session_id=p_reference;
  IF FOUND AND (session_row.child_id<>p_child OR session_row.guardian_id<>p_guardian) THEN RAISE EXCEPTION 'Usage session identity conflict'; END IF;
  IF p_operation='usage_begin' THEN
    IF session_row.session_id IS NULL THEN INSERT INTO public.kids_usage_sessions(session_id,child_id,guardian_id,started_at) VALUES(p_reference,p_child,p_guardian,stamp); END IF;
    SELECT coalesce(max(sequence),0)+1 INTO cursor_value FROM public.kids_usage_receipts WHERE session_id=p_reference;
    RETURN jsonb_build_object('sessionId',p_reference,'nextSequence',cursor_value);
  END IF;
  IF session_row.session_id IS NULL OR p_index IS NULL OR p_index NOT BETWEEN 1 AND 1000000 OR p_active IS NULL THEN RAISE EXCEPTION 'Valid heartbeat required'; END IF;
  SELECT * INTO replay_tick FROM public.kids_usage_receipts WHERE session_id=p_reference AND sequence=p_index;
  IF FOUND THEN
    IF replay_tick.active IS DISTINCT FROM p_active THEN RAISE EXCEPTION 'Heartbeat replay conflict'; END IF;
    RETURN jsonb_build_object('saved',true);
  END IF;
  SELECT * INTO last_tick FROM public.kids_usage_receipts WHERE session_id=p_reference ORDER BY sequence DESC LIMIT 1;
  IF p_index<>coalesce(last_tick.sequence,0)+1 THEN RAISE EXCEPTION 'Heartbeat sequence required'; END IF;
  previous_at:=coalesce(last_tick.received_at,session_row.started_at);
  SELECT max(interval_end) INTO latest_end FROM public.kids_usage_receipts WHERE child_id=p_child;
  segment_start:=NULL;
  IF p_active AND stamp>previous_at AND stamp-previous_at<=interval '45 seconds' THEN
    segment_start:=greatest(previous_at,stamp-interval '30 seconds',coalesce(latest_end,previous_at));
    IF segment_start>=stamp THEN segment_start:=NULL; END IF;
  END IF;
  INSERT INTO public.kids_usage_receipts(session_id,sequence,child_id,guardian_id,active,received_at,interval_start,interval_end)
  VALUES(p_reference,p_index,p_child,p_guardian,p_active,stamp,segment_start,CASE WHEN segment_start IS NOT NULL THEN stamp ELSE NULL END);
  RETURN jsonb_build_object('saved',true);
END;
$function$;
CREATE OR REPLACE FUNCTION public.play_expansion_write(p_guardian uuid,p_child uuid,p_operation text,p_key text DEFAULT NULL,p_request uuid DEFAULT NULL,p_value boolean DEFAULT NULL,p_answers jsonb DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $function$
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
COMMIT;
