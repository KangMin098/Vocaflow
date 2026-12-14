-- scripts/db/play-confirm-course/rollback.sql
-- 되돌리기: 두 열을 지운다(그 열에 쌓인 코스 정보가 사라진다 — 열 DROP 이라 별도 명시 승인 필요).
ALTER TABLE public.play_output_confirmations
  DROP CONSTRAINT IF EXISTS play_output_confirmations_course_pair,
  DROP COLUMN IF EXISTS revision,
  DROP COLUMN IF EXISTS course_id;
