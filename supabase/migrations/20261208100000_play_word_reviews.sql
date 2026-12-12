-- supabase/migrations/20261208100000_play_word_reviews.sql
-- Exact SQL/SHA approval required before applying to development DB.
-- AI review: docs/curriculum/KID_SAFE_CRITERIA.md sections 1, 3, 4.
-- Ordinary objects, foods, animals, family, body, feelings, movement and contrasts.
-- Only unclassified V0 core rows change; previous true/false decisions survive.
-- Recovery: disable PLAY_BUNDLES_ENABLED; retain decisions and learning receipts.
DO $$
DECLARE reviewed text[] := ARRAY[
 'bag','bed','box','bread','cake','car','door','tree','milk','rice','water','horse','mouse','shoe','hand','foot',
 'ear','eye','head','mouth','hair','arm','leg','baby','mom','dad','brother','sister','family','happy','sad','sleep',
 'run','sit','eat','up','down','big','small','hot','cold'
];
BEGIN
 IF (SELECT count(DISTINCT c.word) FROM public.dictionary_kid_core c JOIN public.shared_dictionary d USING(word) WHERE c.kid_v_level=0 AND c.word=ANY(reviewed))<>cardinality(reviewed) THEN RAISE EXCEPTION 'All reviewed words must already belong to V0 core and shared dictionary'; END IF;
 UPDATE public.shared_dictionary d SET kid_safe=true WHERE d.kid_safe IS NULL AND d.word=ANY(reviewed) AND EXISTS(SELECT 1 FROM public.dictionary_kid_core c WHERE c.word=d.word AND c.kid_v_level=0);
END $$;
