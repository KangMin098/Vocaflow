// scripts/db/play-island4-words/make.cjs
// 낱말 섬(섬 4) 낱말 관문 SQL 만들기(50차) — 꾸러미 scripts/kids/word-island/word-island-release.bundle.json 의 섬 4 낱말 전부를 넣는다.
// up.sql: 섬 3(play-island3-words)과 같은 세 단계 + 고친 행에 표시(evidence.play_word_island · field_provenance.play_island4)를 남겨 down 이 목록 없이 되돌린다.
// 실행(저장소 루트): node scripts/db/play-island4-words/make.cjs
const fs = require('node:fs'), crypto = require('node:crypto')
const DIR = 'scripts/db/play-island4-words'
const manifest = JSON.parse(fs.readFileSync('scripts/kids/word-island/word-island-release.bundle.json', 'utf8'))
const island = manifest.islands.find(i => i.id === 'word-island')
const ids = new Set(island.levels.flatMap(l => l.unitIds))
const words = [...new Set(manifest.units.filter(u => ids.has(u.id)).flatMap(u => u.wordIds))].sort()
const q = w => `'${w.replace(/'/g, "''")}'`
// 사전에 없는 낱말의 새 행(뜻 · 품사) — 2026-12-27 개발 DB 읽기에서 없음 11.
const NEW_ROWS = [
  ['aunty', 'noun', '이모, 고모 (다정하게 부르는 말)'],
  ['exclaimed', 'verb', '외쳤다 (exclaim 의 과거형)'],
  ["isn't", 'other', 'is not 의 축약형 — ~이 아니다'],
  ['older', 'adjective', '나이가 더 많은 (old 의 비교급)'],
  ['taller', 'adjective', '키가 더 큰 (tall 의 비교급)'],
  ["they're", 'other', 'they are 의 축약형 — 그들은 ~이다'],
  ['villager', 'noun', '마을 사람'],
  ["wasn't", 'other', 'was not 의 축약형 — ~이 아니었다'],
  ["we're", 'other', 'we are 의 축약형 — 우리는 ~이다'],
  ['whose', 'pronoun', '누구의'],
  ["you'll", 'other', 'you will 의 축약형 — 너는 ~할 것이다'],
]
for (const [w] of NEW_ROWS) if (!words.includes(w)) throw new Error(`새 행 ${w} 이 섬 4 낱말에 없다`)
const tag = { migration: 'play-island4-words', by: 'claude_code_opus_5_5' }
const up = `-- scripts/db/play-island4-words/up.sql
-- Play 낱말 섬(섬 4) 낱말 관문 채우기 — 섬 4 꾸러미(word-island-release@1) 낱말 ${words.length} 모두를
--   dictionary_kid_core(kid_v_level=0) 교집합 shared_dictionary.kid_safe=true 로 지나게 한다. 섬 2 · 3 과 같은 규칙.
--   적용 전 실측(2026-12-27 개발 DB 읽기): 통과 60 · 사전 없음 11 · core 없음 87 · core 층 0 아님 135 · kid_safe NULL 164 · false 0.
-- 1) shared_dictionary 에 없는 11 을 새 행으로(source manual · kid_safe true). 이미 있으면 건드리지 않는다.
-- 2) core 층 0 아님 → 0(evidence.play_word_island 에 이전 층) · core 없음 → 0 · source play_curriculum.
-- 3) kid_safe: NULL 인 행만 true · field_provenance.play_island4 에 표시(기존 true/false 는 그대로).
--    판정(에이전트 · 사람 검수 아님): 모두 섬 4 그림책 · 교육과정 · 자주 쓰는 낱말의 기본 뜻. 사람 확인은 PLAY_LATER.
-- 되돌리기: down.sql(층 · kid_safe — 고치기만). 새 사전 11행 · core 새 행 지우기는 down-delete.sql(삭제 — 따로 승인).
DO $island4$
DECLARE
  w text[] := ARRAY[${words.map(q).join(',')}];
  passed integer;
BEGIN
  IF cardinality(w) <> ${words.length} THEN RAISE EXCEPTION 'word list size %', cardinality(w); END IF;

  INSERT INTO public.shared_dictionary(word, pos, meaning_ko, source, kid_safe, field_provenance)
  SELECT v.word, v.pos, v.meaning_ko, 'manual', true, jsonb_build_object('play_island4', jsonb_build_object('migration', '${tag.migration}', 'by', '${tag.by}', 'new_row', true))
    FROM (VALUES
${NEW_ROWS.map(([w, p, k]) => `      (${q(w)}, ${q(p)}, ${q(k)})`).join(',\n')}
    ) AS v(word, pos, meaning_ko)
  ON CONFLICT (word) DO NOTHING;

  UPDATE public.dictionary_kid_core
     SET kid_v_level = 0,
         evidence = coalesce(evidence, '{}'::jsonb) || jsonb_build_object('play_word_island', jsonb_build_object('prev_kid_v_level', kid_v_level, 'migration', '${tag.migration}'))
   WHERE word = ANY(w) AND kid_v_level <> 0;

  INSERT INTO public.dictionary_kid_core(word, kid_v_level, source, evidence)
  SELECT x, 0, 'play_curriculum', jsonb_build_object('island', 'word-island', 'plan', 'curriculum-plan v2 (kcurr2022) + frequent words', 'migration', '${tag.migration}', 'new_row', true)
    FROM unnest(w) AS x
  ON CONFLICT (word) DO NOTHING;

  UPDATE public.shared_dictionary d
     SET kid_safe = true,
         field_provenance = coalesce(d.field_provenance, '{}'::jsonb) || jsonb_build_object('play_island4', jsonb_build_object('migration', '${tag.migration}', 'by', '${tag.by}', 'kid_safe_was_null', true))
   WHERE d.kid_safe IS NULL AND d.word = ANY(w)
     AND EXISTS (SELECT 1 FROM public.dictionary_kid_core c WHERE c.word = d.word AND c.kid_v_level = 0);

  SELECT count(*) INTO passed FROM unnest(w) AS x
   WHERE EXISTS (SELECT 1 FROM public.dictionary_kid_core c JOIN public.shared_dictionary d ON d.word = c.word WHERE c.word = x AND c.kid_v_level = 0 AND d.kid_safe = true);
  IF passed <> ${words.length} THEN RAISE EXCEPTION 'gate not passed: % of ${words.length}', passed; END IF;
END $island4$;
`
const down = `-- scripts/db/play-island4-words/down.sql
-- up.sql 되돌리기(고치기만 · 삭제 없음): 이 이주가 표시한 행만.
UPDATE public.dictionary_kid_core
   SET kid_v_level = (evidence->'play_word_island'->>'prev_kid_v_level')::integer,
       evidence = evidence - 'play_word_island'
 WHERE evidence->'play_word_island'->>'migration' = '${tag.migration}';
UPDATE public.shared_dictionary
   SET kid_safe = NULL,
       field_provenance = field_provenance - 'play_island4'
 WHERE field_provenance->'play_island4'->>'migration' = '${tag.migration}'
   AND field_provenance->'play_island4'->>'kid_safe_was_null' = 'true';
`
const downDelete = `-- scripts/db/play-island4-words/down-delete.sql
-- 삭제 — 따로 승인. up.sql 이 새로 넣은 core 행 · 사전 행만 지운다.
DELETE FROM public.dictionary_kid_core WHERE source = 'play_curriculum' AND evidence->>'migration' = '${tag.migration}' AND evidence->>'new_row' = 'true';
DELETE FROM public.shared_dictionary WHERE field_provenance->'play_island4'->>'migration' = '${tag.migration}' AND field_provenance->'play_island4'->>'new_row' = 'true';
`
const out = {}
for (const [name, text] of [['up.sql', up], ['down.sql', down], ['down-delete.sql', downDelete]]) {
  fs.writeFileSync(`${DIR}/${name}`, text)
  out[name] = crypto.createHash('sha256').update(fs.readFileSync(`${DIR}/${name}`)).digest('hex')
}
console.log(JSON.stringify({ words: words.length, ...out }))
