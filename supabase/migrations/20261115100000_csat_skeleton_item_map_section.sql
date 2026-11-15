-- supabase/migrations/20261115100000_csat_skeleton_item_map_section.sql
--
-- 학습지도 뼈대 v5(S3 H2 · 2026-11-15) — 대응표가 듣기 문항도 받게 한다.
--   section 열 추가(reading | listening · 기존 행은 reading) + item_id 의 csat_items 외래 키 해제(듣기 문항은 csat_listening_items 에 있다 — 두 표로 갈려 외래 키를 걸 수 없다).
--   기존 행 값 무변경.
-- 복구 SQL(듣기 행이 없을 때만 외래 키를 다시 걸 수 있다):
--   DELETE FROM public.csat_skeleton_item_map WHERE section = 'listening';
--   ALTER TABLE public.csat_skeleton_item_map ADD CONSTRAINT csat_skeleton_item_map_item_id_fkey FOREIGN KEY (item_id) REFERENCES public.csat_items(id) ON DELETE CASCADE;
--   ALTER TABLE public.csat_skeleton_item_map DROP COLUMN section;

ALTER TABLE public.csat_skeleton_item_map ADD COLUMN section text NOT NULL DEFAULT 'reading' CHECK (section IN ('reading', 'listening'));
ALTER TABLE public.csat_skeleton_item_map DROP CONSTRAINT csat_skeleton_item_map_item_id_fkey;
COMMENT ON COLUMN public.csat_skeleton_item_map.item_id IS '<exam_id>#<no>. section = reading 이면 csat_items.id, listening 이면 csat_listening_items.item_id(외래 키는 두 표로 갈려 걸지 않는다 — 적재 쪽이 존재를 확인)';
