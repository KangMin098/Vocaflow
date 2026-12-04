-- supabase/migrations/20261204130000_lcp_new_sources_check.sql
-- LCP 소싱 신규 그림책 소스(Global Digital Library · Book Dash · Bloom Library)를 적재할 수 있게
-- library_seed_catalog · library_books 의 source CHECK 에 'gdl' · 'book_dash' · 'bloom' 을 더한다.
-- 기존 값은 2026-12-04 개발 DB pg_get_constraintdef 그대로 — 값을 더하기만 한다(데이터 변경·삭제 없음).
-- 사전 확인(2026-12-04): 새 목록 밖 source 행 0(두 표). 짧은 ACCESS EXCLUSIVE 잠금.
-- 초안: docs/proposals/lcp-sourcing-p2-new-sources.sql (복구 SQL 은 그 파일 맨 아래).

begin;

alter table public.library_seed_catalog drop constraint library_seed_catalog_source_check;
alter table public.library_seed_catalog add constraint library_seed_catalog_source_check
  check (source = any (array[
    'gutenberg', 'standard_ebooks', 'wikibooks', 'librivox', 'openstax', 'simple_wikipedia',
    'lit2go', 'storyweaver', 'pressbooks',
    'gdl', 'book_dash', 'bloom'
  ]::text[]));

alter table public.library_books drop constraint library_books_source_check;
alter table public.library_books add constraint library_books_source_check
  check (source = any (array[
    'gutenberg', 'standard_ebooks', 'wikisource', 'wikibooks', 'simple_wikipedia', 'openstax',
    'open_library', 'hathitrust', 'voa_learning', 'librivox', 'lit2go', 'storyweaver', 'pressbooks', 'manual',
    'gdl', 'book_dash', 'bloom'
  ]::text[]));

commit;
