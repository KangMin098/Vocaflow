-- supabase/migrations/_rollback_20261209090000_play_book_editions.sql
-- 되돌리기 — 판·꾸러미 행이 지워진다(데이터 삭제). 실행 전 별도 사용자 승인 필요.
DROP FUNCTION IF EXISTS public.play_book_bundle_review(uuid,uuid,integer,text,text);
DROP FUNCTION IF EXISTS public.play_book_bundle_save(uuid,uuid,uuid,integer,jsonb,text,boolean);
DROP FUNCTION IF EXISTS public.play_book_edition_review(uuid,uuid,text,text);
DROP FUNCTION IF EXISTS public.play_book_edition_submit(uuid,uuid,text,text,jsonb,text);
DROP FUNCTION IF EXISTS public.play_book_adaptable(uuid);
DROP TABLE IF EXISTS public.play_book_bundles;
DROP TABLE IF EXISTS public.play_book_editions;
