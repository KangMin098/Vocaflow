-- supabase/migrations/20261225150100_play_phonics_island_frequent_words.sql   (계획 — 적용 안 함 · 사용자 승인 전 apply 금지)
-- Play 파닉스 섬(섬 3) 자주 쓰는 낱말(코드에 넣은 뒤 적용) 낱말 관문 — 두 AI(ai_review: claude-opus-5-5 · gemini-pro-latest) 가 RUBRIC.md 로 따로 판정해
--   둘 다 kid_safe=yes · level0_ok=yes 인 낱말 44개만 dictionary_kid_core(kid_v_level=0) ∩ shared_dictionary.kid_safe=true 를 통과하게 한다.
--   판정 파일: scratchpad r21/isl3dict/agreement.json (claude.json · gemini/chunk-NN.json). 섬 2 선례 20261213150000 과 같은 방식.
--   적용 전 실측(2026-12-25 SELECT): 층2→0 38 · kid_core 넣기 6 · kid_safe NULL→true 32. 수가 다르면 멈춘다.
-- 복구: _rollback_20261225150100_play_phonics_island_frequent_words.sql (넣은 행 DELETE 포함 — 별도 승인)
DO $$
DECLARE
  w text[] := ARRAY['suddenly','anything','himself','horn','finally','crow','feather','pumpkin','firefly','creature','feeling','someone','cannot','dear','grandmother','coconut','sparrow','herself','golden','enjoy','trunk','splash','flap','eagle','ha','bicycle','favourite','kitten','bucket','warthog','yard','happily','everywhere','hungry','die','okay','glow','wonderful','carefully','roar','loudly','farmer','giggle','faster'];
  lv2 text[] := ARRAY['suddenly','anything','himself','horn','finally','crow','feather','firefly','creature','someone','cannot','dear','grandmother','coconut','sparrow','herself','golden','enjoy','trunk','splash','ha','bicycle','favourite','kitten','bucket','warthog','happily','everywhere','hungry','okay','glow','wonderful','carefully','roar','loudly','farmer','giggle','faster'];
  ins text[] := ARRAY['pumpkin','feeling','flap','eagle','yard','die'];
  safe_null text[] := ARRAY['suddenly','horn','crow','feather','pumpkin','firefly','creature','dear','coconut','sparrow','golden','trunk','splash','flap','eagle','ha','bicycle','kitten','bucket','warthog','yard','everywhere','hungry','die','okay','glow','wonderful','carefully','roar','loudly','farmer','giggle'];
  n int;
BEGIN
  IF cardinality(w) <> 44 THEN RAISE EXCEPTION 'word list size'; END IF;
  IF (SELECT count(DISTINCT word) FROM public.shared_dictionary WHERE word = ANY(w) AND coalesce(archived, false) = false) <> 44 THEN RAISE EXCEPTION 'every word must exist (not archived) in shared_dictionary'; END IF;
  IF (SELECT count(*) FROM public.dictionary_kid_core WHERE word = ANY(lv2) AND kid_v_level <> 0) <> 38 THEN RAISE EXCEPTION 'kid_core level state changed since plan'; END IF;
  IF (SELECT count(*) FROM public.dictionary_kid_core WHERE word = ANY(ins)) <> 0 THEN RAISE EXCEPTION 'kid_core rows appeared since plan'; END IF;
  IF (SELECT count(*) FROM public.shared_dictionary WHERE word = ANY(safe_null) AND kid_safe IS NULL) <> 32 THEN RAISE EXCEPTION 'kid_safe state changed since plan'; END IF;
  IF (SELECT count(*) FROM public.shared_dictionary WHERE word = ANY(w) AND kid_safe = false) <> 0 THEN RAISE EXCEPTION 'a word is kid_safe=false'; END IF;

  UPDATE public.dictionary_kid_core
     SET kid_v_level = 0,
         evidence = coalesce(evidence, '{}'::jsonb) || jsonb_build_object('play_phonics_island', jsonb_build_object('prev_kid_v_level', kid_v_level, 'migration', '20261225150100', 'review', 'ai_review', 'reviewers', jsonb_build_array('claude-opus-5-5', 'gemini-pro-latest')))
   WHERE word = ANY(lv2) AND kid_v_level <> 0;
  GET DIAGNOSTICS n = ROW_COUNT; IF n <> 38 THEN RAISE EXCEPTION 'level update count %', n; END IF;

  INSERT INTO public.dictionary_kid_core(word, kid_v_level, source, evidence)
  SELECT x, 0, 'play_curriculum', jsonb_build_object('island', 'phonics-island', 'plan', 'phonics-island.ts cbd899a9 + curriculum-plan.ts 555039a5', 'migration', '20261225150100', 'review', 'ai_review', 'reviewers', jsonb_build_array('claude-opus-5-5', 'gemini-pro-latest'))
    FROM unnest(ins) AS x
  ON CONFLICT (word) DO NOTHING;
  GET DIAGNOSTICS n = ROW_COUNT; IF n <> 6 THEN RAISE EXCEPTION 'insert count %', n; END IF;

  UPDATE public.shared_dictionary SET kid_safe = true
   WHERE kid_safe IS NULL AND word = ANY(safe_null);
  GET DIAGNOSTICS n = ROW_COUNT; IF n <> 32 THEN RAISE EXCEPTION 'kid_safe update count %', n; END IF;
END $$;
