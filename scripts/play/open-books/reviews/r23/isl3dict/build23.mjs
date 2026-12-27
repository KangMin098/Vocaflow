// Build r23 agreement + plan + migration/rollback for island 3 course words (185 r21 + 50 r23 Gemini).
import fs from 'node:fs'
import crypto from 'node:crypto'
const SP = 'C:/Users/kille/AppData/Local/Temp/claude/409945cbfe235030/b5384fb1-8a39-419d-be38-567e22a37b41/scratchpad'
const R21 = 'D:/workspace/Vocaflow-play-method-admin/scripts/play/open-books/reviews/r21/isl3dict'
const OUT = 'D:/workspace/Vocaflow-play-method-admin/scripts/play/open-books/reviews/r23/isl3dict'
const rd = p => JSON.parse(fs.readFileSync(p, 'utf8'))
const ag = rd(`${R21}/agreement.json`)
const g50 = rd(`${OUT}/gemini-50.json`)
const claude = Object.fromEntries(rd(`${R21}/claude.json`).results.map(r => [r.word, r]))
const gem50 = Object.fromEntries(g50.results.map(r => [r.word, r]))
const st50 = rd(`${SP}/dbstate50.json`) // word -> [kid_v_level, ks_null_rows, ks_true_rows]

// r21 plan lists (copied from the r21 150000 migration, DB re-checked 2026-12-25: 185 exist · 154 at level 2 · 0 core rows for ins · 84 kid_safe NULL)
const r21sql = fs.readFileSync(`${R21}/20261225150000_play_phonics_island_words.sql`, 'utf8')
const arr = name => r21sql.match(new RegExp(`\\b${name} text\\[\\] := ARRAY\\[([^\\]]*)\\]`))[1].split(',').map(s => s.trim().slice(1, -1))
const W = arr('w'), LV = arr('lv2'), INS = arr('ins'), SN = arr('safe_null')

const both = s => s && s.kid_safe === 'yes' && s.level0_ok === 'yes'
const course = ag.course.map(e => {
  if (e.status !== 'gemini_missing') return { ...e, gemini_source: 'r21' }
  const g = gem50[e.word]
  if (!g) return { ...e, gemini_source: 'r23', status: 'gemini_missing' }
  return { word: e.word, status: both(e.claude) && both(g) ? 'both_ok' : 'hold', claude: e.claude, gemini: { kid_safe: g.kid_safe, level0_ok: g.level0_ok, reason: g.reason }, gemini_source: 'r23' }
})
const newOk = course.filter(e => e.gemini_source === 'r23' && e.status === 'both_ok').map(e => e.word)
const lvNew = newOk.filter(w => st50[w][0] === 2)
const insNew = newOk.filter(w => st50[w][0] === null)
const snNew = newOk.filter(w => st50[w][1] > 0)
const sort = a => [...a].sort()
const w = sort([...W, ...newOk]), lv2 = sort([...LV, ...lvNew]), ins = sort([...INS, ...insNew]), safe_null = sort([...SN, ...snNew])
const cnt = { words: w.length, level_2_to_0: lv2.length, insert_kid_core: ins.length, kid_safe_null_to_true: safe_null.length, already_kid_safe_true: w.length - safe_null.length }
const q = a => a.map(x => `'${x.replace(/'/g, "''")}'`).join(',')
const REV = "jsonb_build_array('claude-opus-5-5', 'gemini-pro-latest', 'gemini-3.5-flash')"
const MIG = '20261225150000'

const sql = `-- supabase/migrations/${MIG}_play_phonics_island_words.sql   (계획 — 적용 안 함 · 사용자 승인 전 apply 금지)
-- r23 판: r21 판(sha 38c8b2e1… · 185어 · 적용 안 됨)을 대신한다. r21 판은 적용하지 않는다(둘 다 적용하려 해도 앞 검사에서 멈춘다).
-- Play 파닉스 섬(섬 3) 코스 새 낱말 낱말 관문 — 두 AI(ai_review: claude-opus-5-5 · gemini) 가 RUBRIC.md 로 따로 판정해
--   둘 다 kid_safe=yes · level0_ok=yes 인 낱말 ${cnt.words}개만 dictionary_kid_core(kid_v_level=0) ∩ shared_dictionary.kid_safe=true 를 통과하게 한다.
--   Gemini: r21 199어 gemini-pro-latest(응답 gemini-3.1-pro-preview) · r23 50어 gemini-3.5-flash(응답 ${g50.modelVersions.join('·')}).
--   판정 파일: admin reviews/r21/isl3dict/{claude,gemini}.json · reviews/r23/isl3dict/{gemini-50,agreement-r23}.json. 섬 2 선례 20261213150000 과 같은 방식.
--   적용 전 실측(2026-12-25 SELECT): 층2→0 ${cnt.level_2_to_0} · kid_core 넣기 ${cnt.insert_kid_core} · kid_safe NULL→true ${cnt.kid_safe_null_to_true}. 수가 다르면 멈춘다.
-- 복구: _rollback_${MIG}_play_phonics_island_words.sql (넣은 행 DELETE 포함 — 별도 승인)
DO $$
DECLARE
  w text[] := ARRAY[${q(w)}];
  lv2 text[] := ARRAY[${q(lv2)}];
  ins text[] := ARRAY[${q(ins)}];
  safe_null text[] := ARRAY[${q(safe_null)}];
  n int;
BEGIN
  IF cardinality(w) <> ${cnt.words} THEN RAISE EXCEPTION 'word list size'; END IF;
  IF (SELECT count(DISTINCT word) FROM public.shared_dictionary WHERE word = ANY(w) AND coalesce(archived, false) = false) <> ${cnt.words} THEN RAISE EXCEPTION 'every word must exist (not archived) in shared_dictionary'; END IF;
  IF (SELECT count(*) FROM public.dictionary_kid_core WHERE word = ANY(lv2) AND kid_v_level <> 0) <> ${cnt.level_2_to_0} THEN RAISE EXCEPTION 'kid_core level state changed since plan'; END IF;
  IF (SELECT count(*) FROM public.dictionary_kid_core WHERE word = ANY(ins)) <> 0 THEN RAISE EXCEPTION 'kid_core rows appeared since plan'; END IF;
  IF (SELECT count(*) FROM public.shared_dictionary WHERE word = ANY(safe_null) AND kid_safe IS NULL) <> ${cnt.kid_safe_null_to_true} THEN RAISE EXCEPTION 'kid_safe state changed since plan'; END IF;
  IF (SELECT count(*) FROM public.shared_dictionary WHERE word = ANY(w) AND kid_safe = false) <> 0 THEN RAISE EXCEPTION 'a word is kid_safe=false'; END IF;

  UPDATE public.dictionary_kid_core
     SET kid_v_level = 0,
         evidence = coalesce(evidence, '{}'::jsonb) || jsonb_build_object('play_phonics_island', jsonb_build_object('prev_kid_v_level', kid_v_level, 'migration', '${MIG}', 'review', 'ai_review', 'reviewers', ${REV}))
   WHERE word = ANY(lv2) AND kid_v_level <> 0;
  GET DIAGNOSTICS n = ROW_COUNT; IF n <> ${cnt.level_2_to_0} THEN RAISE EXCEPTION 'level update count %', n; END IF;

  INSERT INTO public.dictionary_kid_core(word, kid_v_level, source, evidence)
  SELECT x, 0, 'play_curriculum', jsonb_build_object('island', 'phonics-island', 'plan', 'phonics-island.ts cbd899a9 + curriculum-plan.ts 555039a5', 'migration', '${MIG}', 'review', 'ai_review', 'reviewers', ${REV})
    FROM unnest(ins) AS x
  ON CONFLICT (word) DO NOTHING;
  GET DIAGNOSTICS n = ROW_COUNT; IF n <> ${cnt.insert_kid_core} THEN RAISE EXCEPTION 'insert count %', n; END IF;

  UPDATE public.shared_dictionary SET kid_safe = true
   WHERE kid_safe IS NULL AND word = ANY(safe_null);
  GET DIAGNOSTICS n = ROW_COUNT; IF n <> ${cnt.kid_safe_null_to_true} THEN RAISE EXCEPTION 'kid_safe update count %', n; END IF;
END $$;
`
const rb = `-- supabase/migrations/_rollback_${MIG}_play_phonics_island_words.sql   (계획 — 적용 안 함 · r23 판)
-- 복구: ${MIG}_play_phonics_island_words(r23 판 · ${cnt.words}어) 가 바꾼 것만 낱말을 적어 되돌린다.
-- 주의: ① 넣은 kid_core 행 ${cnt.insert_kid_core}개를 DELETE 한다 — 데이터 삭제라 별도 명시 승인 후에만 실행. ② 되돌리면 섬 3 꾸러미 관문이 다시 막힌다.
DO $$
DECLARE n int;
BEGIN
  -- kid_safe: 적용 전 NULL 이던 ${cnt.kid_safe_null_to_true}어만 NULL 로.
  UPDATE public.shared_dictionary SET kid_safe = NULL
   WHERE kid_safe = true AND word = ANY(ARRAY[${q(safe_null)}]);
  GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'kid_safe -> NULL %', n;
  -- 층: 적용 전 kid_v_level 2 이던 ${cnt.level_2_to_0}어를 2 로(evidence 키 제거).
  UPDATE public.dictionary_kid_core
     SET kid_v_level = 2, evidence = nullif(evidence - 'play_phonics_island', '{}'::jsonb)
   WHERE word = ANY(ARRAY[${q(lv2)}]) AND evidence->'play_phonics_island'->>'migration' = '${MIG}';
  GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'level -> 2 %', n;
  -- 넣은 행 ${cnt.insert_kid_core}개 삭제(별도 승인 대상).
  DELETE FROM public.dictionary_kid_core
   WHERE word = ANY(ARRAY[${q(ins)}]) AND source = 'play_curriculum' AND evidence->>'migration' = '${MIG}';
  GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'deleted %', n;
END $$;
`
const fn = `${MIG}_play_phonics_island_words.sql`, rfn = `_rollback_${fn}`
fs.writeFileSync(`${OUT}/${fn}`, sql); fs.writeFileSync(`${OUT}/${rfn}`, rb)
const sha = f => crypto.createHash('sha256').update(fs.readFileSync(`${OUT}/${f}`)).digest('hex')
const tally = s => course.filter(e => e.status === s).length
const summary = { total: course.length, both_ok: tally('both_ok'), hold: tally('hold'), gemini_missing: tally('gemini_missing') }
const agreement = { kind: 'ai_review', date: '2026-12-25', rubric: '../../r21/isl3dict/RUBRIC.md', judges: [{ judge: 'claude', model: 'claude-opus-5-5' }, { judge: 'gemini', model: 'gemini-pro-latest', modelVersions: ['gemini-3.1-pro-preview'], scope: 'r21 199 words' }, { judge: 'gemini', model: g50.model, modelVersions: g50.modelVersions, scope: 'r23 50 words' }], rule: 'both kid_safe=yes AND level0_ok=yes -> both_ok; else hold', isl3_course: summary, new_both_ok_r23: newOk, hold: course.filter(e => e.status !== 'both_ok'), course }
fs.writeFileSync(`${OUT}/agreement-r23.json`, JSON.stringify(agreement, null, 1) + '\n')
const plan = { supersedes: { file: `../../r21/isl3dict/${fn}`, sha256: '38c8b2e1e78214474f8f50f791474da5c8bb97db39316eca84274591e4e331a3', applied: false }, course: { file: fn, sha256: sha(fn), rollback: rfn, rollback_sha256: sha(rfn), rollback_contains_delete: true, ...cnt, added_r23: { words: newOk.length, level_2_to_0: lvNew.length, insert_kid_core: insNew.length, kid_safe_null_to_true: snNew.length, insert_words: insNew, kid_safe_null_words: snNew } }, agreement: summary, db_check_2026_12_25: 'r21 185: exist 185 · level2 154 · ins rows 0 · kid_safe NULL 84 · false 0 · no play_phonics_island evidence yet; r23 50: exist 50 (1 row each) · level2 ' + lvNew.length + ' · no core row ' + insNew.length + ' · kid_safe NULL ' + snNew.length + ' · false 0', frequent: 'unchanged — r21 20261225150100 (gemini 50 missing there too, not in this task)' }
fs.writeFileSync(`${OUT}/plan-summary-r23.json`, JSON.stringify(plan, null, 1) + '\n')
console.log(JSON.stringify(plan, null, 1))
