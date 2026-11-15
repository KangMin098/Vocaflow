-- supabase/migrations/20261115063000_csat_skeleton_item_map_level_source.sql
--
-- 학습지도 뼈대 v5(트랙 B SB3 · 2026-11-15) — csat_skeleton_item_map 에 열 4개 추가(추가만 · 기존 행 값 무변경).
--   level_source: 수준을 정한 오답률의 출처 · wrong_rate: 그 값(응답 통계 척도) · analysis_version: 결속한 분석 판본 · markers: 표지 다수값.
-- 복구 SQL: ALTER TABLE public.csat_skeleton_item_map DROP COLUMN level_source, DROP COLUMN wrong_rate, DROP COLUMN analysis_version, DROP COLUMN markers;

ALTER TABLE public.csat_skeleton_item_map
  ADD COLUMN level_source text CHECK (level_source IN ('response_stats', 'official_converted', 'type_mean')),
  ADD COLUMN wrong_rate numeric,
  ADD COLUMN analysis_version integer,
  ADD COLUMN markers jsonb;
COMMENT ON COLUMN public.csat_skeleton_item_map.wrong_rate IS '수준을 정한 오답률(응답 통계 척도). official_converted = (공식 − 0.248) / 0.747 · type_mean = 그 유형 평가원 평균(추정 — 관측 아님)';
