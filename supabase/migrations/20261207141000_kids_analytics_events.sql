-- supabase/migrations/20261207141000_kids_analytics_events.sql
-- Extend the existing event constraint with Kids and Course names; preserve its expression/comment.
-- Existing events and rows are unchanged. Rollback must retain any newly recorded events.
SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '60s';
LOCK TABLE public.funnel_events IN ACCESS EXCLUSIVE MODE;
DO $$
DECLARE definition text; inner_expression text; validated boolean; previous_comment text;
BEGIN
  SELECT pg_get_constraintdef(c.oid), c.convalidated, obj_description(c.oid, 'pg_constraint')
  INTO STRICT definition, validated, previous_comment FROM pg_constraint c
  WHERE c.conrelid = 'public.funnel_events'::regclass AND c.conname = 'funnel_events_event_check' AND c.contype = 'c';
  IF NOT validated THEN RAISE EXCEPTION 'Existing event constraint is not validated'; END IF;
  IF strpos(definition, '''kids_viewed''') > 0 AND strpos(definition, '''kids_action''') > 0
    AND strpos(definition, '''course_viewed''') > 0 AND strpos(definition, '''course_action''') > 0 THEN RETURN; END IF;
  inner_expression := substring(definition, '^CHECK \((.*)\)$');
  IF inner_expression IS NULL THEN RAISE EXCEPTION 'Cannot safely preserve event constraint'; END IF;
  ALTER TABLE public.funnel_events DROP CONSTRAINT funnel_events_event_check;
  EXECUTE 'ALTER TABLE public.funnel_events ADD CONSTRAINT funnel_events_event_check CHECK (' || inner_expression || ' OR event IN (''kids_viewed'', ''kids_action'', ''course_viewed'', ''course_action''))';
  IF previous_comment IS NOT NULL THEN EXECUTE format('COMMENT ON CONSTRAINT funnel_events_event_check ON public.funnel_events IS %L', previous_comment); END IF;
END;
$$;
