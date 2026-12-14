-- scripts/db/play-motto/rollback.sql
-- 20261214120000_play_motto_reads_confirmations 되돌리기. ⚠ 두 표의 기록(오늘의 책 읽기·보호자 확인)이 함께 삭제된다 — DROP 은 별도 명시 승인 대상.
DROP TABLE IF EXISTS public.play_output_confirmations;
DROP TABLE IF EXISTS public.play_book_reads;
