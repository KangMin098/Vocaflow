-- scripts/db/play-method-round2/b-book-read-rpc.down.sql
-- b-book-read-rpc.up.sql 되돌리기(승인 대기 · 적용하지 않음). 데이터를 지우지 않는다 — RPC 로 쓴 행은 그대로 남는다.
-- 보호자 직접 INSERT 를 1차(20261221100000) 이전과 같은 상태로 되돌린다.
BEGIN;

GRANT INSERT ON public.play_book_reads TO authenticated;
DROP POLICY IF EXISTS play_book_reads_create ON public.play_book_reads;
CREATE POLICY play_book_reads_create ON public.play_book_reads FOR INSERT TO authenticated
  WITH CHECK (guardian_id = (SELECT auth.uid()));

DROP FUNCTION IF EXISTS public.play_record_book_read(uuid, uuid, text, text, text, jsonb, jsonb, numeric);

COMMIT;
