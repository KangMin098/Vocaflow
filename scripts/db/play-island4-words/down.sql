-- scripts/db/play-island4-words/down.sql
-- up.sql 되돌리기(고치기만 · 삭제 없음): 이 이주가 표시한 행만.
UPDATE public.dictionary_kid_core
   SET kid_v_level = (evidence->'play_word_island'->>'prev_kid_v_level')::integer,
       evidence = evidence - 'play_word_island'
 WHERE evidence->'play_word_island'->>'migration' = 'play-island4-words';
UPDATE public.shared_dictionary
   SET kid_safe = NULL,
       field_provenance = field_provenance - 'play_island4'
 WHERE field_provenance->'play_island4'->>'migration' = 'play-island4-words'
   AND field_provenance->'play_island4'->>'kid_safe_was_null' = 'true';
