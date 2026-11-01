// output/claude-team/r0-lincoln-grass-pair/validate.mjs
// 검증: 입력 해시 · 전체 ID·정답 · 원문 값 동일성 · 스키마 · 판정 열거 · 학습자 화면/검토 키 분리.
import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { INPUTS, LINCOLN, GRASS, sha, readInputs } from './inputs.mjs';

const fails = [];
const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails.push(m); };
const load = (n) => JSON.parse(readFileSync(new URL(`./${n}`, import.meta.url), 'utf8'));

const { buf, lincoln, grass, qual, bundle, draft } = readInputs();
INPUTS.forEach((i, k) => ok(sha(buf[k]) === i.sha256, `input hash ${i.path.split('/').pop()}`));

// 원문 문항 결속
ok(!!lincoln && lincoln.type === 'title' && lincoln.answer_key.answer === LINCOLN.key, `Lincoln ${LINCOLN.item_id} title key ${LINCOLN.key}`);
ok(sha(lincoln.payload.passage) === LINCOLN.passage_sha256, 'Lincoln task passage sha == pinned 780700b2…');
ok(qual.source_id === LINCOLN.article_id && qual.body_sha256 === LINCOLN.body_sha256, 'Lincoln article id + body sha (qualification)');
const qi = qual.items.find((x) => x.id === LINCOLN.item_id);
ok(!!qi && qi.payload_pg_sha256 === LINCOLN.payload_pg_sha256 && qi.key_pg_sha256 === LINCOLN.key_pg_sha256, 'Lincoln PG payload/key sha in qualification');
ok(!!grass && grass.type === 'title' && grass.answer_key.answer === GRASS.key, `Grass ${GRASS.item_id} title key ${GRASS.key} (SQL text, not executed)`);
ok(bundle.grass.id === GRASS.article_id && sha(bundle.grass.content) === GRASS.body_sha256, 'Grass article id + body sha (bundle)');
ok(bundle.grass.content.replace(/\s+/g, ' ').includes(grass.payload.passage), 'Grass task passage is an excerpt of the article body (not substituted)');
ok(grass.payload.passage !== bundle.grass.content, 'Grass passage is not the full article body');
const dt = draft.items.find((x) => x.type === 'title');
ok(isDeepStrictEqual(dt.choices, grass.payload.choices) && dt.answer === grass.answer_key.answer && dt.rationale_ko === grass.answer_key.rationale_ko, 'Grass SQL constant == draft choices/key/rationale');

// 산출물 스키마
const c = load('comparison.json');
const P = load('observation-prompts.json');
const K = load('observation-review-keys.json');
ok(isDeepStrictEqual(c.inputs, Object.fromEntries(INPUTS.map((i) => [i.path, i.sha256]))), 'comparison records pinned input hashes');
ok(c.current_database_requeried === false && c.sql_executed === false, 'requeried=false, sql_executed=false');
ok(c.judgements?.main_construct === 'CANDIDATE' && c.judgements.measurement_difficulty_equivalence === 'INSUFFICIENT' && c.judgements.real_learner_exposure === 'UNKNOWN', 'three judgements separate: CANDIDATE / INSUFFICIENT / UNKNOWN');
ok(['CANDIDATE_ONLY', 'NOT_COMPARABLE', 'INSUFFICIENT'].includes(c.verdict), `verdict enum ${c.verdict}`);
ok(Array.isArray(c.verdict_reasons) && c.verdict_reasons.length > 0, 'verdict reasons present');
for (const n of ['difficulty_equivalence', 'unseen_status', 'efficacy_pass', 'source_ready']) ok(c.not_claimed.includes(n), `not_claimed ${n}`);
ok(c.items.lincoln.item_id === LINCOLN.item_id && c.items.grass.item_id === GRASS.item_id, 'full item ids in comparison');
ok(c.items.lincoln.key === 1 && c.items.grass.key === 2, 'keys 1/2 in comparison');
ok(c.items.lincoln.passage_sha256_utf8 === LINCOLN.passage_sha256 && c.items.grass.passage_sha256_utf8 === sha(grass.payload.passage), 'passage sha in comparison');
ok(c.distinct_complete_tasks === true, 'distinct complete tasks');
for (const k of ['genre', 'topic_vocabulary', 'idiom', 'length', 'inferential_demand', 'answer_position', 'direction_effects', 'exposure', 'prevents_pre_post_comparability']) ok(k in c.differences, `differences.${k}`);
for (const k of ['construct_hypothesis']) ok(c[k].status === 'HYPOTHESIS_NOT_VALIDATED', 'construct is hypothesis');
for (const s of ['lincoln', 'grass']) {
  const quotes = c.construct_hypothesis[s].decisive_support;
  const passage = s === 'lincoln' ? lincoln.payload.passage : grass.payload.passage;
  ok(quotes.every((q) => passage.includes(q)), `${s} decisive quotes inside task passage`);
  const key = s === 'lincoln' ? 1 : 2;
  ok(isDeepStrictEqual(Object.keys(c.construct_hypothesis[s].distractors).map(Number).sort(), [1, 2, 3, 4, 5].filter((n) => n !== key)), `${s} every distractor explained`);
}
const obs = c.observation_design.fields;
ok(Object.values(obs).every((v) => v === 'UNKNOWN' || v === 'NOT_RUN'), 'observation fields only UNKNOWN/NOT_RUN');

// 학습자 화면 / 검토 키 분리
ok(P.items.length === 2 && K.items.length === 2, 'two prompts, two keys');
const pText = JSON.stringify(P);
ok(!/"(answer|rationale_ko|answer_key|explanation_ko)"/.test(pText), 'prompt file has no answer/rationale keys');
ok(K.items.every((k) => !pText.includes(k.rationale_ko)), 'prompt file contains no rationale text');
ok(P.items.every((p) => isDeepStrictEqual(Object.keys(p).sort(), ['choice_language', 'choices', 'item_id', 'label', 'passage', 'stem_ko'])), 'prompt schema exact');
const src = { [LINCOLN.item_id]: lincoln, [GRASS.item_id]: grass };
for (const p of P.items) {
  const s = src[p.item_id].payload;
  ok(p.passage === s.passage && isDeepStrictEqual(p.choices, s.choices) && p.stem_ko === s.stem_ko, `prompt ${p.label} byte-value == original`);
}
for (const k of K.items) {
  const s = src[k.item_id].answer_key;
  ok(k.answer === s.answer && k.rationale_ko === s.rationale_ko, `review key ${k.label} == original key/rationale`);
}
ok(new Set(P.items.map((p) => sha(p.passage))).size === P.items.length, 'no duplicate observation of same passage (no title+topic pair)');
ok(!P.items.some((p) => [c.excluded_sibling_tasks.lincoln_topic, c.excluded_sibling_tasks.grass_topic].includes(p.item_id)), 'topic siblings excluded');

console.log(fails.length ? `RESULT FAIL (${fails.length})` : 'RESULT PASS');
process.exit(fails.length ? 1 : 0);
