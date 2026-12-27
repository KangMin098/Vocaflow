-- scripts/db/play-level-boundary/down.sql
-- 되돌리기: 20261208090000_play_expansion.sql 의 원래 본문 그대로.
CREATE OR REPLACE FUNCTION public.play_require_level_boundary(p_child uuid,p_manifest jsonb,p_ordinal integer,p_base integer) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE level jsonb; previous_level jsonb; course jsonb; BEGIN
 IF auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'Server writer required'; END IF;
 IF p_ordinal<=p_base THEN RETURN; END IF;
 course:=p_manifest->'courses'->p_ordinal;
 SELECT l INTO level FROM jsonb_array_elements(p_manifest->'islands') i CROSS JOIN LATERAL jsonb_array_elements(i->'levels') l WHERE l->'unitIds'->>0=course->>'unitId';
 IF level IS NULL THEN RETURN; END IF;
 SELECT l INTO previous_level FROM jsonb_array_elements(p_manifest->'islands') i CROSS JOIN LATERAL jsonb_array_elements(i->'levels') l WHERE (l->>'order')::integer=(level->>'order')::integer-1;
 IF previous_level IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.play_assessment_receipts WHERE child_id=p_child AND kind='promotion' AND level_id=previous_level->>'id' AND score>=4) THEN RAISE EXCEPTION 'Level promotion assessment required'; END IF;
END $$;
