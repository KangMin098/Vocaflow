-- supabase/migrations/20261225150000_play_phonics_island_words.sql   (계획 — 적용 안 함 · 사용자 승인 전 apply 금지)
-- Play 파닉스 섬(섬 3) 코스 새 낱말 낱말 관문 — 두 AI(ai_review: claude-opus-5-5 · gemini-pro-latest) 가 RUBRIC.md 로 따로 판정해
--   둘 다 kid_safe=yes · level0_ok=yes 인 낱말 185개만 dictionary_kid_core(kid_v_level=0) ∩ shared_dictionary.kid_safe=true 를 통과하게 한다.
--   판정 파일: scratchpad r21/isl3dict/agreement.json (claude.json · gemini/chunk-NN.json). 섬 2 선례 20261213150000 과 같은 방식.
--   적용 전 실측(2026-12-25 SELECT): 층2→0 154 · kid_core 넣기 31 · kid_safe NULL→true 84. 수가 다르면 멈춘다.
-- 복구: _rollback_20261225150000_play_phonics_island_words.sql (넣은 행 DELETE 포함 — 별도 승인)
DO $$
DECLARE
  w text[] := ARRAY['afraid','afternoon','age','airplane','alone','apartment','arrive','autumn','bake','baseball','bath','beach','beef','believe','birth','board','borrow','brave','bright','bring','busy','buy','call','case','cash','catch','center','chair','chance','change','cheap','check','cheese','chicken','child','chocolate','choose','city','class','clean','clear','clever','climb','close','clothes','cloud','collect','come','cook','cool','corner','cover','cream','cross','cry','dark','date','day','deep','draw','drink','drive','dry','earth','evening','fall','far','fast','feel','find','fine','finish','first','floor','flower','fly','football','forest','free','fresh','friend','fruit','game','glad','go','goal','good','grandfather','paint','pants','part','party','pay','phone','pick','place','plan','point','poor','power','pretty','print','push','ready','remember','return','rich','safe','sale','same','sandwich','save','say','school','score','see','send','ship','shirt','shop','short','show','shy','sick','side','sing','skate','skirt','slow','smile','soft','song','sound','south','space','spaghetti','speak','sport','spring','stand','start','stay','stop','store','story','street','strong','study','swim','take','talk','tall','teach','telephone','textbook','thing','think','thirty','ticket','time','tomato','tooth','touch','town','track','travel','try','turn','twenty','use','voice','wait','wake','walk','want','warm','wash','watch','watermelon','way','weather','wedding','wish','write','wrong'];
  lv2 text[] := ARRAY['afraid','afternoon','age','alone','arrive','bake','bath','believe','board','brave','bright','bring','busy','buy','call','case','catch','chair','chance','change','check','chicken','child','choose','city','class','clean','clear','clever','climb','close','clothes','cloud','collect','come','cook','cool','corner','cover','cream','cross','cry','dark','day','deep','draw','drink','drive','dry','earth','evening','fall','far','fast','feel','find','fine','finish','first','floor','flower','fly','forest','free','fresh','friend','fruit','game','go','good','grandfather','paint','pants','part','party','pay','phone','pick','place','plan','point','poor','power','pretty','push','ready','remember','return','rich','safe','same','save','say','school','score','see','send','shirt','shop','short','show','sick','side','sing','skirt','slow','smile','soft','song','sound','space','speak','sport','spring','stand','start','stay','stop','store','story','street','strong','study','swim','take','talk','tall','teach','thing','think','time','tomato','tooth','touch','town','track','travel','try','turn','use','voice','wait','wake','walk','want','warm','wash','watch','watermelon','way','weather','wish','write','wrong'];
  ins text[] := ARRAY['airplane','apartment','autumn','baseball','beach','beef','birth','borrow','cash','center','cheap','cheese','chocolate','date','football','glad','goal','print','sale','sandwich','ship','shy','skate','south','spaghetti','telephone','textbook','thirty','ticket','twenty','wedding'];
  safe_null text[] := ARRAY['afraid','airplane','alone','apartment','arrive','bake','bath','beef','believe','birth','board','borrow','brave','bright','cash','center','chair','change','cheap','check','cheese','chicken','chocolate','choose','clever','climb','cloud','collect','cool','corner','cover','cream','cross','cry','date','deep','dry','fast','fine','finish','flower','fly','football','forest','fresh','fruit','glad','grandfather','pants','party','plan','print','push','return','safe','sandwich','score','ship','shirt','shy','skate','skirt','slow','smile','soft','sound','space','spaghetti','tall','textbook','tomato','tooth','town','track','travel','voice','wake','warm','wash','watermelon','weather','wedding','wish','wrong'];
  n int;
BEGIN
  IF cardinality(w) <> 185 THEN RAISE EXCEPTION 'word list size'; END IF;
  IF (SELECT count(DISTINCT word) FROM public.shared_dictionary WHERE word = ANY(w) AND coalesce(archived, false) = false) <> 185 THEN RAISE EXCEPTION 'every word must exist (not archived) in shared_dictionary'; END IF;
  IF (SELECT count(*) FROM public.dictionary_kid_core WHERE word = ANY(lv2) AND kid_v_level <> 0) <> 154 THEN RAISE EXCEPTION 'kid_core level state changed since plan'; END IF;
  IF (SELECT count(*) FROM public.dictionary_kid_core WHERE word = ANY(ins)) <> 0 THEN RAISE EXCEPTION 'kid_core rows appeared since plan'; END IF;
  IF (SELECT count(*) FROM public.shared_dictionary WHERE word = ANY(safe_null) AND kid_safe IS NULL) <> 84 THEN RAISE EXCEPTION 'kid_safe state changed since plan'; END IF;
  IF (SELECT count(*) FROM public.shared_dictionary WHERE word = ANY(w) AND kid_safe = false) <> 0 THEN RAISE EXCEPTION 'a word is kid_safe=false'; END IF;

  UPDATE public.dictionary_kid_core
     SET kid_v_level = 0,
         evidence = coalesce(evidence, '{}'::jsonb) || jsonb_build_object('play_phonics_island', jsonb_build_object('prev_kid_v_level', kid_v_level, 'migration', '20261225150000', 'review', 'ai_review', 'reviewers', jsonb_build_array('claude-opus-5-5', 'gemini-pro-latest')))
   WHERE word = ANY(lv2) AND kid_v_level <> 0;
  GET DIAGNOSTICS n = ROW_COUNT; IF n <> 154 THEN RAISE EXCEPTION 'level update count %', n; END IF;

  INSERT INTO public.dictionary_kid_core(word, kid_v_level, source, evidence)
  SELECT x, 0, 'play_curriculum', jsonb_build_object('island', 'phonics-island', 'plan', 'phonics-island.ts cbd899a9 + curriculum-plan.ts 555039a5', 'migration', '20261225150000', 'review', 'ai_review', 'reviewers', jsonb_build_array('claude-opus-5-5', 'gemini-pro-latest'))
    FROM unnest(ins) AS x
  ON CONFLICT (word) DO NOTHING;
  GET DIAGNOSTICS n = ROW_COUNT; IF n <> 31 THEN RAISE EXCEPTION 'insert count %', n; END IF;

  UPDATE public.shared_dictionary SET kid_safe = true
   WHERE kid_safe IS NULL AND word = ANY(safe_null);
  GET DIAGNOSTICS n = ROW_COUNT; IF n <> 84 THEN RAISE EXCEPTION 'kid_safe update count %', n; END IF;
END $$;
