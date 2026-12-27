-- scripts/db/play-island3-words/down-delete.sql
-- 삭제 — 따로 명시 승인이 있어야만 적용한다(상시 승인 밖). up.sql 이 새로 넣은 사전 18행과 core 행(source play_curriculum · migration play-island3-words)을 지운다.
-- 먼저 down.sql 을 적용한다.
DELETE FROM public.dictionary_kid_core WHERE source = 'play_curriculum' AND evidence->>'migration' = 'play-island3-words';
DELETE FROM public.shared_dictionary WHERE source = 'manual' AND field_provenance ? 'play_island3';
