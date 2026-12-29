-- scripts/db/play-island5-words/up.sql
-- Play 문장 섬(섬 5) 낱말 관문 채우기 — 섬 5 꾸러미(sentence-island-release@1) 낱말 175 모두를
--   dictionary_kid_core(kid_v_level=0) 교집합 shared_dictionary.kid_safe=true 로 지나게 한다. 섬 2 · 3 · 4 와 같은 규칙.
--   적용 전 실측(2026-12-27 개발 DB 읽기): 통과 19 · 사전 없음 9 · core 없음 53 · core 층 0 아님 94 · kid_safe NULL 122 · false 0.
-- 1) shared_dictionary 에 없는 9 를 새 행으로(source manual · kid_safe true). 이미 있으면 건드리지 않는다.
-- 2) core 층 0 아님 → 0(evidence.play_sentence_island 에 이전 층) · core 없음 → 0 · source play_curriculum.
-- 3) kid_safe: NULL 인 행만 true · field_provenance.play_island5 에 표시(기존 true/false 는 그대로).
--    판정(에이전트 · 사람 검수 아님): 모두 섬 5 그림책 · 교육과정 · 자주 쓰는 낱말의 기본 뜻. 사람 확인은 PLAY_LATER.
-- 되돌리기: down.sql(층 · kid_safe — 고치기만). 새 사전 9행 · core 새 행 지우기는 down-delete.sql(삭제 — 따로 승인).
DO $island5$
DECLARE
  w text[] := ARRAY['activity','actually','airport','allow','anymore','anywhere','army','bake','beam','beep','bench','block','blow','born','brain','branch','break','buzz','cabbage','cage','calendar','careful','catch','cattle','cave','caw','chameleon','chew','chicks','cinema','colourful','cook','cottage','crayon','dentist','dig','discover','donkey','either','elder','empty','entire','especially','exactly','excitement','fabric','factory','famous','feast','feed','fibre','flag','frighten','frog','frown','fur','gate','gently','germ','granny','grumpy','guava','harvest','haven''t','healthy','help','hide','higher','highest','hike','hole','hotel','itself','juicy','kite','knock','lamb','laugh','laughter','leader','learnt','lie','lightning','listen','lizard','lock','machine','mamma','march','menu','metre','mix','monster','mosquito','museum','mushroom','nearly','neighbour','net','nodded','noisy','object','parrot','path','peanut','pepper','petal','plane','plant','pour','powerful','practise','produce','pull','push','rainbow','rat','raw','realise','receive','rhyme','ribbon','ride','roll','root','rope','sadly','scale','seek','seller','shake','shark','shell','sign','skate','sleepy','slide','smaller','snap','sniff','soap','stand','state','station','steal','suck','swim','target','themselves','thick','thief','thin','thread','throw','thunder','tick','tickle','toilet','tool','triangle','usual','village','wash','wave','we''ll','we''ve','web','whenever','wing','wish','won','woof','worm','write','yourself'];
  passed integer;
BEGIN
  IF cardinality(w) <> 175 THEN RAISE EXCEPTION 'word list size %', cardinality(w); END IF;

  INSERT INTO public.shared_dictionary(word, pos, meaning_ko, source, kid_safe, field_provenance)
  SELECT v.word, v.pos, v.meaning_ko, 'manual', true, jsonb_build_object('play_island5', jsonb_build_object('migration', 'play-island5-words', 'by', 'claude_code_opus_5_5', 'new_row', true))
    FROM (VALUES
      ('chicks', 'noun', '병아리들 (chick 의 복수형)'),
      ('haven''t', 'other', 'have not 의 축약형 — ~하지 않았다'),
      ('higher', 'adjective', '더 높은 (high 의 비교급)'),
      ('highest', 'adjective', '가장 높은 (high 의 최상급)'),
      ('nodded', 'verb', '고개를 끄덕였다 (nod 의 과거형)'),
      ('smaller', 'adjective', '더 작은 (small 의 비교급)'),
      ('we''ll', 'other', 'we will 의 축약형 — 우리는 ~할 것이다'),
      ('we''ve', 'other', 'we have 의 축약형 — 우리는 ~했다'),
      ('won', 'verb', '이겼다 (win 의 과거형)')
    ) AS v(word, pos, meaning_ko)
  ON CONFLICT (word) DO NOTHING;

  UPDATE public.dictionary_kid_core
     SET kid_v_level = 0,
         evidence = coalesce(evidence, '{}'::jsonb) || jsonb_build_object('play_sentence_island', jsonb_build_object('prev_kid_v_level', kid_v_level, 'migration', 'play-island5-words'))
   WHERE word = ANY(w) AND kid_v_level <> 0;

  INSERT INTO public.dictionary_kid_core(word, kid_v_level, source, evidence)
  SELECT x, 0, 'play_curriculum', jsonb_build_object('island', 'sentence-island', 'plan', 'curriculum-plan v2 (kcurr2022) + frequent words', 'migration', 'play-island5-words', 'new_row', true)
    FROM unnest(w) AS x
  ON CONFLICT (word) DO NOTHING;

  UPDATE public.shared_dictionary d
     SET kid_safe = true,
         field_provenance = coalesce(d.field_provenance, '{}'::jsonb) || jsonb_build_object('play_island5', jsonb_build_object('migration', 'play-island5-words', 'by', 'claude_code_opus_5_5', 'kid_safe_was_null', true))
   WHERE d.kid_safe IS NULL AND d.word = ANY(w)
     AND EXISTS (SELECT 1 FROM public.dictionary_kid_core c WHERE c.word = d.word AND c.kid_v_level = 0);

  SELECT count(*) INTO passed FROM unnest(w) AS x
   WHERE EXISTS (SELECT 1 FROM public.dictionary_kid_core c JOIN public.shared_dictionary d ON d.word = c.word WHERE c.word = x AND c.kid_v_level = 0 AND d.kid_safe = true);
  IF passed <> 175 THEN RAISE EXCEPTION 'gate not passed: % of 175', passed; END IF;
END $island5$;
