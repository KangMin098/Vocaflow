-- supabase/migrations/20261115103000_csat_skeleton_item_map_boundary.sql
--
-- 학습지도 뼈대 v5(S3 H4 · 2026-11-15) — 난도대 경계 문항 표시 열 추가 + 트랙 B 가 넣은 평가원 802행(v5-draft-3 · b_kice)에만 값 채움.
--   level_boundary = 오답률이 경계(0.15 · 0.35 · 0.55)에서 ±0.03 이내. 다른 행(트랙 A 적재분) 무변경.
-- 복구 SQL: ALTER TABLE public.csat_skeleton_item_map DROP COLUMN level_boundary;

ALTER TABLE public.csat_skeleton_item_map ADD COLUMN level_boundary boolean;
COMMENT ON COLUMN public.csat_skeleton_item_map.level_boundary IS '난도대 경계(0.15 · 0.35 · 0.55)에서 ±0.03 이내 — 난도대가 한 칸 달라질 수 있는 문항(S3 H4). null = 오답률 없음';
UPDATE public.csat_skeleton_item_map SET level_boundary = (abs(wrong_rate - 0.15) <= 0.03 OR abs(wrong_rate - 0.35) <= 0.03 OR abs(wrong_rate - 0.55) <= 0.03)
 WHERE codebook_rev = 'v5-draft-3' AND source = 'b_kice' AND wrong_rate IS NOT NULL;
