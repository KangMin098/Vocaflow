-- supabase/migrations/_rollback_20261217020000_store_content_chunk_wordless.sql
-- 복구: 2인자 오버로드 제거(함수 정의만 — 데이터 삭제 없음). 1인자 store_content_chunk(text) 는 영향 없음.
DROP FUNCTION IF EXISTS public.store_content_chunk(text, boolean);
