-- supabase/migrations/20261225150000_play_phonics_island_words.sql   (계획 — 적용 안 함 · 사용자 승인 전 apply 금지)
-- r23 판: r21 판(sha 38c8b2e1… · 185어 · 적용 안 됨)을 대신한다. r21 판은 적용하지 않는다(둘 다 적용하려 해도 앞 검사에서 멈춘다).
-- Play 파닉스 섬(섬 3) 코스 새 낱말 낱말 관문 — 두 AI(ai_review: claude-opus-5-5 · gemini) 가 RUBRIC.md 로 따로 판정해
--   둘 다 kid_safe=yes · level0_ok=yes 인 낱말 235개만 dictionary_kid_core(kid_v_level=0) ∩ shared_dictionary.kid_safe=true 를 통과하게 한다.
--   Gemini: r21 199어 gemini-pro-latest(응답 gemini-3.1-pro-preview) · r23 50어 gemini-3.5-flash(응답 gemini-3.6-flash).
--   판정 파일: admin reviews/r21/isl3dict/{claude,gemini}.json · reviews/r23/isl3dict/{gemini-50,agreement-r23}.json. 섬 2 선례 20261213150000 과 같은 방식.
--   적용 전 실측(2026-12-25 SELECT): 층2→0 193 · kid_core 넣기 42 · kid_safe NULL→true 101. 수가 다르면 멈춘다.
-- 복구: _rollback_20261225150000_play_phonics_island_words.sql (넣은 행 DELETE 포함 — 별도 승인)
DO $$
DECLARE
  w text[] := ARRAY['afraid','afternoon','age','airplane','alone','apartment','arrive','autumn','bake','baseball','bath','beach','beef','believe','birth','board','borrow','brave','bright','bring','busy','buy','call','case','cash','catch','center','chair','chance','change','cheap','check','cheese','chicken','child','chocolate','choose','city','class','clean','clear','clever','climb','close','clothes','cloud','collect','come','cook','cool','corner','cover','cream','cross','cry','dark','date','day','deep','draw','drink','drive','dry','earth','evening','fall','far','fast','feel','find','fine','finish','first','floor','flower','fly','football','forest','free','fresh','friend','fruit','game','glad','go','goal','good','grandfather','gray','grow','hang','hard','hate','hike','history','hold','holiday','home','honest','hope','hour','hunt','hurry','ice','introduce','kick','kind','knife','know','large','late','lazy','library','life','like','line','long','look','low','lunch','make','marathon','market','mathematics','meet','money','month','morning','name','need','new','nice','north','note','number','oil','old','open','paint','pants','part','party','pay','phone','pick','place','plan','point','poor','power','pretty','print','push','ready','remember','return','rich','safe','sale','same','sandwich','save','say','school','score','see','send','ship','shirt','shop','short','show','shy','sick','side','sing','skate','skirt','slow','smile','soft','song','sound','south','space','spaghetti','speak','sport','spring','stand','start','stay','stop','store','story','street','strong','study','swim','take','talk','tall','teach','telephone','textbook','thing','think','thirty','ticket','time','tomato','tooth','touch','town','track','travel','try','turn','twenty','use','voice','wait','wake','walk','want','warm','wash','watch','watermelon','way','weather','wedding','wish','write','wrong'];
  lv2 text[] := ARRAY['afraid','afternoon','age','alone','arrive','bake','bath','believe','board','brave','bright','bring','busy','buy','call','case','catch','chair','chance','change','check','chicken','child','choose','city','class','clean','clear','clever','climb','close','clothes','cloud','collect','come','cook','cool','corner','cover','cream','cross','cry','dark','day','deep','draw','drink','drive','dry','earth','evening','fall','far','fast','feel','find','fine','finish','first','floor','flower','fly','forest','free','fresh','friend','fruit','game','go','good','grandfather','grow','hang','hard','hold','holiday','home','hope','hour','hunt','hurry','ice','kick','kind','know','large','late','lazy','library','life','like','line','long','look','low','lunch','make','market','meet','money','month','morning','name','need','new','nice','note','number','old','open','paint','pants','part','party','pay','phone','pick','place','plan','point','poor','power','pretty','push','ready','remember','return','rich','safe','same','save','say','school','score','see','send','shirt','shop','short','show','sick','side','sing','skirt','slow','smile','soft','song','sound','space','speak','sport','spring','stand','start','stay','stop','store','story','street','strong','study','swim','take','talk','tall','teach','thing','think','time','tomato','tooth','touch','town','track','travel','try','turn','use','voice','wait','wake','walk','want','warm','wash','watch','watermelon','way','weather','wish','write','wrong'];
  ins text[] := ARRAY['airplane','apartment','autumn','baseball','beach','beef','birth','borrow','cash','center','cheap','cheese','chocolate','date','football','glad','goal','gray','hate','hike','history','honest','introduce','knife','marathon','mathematics','north','oil','print','sale','sandwich','ship','shy','skate','south','spaghetti','telephone','textbook','thirty','ticket','twenty','wedding'];
  safe_null text[] := ARRAY['afraid','airplane','alone','apartment','arrive','bake','bath','beef','believe','birth','board','borrow','brave','bright','cash','center','chair','change','cheap','check','cheese','chicken','chocolate','choose','clever','climb','cloud','collect','cool','corner','cover','cream','cross','cry','date','deep','dry','fast','fine','finish','flower','fly','football','forest','fresh','fruit','glad','grandfather','gray','grow','hang','hike','history','honest','hunt','hurry','introduce','kick','knife','lazy','marathon','market','mathematics','note','oil','pants','party','plan','print','push','return','safe','sandwich','score','ship','shirt','shy','skate','skirt','slow','smile','soft','sound','space','spaghetti','tall','textbook','tomato','tooth','town','track','travel','voice','wake','warm','wash','watermelon','weather','wedding','wish','wrong'];
  n int;
BEGIN
  IF cardinality(w) <> 235 THEN RAISE EXCEPTION 'word list size'; END IF;
  IF (SELECT count(DISTINCT word) FROM public.shared_dictionary WHERE word = ANY(w) AND coalesce(archived, false) = false) <> 235 THEN RAISE EXCEPTION 'every word must exist (not archived) in shared_dictionary'; END IF;
  IF (SELECT count(*) FROM public.dictionary_kid_core WHERE word = ANY(lv2) AND kid_v_level <> 0) <> 193 THEN RAISE EXCEPTION 'kid_core level state changed since plan'; END IF;
  IF (SELECT count(*) FROM public.dictionary_kid_core WHERE word = ANY(ins)) <> 0 THEN RAISE EXCEPTION 'kid_core rows appeared since plan'; END IF;
  IF (SELECT count(*) FROM public.shared_dictionary WHERE word = ANY(safe_null) AND kid_safe IS NULL) <> 101 THEN RAISE EXCEPTION 'kid_safe state changed since plan'; END IF;
  IF (SELECT count(*) FROM public.shared_dictionary WHERE word = ANY(w) AND kid_safe = false) <> 0 THEN RAISE EXCEPTION 'a word is kid_safe=false'; END IF;

  UPDATE public.dictionary_kid_core
     SET kid_v_level = 0,
         evidence = coalesce(evidence, '{}'::jsonb) || jsonb_build_object('play_phonics_island', jsonb_build_object('prev_kid_v_level', kid_v_level, 'migration', '20261225150000', 'review', 'ai_review', 'reviewers', jsonb_build_array('claude-opus-5-5', 'gemini-pro-latest', 'gemini-3.5-flash')))
   WHERE word = ANY(lv2) AND kid_v_level <> 0;
  GET DIAGNOSTICS n = ROW_COUNT; IF n <> 193 THEN RAISE EXCEPTION 'level update count %', n; END IF;

  INSERT INTO public.dictionary_kid_core(word, kid_v_level, source, evidence)
  SELECT x, 0, 'play_curriculum', jsonb_build_object('island', 'phonics-island', 'plan', 'phonics-island.ts cbd899a9 + curriculum-plan.ts 555039a5', 'migration', '20261225150000', 'review', 'ai_review', 'reviewers', jsonb_build_array('claude-opus-5-5', 'gemini-pro-latest', 'gemini-3.5-flash'))
    FROM unnest(ins) AS x
  ON CONFLICT (word) DO NOTHING;
  GET DIAGNOSTICS n = ROW_COUNT; IF n <> 42 THEN RAISE EXCEPTION 'insert count %', n; END IF;

  UPDATE public.shared_dictionary SET kid_safe = true
   WHERE kid_safe IS NULL AND word = ANY(safe_null);
  GET DIAGNOSTICS n = ROW_COUNT; IF n <> 101 THEN RAISE EXCEPTION 'kid_safe update count %', n; END IF;
END $$;
