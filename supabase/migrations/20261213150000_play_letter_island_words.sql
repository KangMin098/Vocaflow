-- supabase/migrations/20261213150000_play_letter_island_words.sql
-- Play 글자 섬(섬 2) 낱말 관문 채우기 — 꾸러미 낱말 228개(letterIslandSpecs().words 합집합)가
--   dictionary_kid_core(kid_v_level=0) ∩ shared_dictionary.kid_safe=true 를 통과하도록 한다.
--   적용 전 실측(2026-12-13): core0 56 · core 층2(hand_picked) 18 · core 없음 154 · kid_safe true 116 · NULL 112 · 사전 없음 0.
-- 1) source 허용값에 'play_curriculum' 추가(기존 값 유지).
-- 2) core 없음 154 → kid_v_level 0 · source play_curriculum · evidence 에 근거.
-- 3) 층2 hand_picked 18(apple·banana 등) → kid_v_level 0. source 는 두고 evidence 에 이전 층을 남긴다.
--    이 표의 현재 읽는 곳은 Play 관문뿐이다(커버리지 계산은 coverage_kid_core_independent 사용 — 20261205265000).
-- 4) kid_safe: 위 228 중 NULL 인 행만 true(기존 true/false 는 건드리지 않음 — 20261213130000 과 같은 규칙).
--    판정: 112어 모두 구체 명사·기본 형용사/동사 기본 뜻 확인(fat 은 통통한 고양이 그림 · kiss 는 볼 뽀뽀 그림).
-- 복구: _rollback_20261213150000_play_letter_island_words.sql
DO $$
DECLARE w text[] := ARRAY['album','animal','apple','ask','aunt','baby','bad','bag','ball','banana','bank','bat','bear','bed','bee','bell','belt','big','bike','bird','black','boat','body','bone','book','bottle','bottom','box','boy','brush','bus','butter','button','cake','camera','camp','candy','cap','car','card','carrot','cat','clock','coat','cold','comic','cookie','cow','cup','cut','dance','daughter','desk','dinner','doctor','dog','doll','door','doughnut','down','dress','drum','duck','egg','elephant','end','exercise','face','family','fan','farm','fat','father','fill','finger','fire','fish','five','fix','food','foot','fork','four','fox','fun','garden','girl','glass','gold','grape','grass','green','ground','guitar','gum','hamburger','hand','happy','hat','head','heart','helmet','hero','hill','hit','hobby','horse','hospital','hot','house','husband','inside','jacket','jam','job','join','juice','jump','key','kid','king','kiss','kitchen','lady','lake','leg','letter','lion','lip','mad','mail','man','map','meat','medal','milk','model','monkey','moon','mother','mountain','mouse','mouth','neck','newspaper','nine','nose','notebook','nurse','page','paper','park','pen','pencil','piano','pig','pilot','pink','pizza','potato','puppy','queen','quick','quiet','rabbit','radio','rain','red','rice','ring','river','road','robot','rock','room','rose','run','sad','salad','salt','sand','sea','sell','seven','sister','sit','six','ski','sky','snow','soccer','sock','son','soup','spoon','stone','sun','table','tail','tape','taxi','tell','ten','tent','tiger','tire','top','toy','train','tree','truck','two','uncle','up','vegetable','violin','wall','water','wet','white','wife','win','wind','window','woman','wood','yellow','zoo'];
BEGIN
  IF cardinality(w) <> 228 THEN RAISE EXCEPTION 'word list size'; END IF;
  IF (SELECT count(DISTINCT word) FROM public.shared_dictionary WHERE word = ANY(w)) <> 228 THEN RAISE EXCEPTION 'every word must exist in shared_dictionary'; END IF;

  ALTER TABLE public.dictionary_kid_core DROP CONSTRAINT IF EXISTS dictionary_kid_core_source_check;
  ALTER TABLE public.dictionary_kid_core ADD CONSTRAINT dictionary_kid_core_source_check CHECK (source = ANY (ARRAY[
    'v0_fill_report','picture_book_audit','hand_picked','dispersion_corpus','dolch','fry','aoa','play_curriculum']));

  UPDATE public.dictionary_kid_core
     SET kid_v_level = 0,
         evidence = coalesce(evidence, '{}'::jsonb) || jsonb_build_object('play_letter_island', jsonb_build_object('prev_kid_v_level', kid_v_level, 'migration', '20261213150000'))
   WHERE word = ANY(w) AND kid_v_level <> 0;

  INSERT INTO public.dictionary_kid_core(word, kid_v_level, source, evidence)
  SELECT x, 0, 'play_curriculum', jsonb_build_object('island', 'letter-island', 'plan', 'curriculum-plan v2 (kcurr2022 + IPA)', 'migration', '20261213150000')
    FROM unnest(w) AS x
  ON CONFLICT (word) DO NOTHING;

  UPDATE public.shared_dictionary d SET kid_safe = true
   WHERE d.kid_safe IS NULL AND d.word = ANY(w)
     AND EXISTS (SELECT 1 FROM public.dictionary_kid_core c WHERE c.word = d.word AND c.kid_v_level = 0);
END $$;
