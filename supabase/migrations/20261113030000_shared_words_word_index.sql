-- supabase/migrations/20261113030000_shared_words_word_index.sql
-- shared_words.word 조회 인덱스 — 사전 동기화(shared_words_authored_sync) 배치가 전체 스캔으로 시간 초과하던 문제. 데이터 변경 없음.
create index if not exists idx_shared_words_word on public.shared_words (word);
