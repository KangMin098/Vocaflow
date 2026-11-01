// output/claude-team/r0-paired-reading-material/validate.mjs
// 검증: 입력 해시 · 연속 발췌 정확성 · ID 구분 · 선택지 5 · 키 1..5 · 근거 인용 고유성 · 학습자/검토 분리 · 상태 정직성.
import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { INPUT, INPUT_SHA, SPEC, sha, words, buildAll } from './build.mjs';

const fails = [];
const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails.push(m); };
const load = (n) => JSON.parse(readFileSync(new URL(`./${n}`, import.meta.url), 'utf8'));
const count = (hay, needle) => hay.split(needle).length - 1;

const raw = readFileSync(INPUT);
ok(sha(raw) === INPUT_SHA, 'input file sha256 pinned');
const { j } = buildAll(raw);
const M = load('manifest.json'), P = load('learner-prompts.json'), K = load('review-keys.json');
ok(M.input.sha256 === INPUT_SHA, 'manifest records input sha');

const published = new Set(j.rows.map((r) => r.item_id));
const articles = new Set(j.rows.map((r) => r.article_id));
const draftIds = Object.values(SPEC).map((s) => s.draft_id);
ok(new Set(draftIds).size === draftIds.length, 'draft ids unique');
ok(draftIds.every((d) => !published.has(d) && !articles.has(d)), 'draft ids distinct from published item ids and source ids');

for (const [name, s] of Object.entries(SPEC)) {
  const row = j.rows.find((r) => r.article_id === s.article_id);
  const e = M.excerpts[name];
  ok(!!row && sha(row.content) === row.body_sha256 && e.source_body_sha256 === row.body_sha256, `${name} source body sha`);
  ok(e.existing_published_item_id === row.item_id && e.draft_id !== row.item_id, `${name} published item id recorded and distinct`);
  const slice = row.content.slice(e.char_start, e.char_end);
  const p = P.items.find((x) => x.draft_id === s.draft_id);
  const k = K.items.find((x) => x.draft_id === s.draft_id);
  ok(!!p && p.passage === slice, `${name} prompt passage == exact contiguous source slice [${e.char_start},${e.char_end})`);
  ok(sha(slice) === e.excerpt_sha256_utf8, `${name} excerpt utf8 sha`);
  ok(slice.startsWith(s.start) && slice.endsWith(s.end) && count(row.content, slice) === 1, `${name} sentence-bounded unique excerpt`);
  ok(words(slice) === e.word_count, `${name} word count disclosed (${e.word_count})`);
  ok(p.choices.length === 5 && p.choices.every((c) => typeof c === 'string' && c.trim().length > 0) && new Set(p.choices).size === 5, `${name} five nonempty distinct options`);
  ok(isDeepStrictEqual(p.choices, s.choices), `${name} prompt choices == spec`);
  ok(Number.isInteger(k.key) && k.key >= 1 && k.key <= 5, `${name} key in 1..5`);
  ok(isDeepStrictEqual(Object.keys(k.options).map(Number).sort(), [1, 2, 3, 4, 5]), `${name} reason for every option`);
  ok(Object.entries(k.options).filter(([, v]) => v.role === 'KEY').map(([n]) => Number(n)).join() === String(k.key), `${name} exactly one KEY role at key`);
  const quotes = Object.values(k.options).flatMap((v) => v.quotes);
  ok(Object.values(k.options).every((v) => v.reason.trim() && v.quotes.length > 0), `${name} every option has reason + quote`);
  ok(quotes.every((q) => count(slice, q) === 1), `${name} every quote occurs exactly once in excerpt`);
  ok(new Set(quotes).size === quotes.length, `${name} quotes unique across options`);
  ok(!p.choices.some((c) => slice.includes(c)), `${name} no option is a verbatim lift of the passage`);
}

const pText = JSON.stringify(P);
ok(!/"(key|answer|reason|reasons|rationale|rationale_ko|quotes|role|options)"/.test(pText), 'learner prompts have no answer/rationale fields');
ok(K.items.every((k) => Object.values(k.options).every((v) => !pText.includes(v.reason))), 'learner prompts contain no rationale text');
ok(P.items.every((p) => isDeepStrictEqual(Object.keys(p).sort(), ['choice_language', 'choices', 'draft_id', 'help', 'passage', 'stem_en'])), 'learner prompt schema exact');
ok(K.review_only === true, 'keys marked review_only');
ok(new Set(K.items.map((k) => k.key)).size === K.items.length, 'key positions differ across pair');

ok(M.current_database_requeried === false && M.sql_executed === false && M.applied_to_db === false && M.published === false, 'no DB / SQL / publication');
ok(M.exposure.status === 'UNKNOWN', 'exposure UNKNOWN');
ok(M.pair_verdict === 'CANDIDATE_MATERIAL_ONLY' && M.pair_verdict !== 'READY_ASSESSMENT', 'pair verdict honest');
for (const n of ['difficulty_equivalence', 'unseen_status', 'efficacy_pass', 'READY_ASSESSMENT']) ok(M.not_claimed.includes(n), `not_claimed ${n}`);
ok(!/"(difficulty_score|threshold|pass_rate|sample_size)"/.test(JSON.stringify(M)), 'no difficulty scores / thresholds / pass rates');
for (const k of ['operation', 'genre', 'idiom_dependence', 'option_form', 'help_conditions']) ok(!!M.alignment[k], `alignment.${k}`);
for (const k of ['genre_structure', 'length', 'vocabulary', 'knowledge', 'inference', 'option_cues']) ok(!!M.remaining_differences[k], `differences.${k}`);

console.log(fails.length ? `RESULT FAIL (${fails.length})` : 'RESULT PASS');
process.exit(fails.length ? 1 : 0);
