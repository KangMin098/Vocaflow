-- supabase/migrations/20261204180000_lcp_remove_lit2go_source.sql
-- Lit2Go 소스 제거(사이트 500 지속, 2026-12-04 사용자 결정 — inbox ⑤).
-- 적용 전 실측: library_books lit2go 0권 · library_articles 0행 · library_source_catalogs 0행 ·
-- library_seed_catalog 1행(id c4d6643c-94e8-4ac3-baf7-fa6992180c0e · lit2go:21 · The Adventures of Huckleberry Finn · 미적재).
-- 되돌리기: CHECK 에 'lit2go' 를 다시 넣는다(20261204130000 의 목록). 삭제한 1행은 진행 기록에 내용이 남아 있다.

delete from public.library_seed_catalog where source = 'lit2go';

alter table public.library_seed_catalog drop constraint library_seed_catalog_source_check;
alter table public.library_seed_catalog add constraint library_seed_catalog_source_check
  check (source = any (array['gutenberg','standard_ebooks','wikibooks','librivox','openstax','simple_wikipedia',
                             'storyweaver','pressbooks','gdl','book_dash','bloom']::text[]));

alter table public.library_books drop constraint library_books_source_check;
alter table public.library_books add constraint library_books_source_check
  check (source = any (array['gutenberg','standard_ebooks','wikisource','wikibooks','simple_wikipedia','openstax',
                             'open_library','hathitrust','voa_learning','librivox','storyweaver','pressbooks','manual',
                             'gdl','book_dash','bloom']::text[]));
