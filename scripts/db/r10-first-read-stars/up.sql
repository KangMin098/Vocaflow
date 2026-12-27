-- scripts/db/r10-first-read-stars/up.sql
-- R10(승인 대기 · 미적용): 책 별 = 이 날(KST) 전 완독은 옛 규칙(같은 책 하루 한 번) · 이 날부터는 그 아이×책의 첫 완독 한 번만.
-- 앱 rewards.ts bookStars(FIRST_READ_STARS_FROM) 와 같은 규칙. 기준일은 play_book_stars 의 DATE 리터럴 한 곳(vitest 가 앱 상수와 같음을 고정).
-- 기준 본문: kids_rewards_write prosrc md5 ed6cc7bf168e88d66033ccc2cd5654e4 · play_rewards_write 964687af2faeeacd32e5d8d5a676205e(섬 2 개발 채널 적용 전).
-- 구매 분기의 책 별 한 줄만 helper 호출로 바꾼다(CREATE OR REPLACE — 서명·소유자·권한·SECURITY DEFINER·search_path 그대로). 표·행 변경 없음.
-- 섬 2 개발 채널 functions.sql 을 이미 적용했으면 이 파일이 아니라 up-after-dev-channel.sql. 되돌리기: down.sql.
BEGIN;
CREATE OR REPLACE FUNCTION public.play_book_stars(p_child uuid,p_guardian uuid) RETURNS bigint LANGUAGE sql STABLE SECURITY INVOKER SET search_path=pg_catalog,public AS $function$
WITH done AS (SELECT book_id,(completed_at AT TIME ZONE 'Asia/Seoul')::date AS day FROM public.kids_book_reads WHERE child_id=p_child AND guardian_id=p_guardian AND completed_at IS NOT NULL),
cutoff AS (SELECT DATE '2026-12-26' AS day)
SELECT (SELECT count(*) FROM (SELECT DISTINCT d.book_id,d.day FROM done d,cutoff c WHERE d.day<c.day) legacy)
  +(SELECT count(*) FROM (SELECT d.book_id FROM done d GROUP BY d.book_id HAVING min(d.day)>=(SELECT c.day FROM cutoff c)) first_reads)
$function$;
REVOKE ALL ON FUNCTION public.play_book_stars(uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.play_book_stars(uuid,uuid) TO service_role;
CREATE OR REPLACE FUNCTION public.kids_rewards_write(
  p_guardian uuid,p_child uuid,p_operation text,p_key text DEFAULT NULL,
  p_revision text DEFAULT NULL,p_reference uuid DEFAULT NULL,p_index integer DEFAULT NULL,p_active boolean DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE
  course_ids text[] := ARRAY['sun-moon-v0-01','sky-things-v0-02','sky-things-v0-03','sky-things-v0-04','sky-things-v0-05','colors-v0-01','colors-v0-02','colors-v0-03','colors-v0-04','colors-v0-05','numbers-v0-01','numbers-v0-02','numbers-v0-03','numbers-v0-04','numbers-v0-05','animals-v0-01','animals-v0-02','animals-v0-03','animals-v0-04','animals-v0-05'];
  unit_ids text[] := ARRAY['sky-things','colors','numbers','animals'];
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
  IF p_operation='course_begin' THEN
    course_ordinal:=array_position(course_ids,p_key)-1;
    IF course_ordinal IS NULL OR p_revision IS DISTINCT FROM '1' THEN RAISE EXCEPTION 'Canonical course required'; END IF;
    SELECT count(*) INTO completed_count FROM public.kids_curriculum_progress WHERE child_id=p_child AND completed_at IS NOT NULL;
    IF course_ordinal<>completed_count THEN RAISE EXCEPTION 'Current course required'; END IF;
    IF EXISTS(SELECT 1 FROM public.kids_curriculum_progress WHERE child_id=p_child AND completed_at IS NOT NULL AND (completed_at AT TIME ZONE 'Asia/Seoul')::date >= (stamp AT TIME ZONE 'Asia/Seoul')::date) THEN RAISE EXCEPTION 'One course per KST day'; END IF;
    IF course_ordinal>=5 AND NOT EXISTS(SELECT 1 FROM public.kids_curriculum_quiz_receipts WHERE child_id=p_child AND unit_id=unit_ids[course_ordinal/5] AND score>=4) THEN RAISE EXCEPTION 'Prior unit pass required'; END IF;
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
      +public.play_book_stars(p_child,p_guardian) INTO earned;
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
    IF p_reference IS NULL OR p_revision IS DISTINCT FROM '1' THEN RAISE EXCEPTION 'Book identity required'; END IF;
    course_ordinal:=array_position(course_ids,p_key)-1;
    SELECT count(*) INTO completed_count FROM public.kids_curriculum_progress WHERE child_id=p_child AND completed_at IS NOT NULL;
    IF course_ordinal IS NULL OR course_ordinal>completed_count THEN RAISE EXCEPTION 'Available course book required'; END IF;
    SELECT activity_index INTO cursor_value FROM public.kids_curriculum_progress WHERE child_id=p_child AND guardian_id=p_guardian AND course_id=p_key AND revision=p_revision;
    IF course_ordinal=completed_count THEN
      IF EXISTS(SELECT 1 FROM public.kids_curriculum_progress WHERE child_id=p_child AND completed_at IS NOT NULL AND (completed_at AT TIME ZONE 'Asia/Seoul')::date >= (stamp AT TIME ZONE 'Asia/Seoul')::date) THEN RAISE EXCEPTION 'Next course book not yet available'; END IF;
      IF course_ordinal>=5 AND NOT EXISTS(SELECT 1 FROM public.kids_curriculum_quiz_receipts WHERE child_id=p_child AND unit_id=unit_ids[course_ordinal/5] AND score>=4) THEN RAISE EXCEPTION 'Prior unit pass required'; END IF;
    END IF;
    book:=CASE WHEN course_ordinal=0 THEN 'sun-moon' WHEN course_ordinal BETWEEN 1 AND 4 THEN 'sky-things' WHEN course_ordinal BETWEEN 5 AND 9 THEN 'colors' WHEN course_ordinal BETWEEN 10 AND 14 THEN 'numbers' WHEN course_ordinal BETWEEN 15 AND 19 THEN 'animals' END;
    pages:=CASE WHEN book='sun-moon' THEN 1 ELSE 5 END;
    SELECT * INTO book_row FROM public.kids_book_reads WHERE read_id=p_reference;
    IF FOUND AND (book_row.child_id<>p_child OR book_row.guardian_id<>p_guardian OR book_row.course_id<>p_key OR book_row.revision<>p_revision OR book_row.book_id<>book) THEN RAISE EXCEPTION 'Book read identity conflict'; END IF;
    IF p_operation='book_begin' THEN
      IF book_row.read_id IS NOT NULL THEN RETURN jsonb_build_object('saved',true); END IF;
      -- An in-progress daily course can always finish its final book activity.
      IF cursor_value IS DISTINCT FROM 4 THEN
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
$$;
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
  SELECT b.manifest INTO manifest FROM public.play_bundle_releases r JOIN public.play_content_bundles b ON b.id=r.bundle_id AND b.revision=r.bundle_revision WHERE r.channel='default';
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
      +public.play_book_stars(p_child,p_guardian) INTO earned;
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
COMMIT;
