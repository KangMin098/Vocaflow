-- supabase/migrations/_rollback_20261225150000_play_phonics_island_words.sql   (계획 — 적용 안 함 · r23 판)
-- 복구: 20261225150000_play_phonics_island_words(r23 판 · 235어) 가 바꾼 것만 낱말을 적어 되돌린다.
-- 주의: ① 넣은 kid_core 행 42개를 DELETE 한다 — 데이터 삭제라 별도 명시 승인 후에만 실행. ② 되돌리면 섬 3 꾸러미 관문이 다시 막힌다.
DO $$
DECLARE n int;
BEGIN
  -- kid_safe: 적용 전 NULL 이던 101어만 NULL 로.
  UPDATE public.shared_dictionary SET kid_safe = NULL
   WHERE kid_safe = true AND word = ANY(ARRAY['afraid','airplane','alone','apartment','arrive','bake','bath','beef','believe','birth','board','borrow','brave','bright','cash','center','chair','change','cheap','check','cheese','chicken','chocolate','choose','clever','climb','cloud','collect','cool','corner','cover','cream','cross','cry','date','deep','dry','fast','fine','finish','flower','fly','football','forest','fresh','fruit','glad','grandfather','gray','grow','hang','hike','history','honest','hunt','hurry','introduce','kick','knife','lazy','marathon','market','mathematics','note','oil','pants','party','plan','print','push','return','safe','sandwich','score','ship','shirt','shy','skate','skirt','slow','smile','soft','sound','space','spaghetti','tall','textbook','tomato','tooth','town','track','travel','voice','wake','warm','wash','watermelon','weather','wedding','wish','wrong']);
  GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'kid_safe -> NULL %', n;
  -- 층: 적용 전 kid_v_level 2 이던 193어를 2 로(evidence 키 제거).
  UPDATE public.dictionary_kid_core
     SET kid_v_level = 2, evidence = nullif(evidence - 'play_phonics_island', '{}'::jsonb)
   WHERE word = ANY(ARRAY['afraid','afternoon','age','alone','arrive','bake','bath','believe','board','brave','bright','bring','busy','buy','call','case','catch','chair','chance','change','check','chicken','child','choose','city','class','clean','clear','clever','climb','close','clothes','cloud','collect','come','cook','cool','corner','cover','cream','cross','cry','dark','day','deep','draw','drink','drive','dry','earth','evening','fall','far','fast','feel','find','fine','finish','first','floor','flower','fly','forest','free','fresh','friend','fruit','game','go','good','grandfather','grow','hang','hard','hold','holiday','home','hope','hour','hunt','hurry','ice','kick','kind','know','large','late','lazy','library','life','like','line','long','look','low','lunch','make','market','meet','money','month','morning','name','need','new','nice','note','number','old','open','paint','pants','part','party','pay','phone','pick','place','plan','point','poor','power','pretty','push','ready','remember','return','rich','safe','same','save','say','school','score','see','send','shirt','shop','short','show','sick','side','sing','skirt','slow','smile','soft','song','sound','space','speak','sport','spring','stand','start','stay','stop','store','story','street','strong','study','swim','take','talk','tall','teach','thing','think','time','tomato','tooth','touch','town','track','travel','try','turn','use','voice','wait','wake','walk','want','warm','wash','watch','watermelon','way','weather','wish','write','wrong']) AND evidence->'play_phonics_island'->>'migration' = '20261225150000';
  GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'level -> 2 %', n;
  -- 넣은 행 42개 삭제(별도 승인 대상).
  DELETE FROM public.dictionary_kid_core
   WHERE word = ANY(ARRAY['airplane','apartment','autumn','baseball','beach','beef','birth','borrow','cash','center','cheap','cheese','chocolate','date','football','glad','goal','gray','hate','hike','history','honest','introduce','knife','marathon','mathematics','north','oil','print','sale','sandwich','ship','shy','skate','south','spaghetti','telephone','textbook','thirty','ticket','twenty','wedding']) AND source = 'play_curriculum' AND evidence->>'migration' = '20261225150000';
  GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'deleted %', n;
END $$;
