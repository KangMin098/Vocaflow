-- scripts/db/play-island4-words/up.sql
-- Play 낱말 섬(섬 4) 낱말 관문 채우기 — 섬 4 꾸러미(word-island-release@1) 낱말 283 모두를
--   dictionary_kid_core(kid_v_level=0) 교집합 shared_dictionary.kid_safe=true 로 지나게 한다. 섬 2 · 3 과 같은 규칙.
--   적용 전 실측(2026-12-27 개발 DB 읽기): 통과 60 · 사전 없음 11 · core 없음 87 · core 층 0 아님 135 · kid_safe NULL 164 · false 0.
-- 1) shared_dictionary 에 없는 11 을 새 행으로(source manual · kid_safe true). 이미 있으면 건드리지 않는다.
-- 2) core 층 0 아님 → 0(evidence.play_word_island 에 이전 층) · core 없음 → 0 · source play_curriculum.
-- 3) kid_safe: NULL 인 행만 true · field_provenance.play_island4 에 표시(기존 true/false 는 그대로).
--    판정(에이전트 · 사람 검수 아님): 모두 섬 4 그림책 · 교육과정 · 자주 쓰는 낱말의 기본 뜻. 사람 확인은 PLAY_LATER.
-- 되돌리기: down.sql(층 · kid_safe — 고치기만). 새 사전 11행 · core 새 행 지우기는 down-delete.sql(삭제 — 따로 승인).
DO $island4$
DECLARE
  w text[] := ARRAY['aeroplane','afraid','agreed','alien','alone','ant','anyone','ape','aunty','baba','baboon','badminton','bake','balloon','basket','basketball','bath','beach','beak','bean','bear','being','big','biggest','biscuit','blanket','bowl','bread','break','breakfast','brick','bridge','bubble','buffalo','bug','build','building','burn','buy','bye','camel','camp','carry','castle','catch','celebrate','cheek','church','circle','clap','claw','closer','cloth','cluck','coffee','coin','computer','cook','court','crawl','crayon','cricket','crop','crown','curtain','deer','delicious','diary','dictionary','dirty','disappear','dish','dolphin','dove','dr','dragon','drop','earth','easy','eight','electricity','envelope','everybody','exclaimed','fall','fat','fence','fetch','field','fill','fly','fresh','frog','full','funny','garage','ghost','giant','gift','giraffe','glove','grey','hard','head','heavy','help','hey','high','hike','hippo','honey','hop','hot','hurry','important','insect','island','isn''t','jar','jeans','join','jungle','knee','lamp','leaf','lemon','less','lie','light','lip','listen','little','long','longer','lovely','lucky','lunch','magazine','mask','mat','meeting','melon','mine','mirror','money','mum','mummy','myself','naughty','nearby','needle','nest','nice','night','nobody','note','o''clock','office','older','onto','oven','owl','paint','palace','palm','pan','papaya','pea','pear','pet','photo','picnic','picture','pie','planet','plate','pocket','point','police','pool','pot','present','prince','princess','puff','push','puzzle','race','rainbow','read','ready','rectangle','restaurant','rhino','ribbon','rich','ring','ripe','rocket','roof','room','rooster','sandwich','scarf','scientist','scissors','seed','sheep','shelf','shiny','shirt','shop','short','shoulder','shower','sibling','sigh','sing','sir','skate','slowly','small','smell','snack','snake','sneeze','somewhere','spider','spin','squirrel','stairs','stamp','stand','steak','strawberry','subway','sugar','summer','sweater','swim','taller','tasty','tea','teach','television','tennis','they''re','thirsty','toast','toe','tongue','touch','towel','tower','toy','treasure','tummy','turn','umbrella','uncle','uniform','up','villager','vulture','wait','walk','wash','wasn''t','watch','we''re','wear','wet','whale','wheel','whip','whose','winter','wish','wow','write','yam','you''ll','zebra'];
  passed integer;
BEGIN
  IF cardinality(w) <> 283 THEN RAISE EXCEPTION 'word list size %', cardinality(w); END IF;

  INSERT INTO public.shared_dictionary(word, pos, meaning_ko, source, kid_safe, field_provenance)
  SELECT v.word, v.pos, v.meaning_ko, 'manual', true, jsonb_build_object('play_island4', jsonb_build_object('migration', 'play-island4-words', 'by', 'claude_code_opus_5_5', 'new_row', true))
    FROM (VALUES
      ('aunty', 'noun', '이모, 고모 (다정하게 부르는 말)'),
      ('exclaimed', 'verb', '외쳤다 (exclaim 의 과거형)'),
      ('isn''t', 'other', 'is not 의 축약형 — ~이 아니다'),
      ('older', 'adjective', '나이가 더 많은 (old 의 비교급)'),
      ('taller', 'adjective', '키가 더 큰 (tall 의 비교급)'),
      ('they''re', 'other', 'they are 의 축약형 — 그들은 ~이다'),
      ('villager', 'noun', '마을 사람'),
      ('wasn''t', 'other', 'was not 의 축약형 — ~이 아니었다'),
      ('we''re', 'other', 'we are 의 축약형 — 우리는 ~이다'),
      ('whose', 'pronoun', '누구의'),
      ('you''ll', 'other', 'you will 의 축약형 — 너는 ~할 것이다')
    ) AS v(word, pos, meaning_ko)
  ON CONFLICT (word) DO NOTHING;

  UPDATE public.dictionary_kid_core
     SET kid_v_level = 0,
         evidence = coalesce(evidence, '{}'::jsonb) || jsonb_build_object('play_word_island', jsonb_build_object('prev_kid_v_level', kid_v_level, 'migration', 'play-island4-words'))
   WHERE word = ANY(w) AND kid_v_level <> 0;

  INSERT INTO public.dictionary_kid_core(word, kid_v_level, source, evidence)
  SELECT x, 0, 'play_curriculum', jsonb_build_object('island', 'word-island', 'plan', 'curriculum-plan v2 (kcurr2022) + frequent words', 'migration', 'play-island4-words', 'new_row', true)
    FROM unnest(w) AS x
  ON CONFLICT (word) DO NOTHING;

  UPDATE public.shared_dictionary d
     SET kid_safe = true,
         field_provenance = coalesce(d.field_provenance, '{}'::jsonb) || jsonb_build_object('play_island4', jsonb_build_object('migration', 'play-island4-words', 'by', 'claude_code_opus_5_5', 'kid_safe_was_null', true))
   WHERE d.kid_safe IS NULL AND d.word = ANY(w)
     AND EXISTS (SELECT 1 FROM public.dictionary_kid_core c WHERE c.word = d.word AND c.kid_v_level = 0);

  SELECT count(*) INTO passed FROM unnest(w) AS x
   WHERE EXISTS (SELECT 1 FROM public.dictionary_kid_core c JOIN public.shared_dictionary d ON d.word = c.word WHERE c.word = x AND c.kid_v_level = 0 AND d.kid_safe = true);
  IF passed <> 283 THEN RAISE EXCEPTION 'gate not passed: % of 283', passed; END IF;
END $island4$;
