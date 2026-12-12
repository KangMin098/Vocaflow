-- supabase/migrations/_rollback_20261205130000_s2_readable_level.sql
-- 20261205130000_s2_readable_level 되돌리기 — 새 컬럼·함수·트리거만 지운다. 기존 컬럼·값은 건드리지 않는다.
-- (library_articles.lexical_coverage 는 이 마이그레이션이 더한 것이라 함께 사라진다 — 재계산 가능한 파생값이다.)
drop trigger if exists trg_books_readable_from_v on public.library_books;
drop trigger if exists trg_articles_readable_from_v on public.library_articles;
drop function if exists public.trg_set_readable_from_v();
drop function if exists public.compute_article_coverage_batch(text, uuid, integer);
drop function if exists public.compute_article_coverage(uuid);
drop function if exists public.article_coverage_from_words(text[], integer[]);
drop function if exists public.readable_from_cov(jsonb, numeric);
alter table public.library_books drop column if exists readable_from_v, drop column if exists comfortable_from_v;
alter table public.library_articles drop column if exists readable_from_v, drop column if exists comfortable_from_v, drop column if exists lexical_coverage;
