-- docs/proposals/lcp-sourcing-p2-new-sources.sql
-- 초안 — 적용하지 않았다. 사용자 승인 대상(AGENTS.md: 마이그레이션 자동 적용 금지).
--
-- 목적: 소싱 신규 소스(Global Digital Library · Book Dash · Bloom Library)를 library_seed_catalog ·
--       library_books 에 적재할 수 있게 source CHECK 제약에 'gdl' · 'book_dash' · 'bloom' 을 더한다.
-- 현재 값: 2026-12-04 개발 DB(jajenrevcbmrpaliomxv) pg_get_constraintdef 조회 결과를 그대로 옮기고 셋만 추가.
-- 영향: 제약 확장만 — 기존 행 검사 통과(값을 더하기만 함), 데이터 변경·삭제 없음. 짧은 ACCESS EXCLUSIVE 잠금.
-- 적용 후 코드: apps/web/src/lib/library/sourcing/committable.ts 의 SEED_CATALOG_SOURCES ·
--   LIBRARY_BOOKS_SOURCES 에 같은 셋을 더해야 commit 이 받는다. 그리고 LCP 적재기(packages/library-pipeline
--   ingest)에 세 소스 ingester 가 있어야 process 가 돈다 — 아직 없다(plan 까지만 동작).
-- 복구 SQL: 맨 아래.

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

-- ── 복구(rollback) — 세 소스 행이 이미 들어갔다면 먼저 처리해야 제약이 다시 걸린다 ──
-- begin;
-- alter table public.library_seed_catalog drop constraint library_seed_catalog_source_check;
-- alter table public.library_seed_catalog add constraint library_seed_catalog_source_check
--   check (source = any (array['gutenberg','standard_ebooks','wikibooks','librivox','openstax','simple_wikipedia','lit2go','storyweaver','pressbooks']::text[]));
-- alter table public.library_books drop constraint library_books_source_check;
-- alter table public.library_books add constraint library_books_source_check
--   check (source = any (array['gutenberg','standard_ebooks','wikisource','wikibooks','simple_wikipedia','openstax','open_library','hathitrust','voa_learning','librivox','lit2go','storyweaver','pressbooks','manual']::text[]));
-- commit;
