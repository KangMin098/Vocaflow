-- supabase/migrations/_rollback_20261213090000_play_open_video_lessons.sql
-- 복구: play_open_video_lessons 표 제거(DROP — 수업 행이 있으면 별도 명시 승인 후에만 실행).
-- video 버킷의 play-open/ 객체는 별도로 비운다(공식 원본에서 다시 받을 수 있는 파생물).
DROP TABLE IF EXISTS public.play_open_video_lessons;
