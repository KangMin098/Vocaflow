-- scripts/db/play-island3-words/up.sql
-- Play 파닉스 섬(섬 3) 낱말 관문 채우기 — 섬 3 꾸러미 낱말 389 가운데 관문을 못 지나는 113 을
--   dictionary_kid_core(kid_v_level=0) 교집합 shared_dictionary.kid_safe=true 로 지나게 한다. 섬 2(20261213150000)와 같은 규칙.
--   적용 전 실측(2026-12-27 개발 DB 읽기): 사전 없음 18(축약형 · 목적격 대명사 · mr) · core 없음 36 · core 층2 63 · kid_safe NULL 55 · true 40 · false 0.
-- 1) shared_dictionary 에 없는 18 을 새 행으로(source manual · kid_safe true). 이미 있으면 건드리지 않는다.
-- 2) core 층2 → 0(source 그대로 · evidence 에 이전 층) · core 없음 → 0 · source play_curriculum.
-- 3) kid_safe: 113 가운데 NULL 인 행만 true(기존 true/false 는 그대로).
--    판정(에이전트 · 사람 검수 아님): 113 모두 2022 교육과정 낱말 · 자주 쓰는 낱말 · 그림책 기본 낱말. 기본 뜻만 쓴다(fool 바보 · scold 꾸짖다 는 이야기 속 뜻).
-- 되돌리기: down.sql(층 · kid_safe 되돌리기 — 고치기만). 새로 넣은 사전 18행 · core 행 지우기는 down-delete.sql(삭제 — 따로 승인).
DO $island3$
DECLARE
  w text[] := ARRAY['angry','anything','aren''t','base','beautiful','best','better','bicycle','bigger','birthday','bucket','butterfly','can''t','cannot','carefully','coconut','college','colour','company','compute','congratulate','couldn''t','course','creature','crocodile','crow','customer','dear','decide','didn''t','different','doesn''t','don''t','eagle','enjoy','everyone','everything','everywhere','fail','farmer','faster','favourite','feather','feeling','finally','firefly','flap','fool','form','future','giggle','glow','goat','golden','grandma','grandmother','grandpa','ha','happily','hen','herself','him','himself','horn','hungry','i''ll','i''m','i''ve','kitten','later','lay','loudly','ma','mama','mango','me','mistake','more','most','mr','oh','okay','outside','papa','pumpkin','quickly','really','roar','scold','snail','someone','something','sometimes','sparrow','special','splash','staff','suddenly','teacher','them','these','thirst','those','through','tortoise','trunk','turtle','us','warthog','won''t','wonderful','yard','you''re'];
  passed integer;
BEGIN
  IF cardinality(w) <> 113 THEN RAISE EXCEPTION 'word list size %', cardinality(w); END IF;

  INSERT INTO public.shared_dictionary(word, pos, meaning_ko, source, kid_safe, field_provenance)
  SELECT v.word, v.pos, v.meaning_ko, 'manual', true, jsonb_build_object('play_island3', jsonb_build_object('migration', 'play-island3-words', 'by', 'claude_code_opus_5'))
    FROM (VALUES
      ('aren''t', 'other', 'are not 의 축약형 — ~이 아니다'),
      ('can''t', 'other', 'cannot 의 축약형 — ~할 수 없다'),
      ('couldn''t', 'other', 'could not 의 축약형 — ~할 수 없었다'),
      ('didn''t', 'other', 'did not 의 축약형 — ~하지 않았다'),
      ('doesn''t', 'other', 'does not 의 축약형 — ~하지 않는다'),
      ('don''t', 'other', 'do not 의 축약형 — ~하지 않는다'),
      ('i''ll', 'other', 'I will 의 축약형 — 나는 ~할 것이다'),
      ('i''m', 'other', 'I am 의 축약형 — 나는 ~이다'),
      ('i''ve', 'other', 'I have 의 축약형 — 나는 ~했다, 나는 ~을 가지고 있다'),
      ('won''t', 'other', 'will not 의 축약형 — ~하지 않을 것이다'),
      ('you''re', 'other', 'you are 의 축약형 — 너는 ~이다'),
      ('me', 'pronoun', '나를, 나에게'),
      ('him', 'pronoun', '그를, 그에게'),
      ('them', 'pronoun', '그들을, 그것들을'),
      ('us', 'pronoun', '우리를, 우리에게'),
      ('these', 'determiner', '이것들, 이 ~들'),
      ('those', 'determiner', '저것들, 저 ~들'),
      ('mr', 'noun', '~씨, ~님 (남성 경칭)')
    ) AS v(word, pos, meaning_ko)
  ON CONFLICT (word) DO NOTHING;

  UPDATE public.dictionary_kid_core
     SET kid_v_level = 0,
         evidence = coalesce(evidence, '{}'::jsonb) || jsonb_build_object('play_phonics_island', jsonb_build_object('prev_kid_v_level', kid_v_level, 'migration', 'play-island3-words'))
   WHERE word = ANY(w) AND kid_v_level <> 0;

  INSERT INTO public.dictionary_kid_core(word, kid_v_level, source, evidence)
  SELECT x, 0, 'play_curriculum', jsonb_build_object('island', 'phonics-island', 'plan', 'curriculum-plan v2 (kcurr2022) + frequent words', 'migration', 'play-island3-words')
    FROM unnest(w) AS x
  ON CONFLICT (word) DO NOTHING;

  UPDATE public.shared_dictionary d SET kid_safe = true
   WHERE d.kid_safe IS NULL AND d.word = ANY(w)
     AND EXISTS (SELECT 1 FROM public.dictionary_kid_core c WHERE c.word = d.word AND c.kid_v_level = 0);

  SELECT count(*) INTO passed FROM unnest(w) AS x
   WHERE EXISTS (SELECT 1 FROM public.dictionary_kid_core c JOIN public.shared_dictionary d ON d.word = c.word WHERE c.word = x AND c.kid_v_level = 0 AND d.kid_safe = true);
  IF passed <> 113 THEN RAISE EXCEPTION 'gate not passed: % of 113', passed; END IF;
END $island3$;
