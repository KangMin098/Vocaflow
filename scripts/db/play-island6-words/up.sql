-- scripts/db/play-island6-words/up.sql
-- Play 이야기 섬(섬 6) 낱말 관문 채우기 — 섬 6 꾸러미(story-island-release@1) 낱말 140 모두를
--   dictionary_kid_core(kid_v_level=0) 교집합 shared_dictionary.kid_safe=true 로 지나게 한다. 섬 2 ~ 5 와 같은 규칙.
--   적용 전 실측(2026-12-27 개발 DB 읽기): 통과 30 · 사전 없음 0 · core 없음 49 · core 층 0 아님 61 · kid_safe NULL 110 · false 0.
-- 1) shared_dictionary 에 없는 낱말 없음 — 새 행을 넣지 않는다.
-- 2) core 층 0 아님 → 0(evidence.play_story_island 에 이전 층) · core 없음 → 0 · source play_curriculum.
-- 3) kid_safe: NULL 인 행만 true · field_provenance.play_island6 에 표시(기존 true/false 는 그대로).
--    판정(에이전트 · 사람 검수 아님): 모두 섬 6 그림책 · 교육과정 · 자주 쓰는 낱말의 기본 뜻. 사람 확인은 PLAY_LATER.
-- 되돌리기: down.sql(층 · kid_safe — 고치기만). core 새 행 지우기는 down-delete.sql(삭제 — 따로 승인).
DO $island6$
DECLARE
  w text[] := ARRAY['airport','alarm','ambulance','ant','asleep','bacon','balance','bark','battery','bench','bend','bin','bite','bloom','boil','boot','bounce','bow','brain','bunch','bush','captain','carpet','catch','chase','chat','chest','chip','choose','cliff','clip','cotton','cough','crack','crisp','crowd','dentist','desert','dig','disc','dive','drag','dust','engine','exit','flag','float','fog','fold','fry','fur','furniture','glue','golf','grab','hide','highway','hotel','hug','huge','iron','label','laboratory','lane','leap','lift','log','measure','melt','mud','nail','narrow','nest','net','oak','ocean','office','oven','pattern','pepper','pile','pin','pipe','plane','pole','pork','port','powder','press','prize','pump','push','sauce','scratch','sew','shade','shadow','sheet','shine','shop','shore','shut','sign','slip','smooth','soil','station','steam','stick','stir','stomach','stream','stretch','supper','swallow','swing','switch','tank','tap','theater','think','tin','tiny','toilet','touch','triangle','twin','twist','valley','wash','watch','wave','weigh','whisper','whistle','wide','wing','wire','wool','wrap'];
  passed integer;
BEGIN
  IF cardinality(w) <> 140 THEN RAISE EXCEPTION 'word list size %', cardinality(w); END IF;

  UPDATE public.dictionary_kid_core
     SET kid_v_level = 0,
         evidence = coalesce(evidence, '{}'::jsonb) || jsonb_build_object('play_story_island', jsonb_build_object('prev_kid_v_level', kid_v_level, 'migration', 'play-island6-words'))
   WHERE word = ANY(w) AND kid_v_level <> 0;

  INSERT INTO public.dictionary_kid_core(word, kid_v_level, source, evidence)
  SELECT x, 0, 'play_curriculum', jsonb_build_object('island', 'story-island', 'plan', 'curriculum-plan v2 (kcurr2022) + frequent words', 'migration', 'play-island6-words', 'new_row', true)
    FROM unnest(w) AS x
  ON CONFLICT (word) DO NOTHING;

  UPDATE public.shared_dictionary d
     SET kid_safe = true,
         field_provenance = coalesce(d.field_provenance, '{}'::jsonb) || jsonb_build_object('play_island6', jsonb_build_object('migration', 'play-island6-words', 'by', 'claude_code_opus_5_5', 'kid_safe_was_null', true))
   WHERE d.kid_safe IS NULL AND d.word = ANY(w)
     AND EXISTS (SELECT 1 FROM public.dictionary_kid_core c WHERE c.word = d.word AND c.kid_v_level = 0);

  SELECT count(*) INTO passed FROM unnest(w) AS x
   WHERE EXISTS (SELECT 1 FROM public.dictionary_kid_core c JOIN public.shared_dictionary d ON d.word = c.word WHERE c.word = x AND c.kid_v_level = 0 AND d.kid_safe = true);
  IF passed <> 140 THEN RAISE EXCEPTION 'gate not passed: % of 140', passed; END IF;
END $island6$;
