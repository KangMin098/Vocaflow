-- supabase/migrations/_rollback_20261121160000_book_lineart_specs.sql
-- 20261121160000_book_lineart_specs 되돌리기 — 표와 시드 스펙이 함께 사라진다(스펙 원본은 packages/lineart/specs/ 에 남는다).
drop table if exists public.book_lineart_specs;
