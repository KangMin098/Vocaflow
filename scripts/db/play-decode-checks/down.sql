-- scripts/db/play-decode-checks/down.sql
-- up.sql 되돌리기. **DROP TABLE 은 쌓인 10.4 확인 기록을 지운다 — 데이터 삭제라 따로 명시 승인.**
-- 앱에는 아직 이 표에 쓰는 길이 없다 — 지금처럼 기기 기록만으로 돈다.
BEGIN;

DROP FUNCTION IF EXISTS public.play_decode_check_mark_read(uuid, uuid, integer, jsonb);
DROP FUNCTION IF EXISTS public.play_decode_check_issue(uuid, uuid, integer, jsonb, jsonb);
DROP FUNCTION IF EXISTS public.play_decode_check_write(uuid, uuid, integer, date, jsonb, jsonb, integer, jsonb, integer);
DROP TABLE IF EXISTS public.play_decode_check_issues;
DROP TABLE IF EXISTS public.play_decode_checks;

COMMIT;
