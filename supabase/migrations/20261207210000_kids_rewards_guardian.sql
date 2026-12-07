-- supabase/migrations/20261207210000_kids_rewards_guardian.sql
-- DRAFT ONLY. Approval must bind the exact SQL SHA before application.
-- Additive raw purchases/book-page/foreground interval receipts and guardian choices.
-- No persisted balance, mastery, FSRS or existing-row mutation.
-- Recovery: turn KIDS_REWARDS_ENABLED off; preserve these receipts. No destructive rollback.
CREATE TABLE public.kids_course_starts (
  child_id uuid NOT NULL,
  guardian_id uuid NOT NULL,
  course_id text NOT NULL,
  revision text NOT NULL CHECK (revision='1'),
  started_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY(child_id,course_id),
  FOREIGN KEY(child_id,guardian_id) REFERENCES public.kids_child_profiles(id,guardian_id)
);
CREATE TABLE public.kids_guardian_settings (
  child_id uuid PRIMARY KEY,
  guardian_id uuid NOT NULL,
  daily_limit smallint NOT NULL DEFAULT 30 CHECK (daily_limit IN (15,30,45)),
  equipped jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(equipped)='object'),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  FOREIGN KEY(child_id,guardian_id) REFERENCES public.kids_child_profiles(id,guardian_id)
);
CREATE TABLE public.kids_room_purchases (
  child_id uuid NOT NULL,
  guardian_id uuid NOT NULL,
  item_id text NOT NULL CHECK (item_id IN ('shell-seat','leaf-lamp','star-rug')),
  price smallint NOT NULL,
  purchased_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY(child_id,item_id),
  FOREIGN KEY(child_id,guardian_id) REFERENCES public.kids_child_profiles(id,guardian_id),
  CHECK (price=CASE item_id WHEN 'shell-seat' THEN 3 WHEN 'leaf-lamp' THEN 5 WHEN 'star-rug' THEN 8 END)
);
CREATE TABLE public.kids_book_reads (
  read_id uuid PRIMARY KEY,
  child_id uuid NOT NULL,
  guardian_id uuid NOT NULL,
  course_id text NOT NULL,
  revision text NOT NULL CHECK (revision='1'),
  book_id text NOT NULL CHECK (book_id IN ('sun-moon','sky-things','colors','numbers','animals')),
  page_count smallint NOT NULL CHECK (page_count IN (1,5)),
  page_receipts jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(page_receipts)='array'),
  opened_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  completed_at timestamptz,
  FOREIGN KEY(child_id,guardian_id) REFERENCES public.kids_child_profiles(id,guardian_id),
  CHECK (jsonb_array_length(page_receipts)<=page_count),
  CHECK ((jsonb_array_length(page_receipts)=page_count)=(completed_at IS NOT NULL))
);
CREATE INDEX kids_book_reads_owner_idx ON public.kids_book_reads(guardian_id,child_id);
CREATE INDEX kids_book_reads_rewards_idx ON public.kids_book_reads(child_id,book_id,completed_at) WHERE completed_at IS NOT NULL;
CREATE TABLE public.kids_usage_sessions (
  session_id uuid PRIMARY KEY,
  child_id uuid NOT NULL,
  guardian_id uuid NOT NULL,
  started_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  FOREIGN KEY(child_id,guardian_id) REFERENCES public.kids_child_profiles(id,guardian_id),
  UNIQUE(session_id,child_id,guardian_id)
);
CREATE TABLE public.kids_usage_receipts (
  session_id uuid NOT NULL,
  sequence integer NOT NULL CHECK (sequence BETWEEN 1 AND 1000000),
  child_id uuid NOT NULL,
  guardian_id uuid NOT NULL,
  active boolean NOT NULL,
  received_at timestamptz NOT NULL,
  interval_start timestamptz,
  interval_end timestamptz,
  PRIMARY KEY(session_id,sequence),
  FOREIGN KEY(session_id,child_id,guardian_id) REFERENCES public.kids_usage_sessions(session_id,child_id,guardian_id),
  CHECK ((interval_start IS NULL)=(interval_end IS NULL)),
  CHECK (interval_start IS NULL OR (active AND interval_end>interval_start AND interval_end<=received_at AND interval_end-interval_start<=interval '30 seconds'))
);
CREATE INDEX kids_usage_receipts_owner_day_idx ON public.kids_usage_receipts(guardian_id,child_id,received_at);
CREATE INDEX kids_usage_receipts_last_interval_idx ON public.kids_usage_receipts(child_id,interval_end DESC) WHERE interval_end IS NOT NULL;
ALTER TABLE public.kids_guardian_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kids_course_starts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kids_room_purchases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kids_book_reads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kids_usage_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kids_usage_receipts ENABLE ROW LEVEL SECURITY;
CREATE POLICY kids_guardian_settings_read ON public.kids_guardian_settings FOR SELECT TO authenticated USING (guardian_id=(SELECT auth.uid()));
CREATE POLICY kids_course_starts_read ON public.kids_course_starts FOR SELECT TO authenticated USING (guardian_id=(SELECT auth.uid()));
CREATE POLICY kids_room_purchases_read ON public.kids_room_purchases FOR SELECT TO authenticated USING (guardian_id=(SELECT auth.uid()));
CREATE POLICY kids_book_reads_read ON public.kids_book_reads FOR SELECT TO authenticated USING (guardian_id=(SELECT auth.uid()));
CREATE POLICY kids_usage_sessions_read ON public.kids_usage_sessions FOR SELECT TO authenticated USING (guardian_id=(SELECT auth.uid()));
CREATE POLICY kids_usage_receipts_read ON public.kids_usage_receipts FOR SELECT TO authenticated USING (guardian_id=(SELECT auth.uid()));
REVOKE ALL ON public.kids_course_starts,public.kids_guardian_settings,public.kids_room_purchases,public.kids_book_reads,public.kids_usage_sessions,public.kids_usage_receipts FROM anon,authenticated;
GRANT SELECT ON public.kids_course_starts,public.kids_guardian_settings,public.kids_room_purchases,public.kids_book_reads,public.kids_usage_sessions,public.kids_usage_receipts TO authenticated;
COMMENT ON TABLE public.kids_usage_receipts IS 'Bounded server-timestamp foreground activity estimates reported by client; not proof of attention or mastery. Overlap is clipped under child lock.';

CREATE FUNCTION public.kids_rewards_write(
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
REVOKE ALL ON FUNCTION public.kids_rewards_write(uuid,uuid,text,text,text,uuid,integer,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.kids_rewards_write(uuid,uuid,text,text,text,uuid,integer,boolean) TO service_role;
