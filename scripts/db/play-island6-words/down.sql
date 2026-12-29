-- scripts/db/play-island6-words/down.sql
-- up.sql 되돌리기(고치기만 · 삭제 없음): 이 이주가 표시한 행만.
UPDATE public.dictionary_kid_core
   SET kid_v_level = (evidence->'play_story_island'->>'prev_kid_v_level')::integer,
       evidence = evidence - 'play_story_island'
 WHERE evidence->'play_story_island'->>'migration' = 'play-island6-words';
UPDATE public.shared_dictionary
   SET kid_safe = NULL,
       field_provenance = field_provenance - 'play_island6'
 WHERE field_provenance->'play_island6'->>'migration' = 'play-island6-words'
   AND field_provenance->'play_island6'->>'kid_safe_was_null' = 'true';
