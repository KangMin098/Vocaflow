-- supabase/migrations/_rollback_20261225150100_play_phonics_island_frequent_words.sql   (계획 — 적용 안 함)
-- 복구: 20261225150100_play_phonics_island_frequent_words 가 바꾼 것만 낱말을 적어 되돌린다.
-- 주의: ① 넣은 kid_core 행 6개를 DELETE 한다 — 데이터 삭제라 별도 명시 승인 후에만 실행. ② 되돌리면 섬 3 꾸러미 관문이 다시 막힌다.
DO $$
DECLARE n int;
BEGIN
  -- kid_safe: 적용 전 NULL 이던 32어만 NULL 로.
  UPDATE public.shared_dictionary SET kid_safe = NULL
   WHERE kid_safe = true AND word = ANY(ARRAY['suddenly','horn','crow','feather','pumpkin','firefly','creature','dear','coconut','sparrow','golden','trunk','splash','flap','eagle','ha','bicycle','kitten','bucket','warthog','yard','everywhere','hungry','die','okay','glow','wonderful','carefully','roar','loudly','farmer','giggle']);
  GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'kid_safe -> NULL %', n;
  -- 층: 적용 전 kid_v_level 2 이던 38어를 2 로(evidence 키 제거).
  UPDATE public.dictionary_kid_core
     SET kid_v_level = 2, evidence = nullif(evidence - 'play_phonics_island', '{}'::jsonb)
   WHERE word = ANY(ARRAY['suddenly','anything','himself','horn','finally','crow','feather','firefly','creature','someone','cannot','dear','grandmother','coconut','sparrow','herself','golden','enjoy','trunk','splash','ha','bicycle','favourite','kitten','bucket','warthog','happily','everywhere','hungry','okay','glow','wonderful','carefully','roar','loudly','farmer','giggle','faster']) AND evidence->'play_phonics_island'->>'migration' = '20261225150100';
  GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'level -> 2 %', n;
  -- 넣은 행 6개 삭제(별도 승인 대상).
  DELETE FROM public.dictionary_kid_core
   WHERE word = ANY(ARRAY['pumpkin','feeling','flap','eagle','yard','die']) AND source = 'play_curriculum' AND evidence->>'migration' = '20261225150100';
  GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'deleted %', n;
END $$;
