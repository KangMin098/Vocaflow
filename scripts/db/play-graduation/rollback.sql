-- scripts/db/play-graduation/rollback.sql
-- apply.sql 되돌리기. 표에 실제 시도가 쌓인 뒤라면 데이터 삭제이므로 별도 명시 승인이 필요하다.
DROP TABLE IF EXISTS public.play_graduation_attempts;
