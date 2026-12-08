-- supabase/migrations/20261208160000_play_learning_schedule.sql
-- PROPOSED: apply only after exact SQL/SHA approval. Guardian preference data only.
-- Adds three columns; existing limit/equipped/timestamps and course receipts are preserved.
-- Recovery: hide/disable schedule editing, retain stored preferences. No DROP or deletion.
CREATE FUNCTION public.play_learning_days_valid(p_days integer[]) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path=pg_catalog AS $$
 SELECT coalesce(array_ndims(p_days)=1 AND cardinality(p_days) BETWEEN 1 AND 7
  AND p_days <@ ARRAY[1,2,3,4,5,6,7] AND array_position(p_days,NULL) IS NULL
  AND cardinality(p_days)=(SELECT count(DISTINCT day) FROM unnest(p_days) AS days(day)),false)
$$;
REVOKE ALL ON FUNCTION public.play_learning_days_valid(integer[]) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.play_learning_days_valid(integer[]) TO service_role;
ALTER TABLE public.kids_guardian_settings
 ADD COLUMN learning_days integer[] NOT NULL DEFAULT ARRAY[1,2,3,4,5,6,7],
 ADD COLUMN learning_start_minute smallint,
 ADD COLUMN learning_end_minute smallint,
 ADD CONSTRAINT play_learning_days CHECK(public.play_learning_days_valid(learning_days)),
 ADD CONSTRAINT play_learning_window CHECK(
  (learning_start_minute IS NULL AND learning_end_minute IS NULL)
  OR (learning_start_minute IS NOT NULL AND learning_end_minute IS NOT NULL
   AND learning_start_minute BETWEEN 0 AND 1439 AND learning_end_minute BETWEEN 0 AND 1439
   AND learning_start_minute < learning_end_minute));
COMMENT ON COLUMN public.kids_guardian_settings.learning_days IS 'Guardian-selected ISO weekdays (1 Monday to 7 Sunday), preferences only; never a learning access restriction or missed-day backlog.';
COMMENT ON COLUMN public.kids_guardian_settings.learning_start_minute IS 'Optional preferred start minute in the same local day, not a lock or timezone-derived state.';
COMMENT ON COLUMN public.kids_guardian_settings.learning_end_minute IS 'Optional preferred end minute in the same local day; both endpoints null or start < end.';
CREATE FUNCTION public.play_learning_schedule_write(p_guardian uuid,p_child uuid,p_days integer[],p_start_minute integer DEFAULT NULL,p_end_minute integer DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE normalized integer[]; saved public.kids_guardian_settings%ROWTYPE;
BEGIN
 IF auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'Server writer required'; END IF;
 IF p_guardian IS NULL OR p_child IS NULL OR NOT public.play_learning_days_valid(p_days)
  OR NOT ((p_start_minute IS NULL AND p_end_minute IS NULL)
   OR (p_start_minute IS NOT NULL AND p_end_minute IS NOT NULL AND p_start_minute BETWEEN 0 AND 1439 AND p_end_minute BETWEEN 0 AND 1439 AND p_start_minute<p_end_minute)) THEN
  RAISE EXCEPTION 'Valid learning schedule required'; END IF;
 PERFORM 1 FROM public.kids_child_profiles WHERE id=p_child AND guardian_id=p_guardian FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Child ownership required'; END IF;
 SELECT array_agg(day ORDER BY day) INTO normalized FROM unnest(p_days) AS days(day);
 INSERT INTO public.kids_guardian_settings(child_id,guardian_id,learning_days,learning_start_minute,learning_end_minute)
 VALUES(p_child,p_guardian,normalized,p_start_minute,p_end_minute)
 ON CONFLICT(child_id) DO UPDATE SET learning_days=EXCLUDED.learning_days,learning_start_minute=EXCLUDED.learning_start_minute,learning_end_minute=EXCLUDED.learning_end_minute,updated_at=clock_timestamp()
 WHERE kids_guardian_settings.guardian_id=EXCLUDED.guardian_id RETURNING * INTO saved;
 IF saved.child_id IS NULL THEN RAISE EXCEPTION 'Owned settings required'; END IF;
 RETURN jsonb_build_object('days',saved.learning_days,'startMinute',saved.learning_start_minute,'endMinute',saved.learning_end_minute);
END $$;
REVOKE ALL ON FUNCTION public.play_learning_schedule_write(uuid,uuid,integer[],integer,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.play_learning_schedule_write(uuid,uuid,integer[],integer,integer) TO service_role;
GRANT SELECT,INSERT,UPDATE ON public.kids_guardian_settings TO service_role;
