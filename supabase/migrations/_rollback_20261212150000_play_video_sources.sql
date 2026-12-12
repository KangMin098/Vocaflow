-- supabase/migrations/_rollback_20261212150000_play_video_sources.sql
-- 복구: play_video_sources 표 제거(DROP — 후보 행이 있으면 별도 명시 승인 후에만 실행).
DROP TABLE IF EXISTS public.play_video_sources;
