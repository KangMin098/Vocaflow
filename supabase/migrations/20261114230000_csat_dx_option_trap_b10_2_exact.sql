-- supabase/migrations/20261114230000_csat_dx_option_trap_b10_2_exact.sql
--
-- B10-2(트랙 B · 2026-11-14) — 학평 오답 선지의 오답 계열 1/2: 라벨이 기존 32키와 정확히 같은 선지.
--   원천: 학평 문항(item_id 'H%')의 최신 published csat_item_analyses.choice_analysis 에서 verdict = 'distractor' 이고
--         trap 이 csat_dx_trap_family.trap_key 와 정확히 같은 선지 — 판정 없이 그 라벨 그대로.
--   추가만: 이미 있는 (item_id, option_no) 는 건드리지 않는다(ON CONFLICT DO NOTHING · 평가원 802문항 · 학평 45문항 기존 행 그대로).
--   source = 'b10_2' — 기존 허용 목록(analysis · admin)에 값 하나를 더한다.
--   서버 전용 표(학습자 화면에 문항을 새로 열지 않는다 · 지표 · 진단 집계용).
--
-- 복구 SQL(이 마이그레이션과 20261114230100 을 함께 되돌린다):
--   DELETE FROM public.csat_dx_option_trap WHERE source = 'b10_2';
--   ALTER TABLE public.csat_dx_option_trap DROP CONSTRAINT csat_dx_option_trap_source_check;
--   ALTER TABLE public.csat_dx_option_trap ADD CONSTRAINT csat_dx_option_trap_source_check CHECK (source = ANY (ARRAY['analysis'::text, 'admin'::text]));

ALTER TABLE public.csat_dx_option_trap DROP CONSTRAINT csat_dx_option_trap_source_check;
ALTER TABLE public.csat_dx_option_trap ADD CONSTRAINT csat_dx_option_trap_source_check
  CHECK (source = ANY (ARRAY['analysis'::text, 'admin'::text, 'b10_2'::text]));

WITH latest AS (
  SELECT DISTINCT ON (item_id) item_id, version, choice_analysis
  FROM public.csat_item_analyses
  WHERE item_id LIKE 'H%' AND status = 'published'
  ORDER BY item_id, version DESC
), opt AS (
  SELECT l.item_id, (e->>'n')::smallint AS option_no, e->>'trap' AS trap_key, l.version
  FROM latest l, jsonb_array_elements(CASE WHEN jsonb_typeof(l.choice_analysis) = 'array' THEN l.choice_analysis ELSE '[]'::jsonb END) e
  WHERE e->>'verdict' = 'distractor'
)
INSERT INTO public.csat_dx_option_trap (item_id, option_no, trap_key, source, analysis_version)
SELECT o.item_id, o.option_no, o.trap_key, 'b10_2', o.version
FROM opt o
JOIN public.csat_dx_trap_family f ON f.trap_key = o.trap_key
WHERE o.option_no BETWEEN 1 AND 5
ON CONFLICT (item_id, option_no) DO NOTHING;
