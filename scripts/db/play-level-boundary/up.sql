-- scripts/db/play-level-boundary/up.sql
-- 레벨 경계 검사를 「그 레벨에 들어서는 첫 코스」에만 건다.
-- 전: 레벨 첫 유닛의 모든 코스(1~5일)에 앞 레벨 promotion 을 요구 → 보호자가 그 레벨에 배치한 아이(base=첫 코스)는 1일만 하고 2일에서 막혔다.
-- 후: 첫 코스가 아니면 통과. 2~5일은 play_curriculum_write 의 코스 차례 검사(Course sequence required)가 이미 첫 코스를 앞세운다.
-- 영향: 함수 하나 본문만. 표 · 행 · 권한 · 다른 함수 불변. 되돌리기: down.sql
CREATE OR REPLACE FUNCTION public.play_require_level_boundary(p_child uuid,p_manifest jsonb,p_ordinal integer,p_base integer) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE level jsonb; previous_level jsonb; course jsonb; BEGIN
 IF auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'Server writer required'; END IF;
 IF p_ordinal<=p_base THEN RETURN; END IF;
 course:=p_manifest->'courses'->p_ordinal;
 IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p_manifest->'units') u WHERE u->>'id'=course->>'unitId' AND u->'courseIds'->>0=course->>'id') THEN RETURN; END IF;
 SELECT l INTO level FROM jsonb_array_elements(p_manifest->'islands') i CROSS JOIN LATERAL jsonb_array_elements(i->'levels') l WHERE l->'unitIds'->>0=course->>'unitId';
 IF level IS NULL THEN RETURN; END IF;
 SELECT l INTO previous_level FROM jsonb_array_elements(p_manifest->'islands') i CROSS JOIN LATERAL jsonb_array_elements(i->'levels') l WHERE (l->>'order')::integer=(level->>'order')::integer-1;
 IF previous_level IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.play_assessment_receipts WHERE child_id=p_child AND kind='promotion' AND level_id=previous_level->>'id' AND score>=4) THEN RAISE EXCEPTION 'Level promotion assessment required'; END IF;
END $$;
