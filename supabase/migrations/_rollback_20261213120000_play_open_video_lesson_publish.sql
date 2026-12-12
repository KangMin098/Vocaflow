-- supabase/migrations/_rollback_20261213120000_play_open_video_lesson_publish.sql
-- 복구: 발행 함수만 제거(표·행은 그대로). 되돌린 뒤에는 lesson-server.ts 의 publishLesson 도 이전 커밋으로 되돌린다.
DROP FUNCTION IF EXISTS public.play_open_video_lesson_publish(uuid, uuid, timestamptz, text);
