-- scripts/db/play-island4-words/down-delete.sql
-- 삭제 — 따로 승인. up.sql 이 새로 넣은 core 행 · 사전 행만 지운다.
DELETE FROM public.dictionary_kid_core WHERE source = 'play_curriculum' AND evidence->>'migration' = 'play-island4-words' AND evidence->>'new_row' = 'true';
DELETE FROM public.shared_dictionary WHERE field_provenance->'play_island4'->>'migration' = 'play-island4-words' AND field_provenance->'play_island4'->>'new_row' = 'true';
