-- supabase/migrations/20261113080000_shared_word_sets_book_id_index.sql
-- 도서 단어장 조회(curation_query->>'book_id') 식 인덱스 — 냉캐시에서 6,754행을 걸러 내던 2.4초 조회 제거(J02 실측 2026-11-13). 데이터 변경 없음.
create index if not exists idx_shared_word_sets_book_id on public.shared_word_sets ((curation_query->>'book_id')) where category = 'library_book';
