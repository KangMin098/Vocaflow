-- scripts/db/play-island3-words/down.sql
-- up.sql 의 고치기만 되돌린다(삭제 없음): 층2 였던 core 를 이전 층으로 · up 이 true 로 바꾼 kid_safe 를 NULL 로.
-- up 이 새로 넣은 사전 18행 · core 행은 그대로 둔다 — 지우려면 down-delete.sql(삭제 — 따로 승인).
-- kid_safe 를 되돌릴 대상: up 이 NULL 에서 바꾼 55 낱말(적용 전 실측 목록). 새 사전 18행은 처음부터 true 로 넣었으므로 여기서 건드리지 않는다.
DO $island3_down$
BEGIN
  UPDATE public.dictionary_kid_core
     SET kid_v_level = (evidence->'play_phonics_island'->>'prev_kid_v_level')::smallint,
         evidence = evidence - 'play_phonics_island'
   WHERE evidence->'play_phonics_island'->>'migration' = 'play-island3-words' AND evidence->'play_phonics_island' ? 'prev_kid_v_level';
  -- 같은 키를 20261225150000(193행)도 쓴다 — migration 값으로 이 묶음 몫(77행)만 고른다.

  UPDATE public.shared_dictionary SET kid_safe = NULL
   WHERE kid_safe = true AND word = ANY(ARRAY['base','bicycle','bucket','butterfly','carefully','coconut','compute','congratulate','creature','crocodile','crow','customer','dear','decide','eagle','everywhere','fail','farmer','feather','firefly','flap','fool','form','giggle','glow','goat','golden','grandma','grandpa','ha','hen','horn','hungry','kitten','lay','loudly','ma','mama','mango','okay','papa','pumpkin','roar','scold','snail','sparrow','splash','suddenly','thirst','tortoise','trunk','turtle','warthog','wonderful','yard']);
END $island3_down$;
