// output/claude-team/r0-paired-reading-material/qualification/validate.mjs
// 검증: 고정 입력 해시 · T-0361 6개 불변 · rubric/qualification 결속·상태 · 합성 fixture 판정. 학습자 기록을 만들지 않는다.
import { readFileSync, writeFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { PINNED, RUBRIC_REVISION, sha, readPinned, buildRubric, buildQualification } from './build.mjs';
import { judgeAttempt, judgeSeries, VERDICT } from './judge.mjs';

const fails = []; let passes = 0;
const ok = (c, m) => { console.log(`${c ? "PASS" : "FAIL"} ${m}`); if (c) passes++; else fails.push(m); };
const load = (n) => JSON.parse(readFileSync(new URL(n, import.meta.url), 'utf8'));

const { t, d, root } = readPinned();
for (const [n, h] of Object.entries(PINNED.t0361)) ok(sha(t[n]) === h, `T-0361 ${n} byte-identical`);
ok(sha(root) === PINNED.root_public_input.sha256, 'Root public-input snapshot sha');
for (const [k, v] of Object.entries(PINNED.design)) ok(sha(d[k]) === v.sha256, `design authority ${k} sha`);
const d2 = d.D2_rev1_2_original.toString('utf8'), d2r = d.D2_rev1_2_codex_review.toString('utf8'), d3 = d.D3_rev1_0_original.toString('utf8');
ok(d2.includes('## 5. 공통 판정 규칙') && d2.includes('배타적 판정 우선순위'), 'D2 §5 order present in original');
ok(['C01', 'C04', 'C06', 'C08', 'C12', 'C13'].every((c) => d2r.includes(`|${c}|`)), 'D2 Codex C01–C13 rows present');
ok(d3.includes('C-RD1') && d3.includes('C-RD3'), 'D3 C-RD1/C-RD3 present');
const d3r = JSON.parse(d.D3_rev1_0_receipt.toString('utf8'));
ok(['S01', 'S02', 'S03'].every((s) => d3r.nonblocking_supplements.some((x) => x.id === s)), 'D3 S01–S03 present');
ok(d.D6_rev1_0_original.toString('utf8').includes('### 3.2 D2와 일치하는 판단 순서'), 'D6 §3.2 present');
const rev = d.T0361_root_review.toString('utf8');
ok(rev.includes('paraphrases') && rev.includes('unsupported positive recommendation'), 'Root T-0361 annotations present');

const RB = load('rubric.json'), Q = load('qualification.json');
ok(isDeepStrictEqual(RB, buildRubric(t)) && isDeepStrictEqual(Q, buildQualification(t)), 'rubric/qualification deterministic from pinned inputs');
const P = JSON.parse(t['learner-prompts.json']), K = JSON.parse(t['review-keys.json']), M = JSON.parse(t['manifest.json']);
ok(RB.units.length === 2, 'two units');
const byName = Object.fromEntries(RB.units.map((u) => [u.unit_name, u]));
ok(byName.grass.key === 2 && byName.spread.key === 4, 'keys Grass 2 / Spread 4');
for (const u of RB.units) {
  const p = P.items.find((x) => x.draft_id === u.draft_id), k = K.items.find((x) => x.draft_id === u.draft_id), e = M.excerpts[u.unit_name];
  ok(sha(p.passage) === u.excerpt_sha256_utf8 && u.excerpt_sha256_utf8 === e.excerpt_sha256_utf8, `${u.unit_name} excerpt sha bound`);
  ok(isDeepStrictEqual(u.options, p.choices) && u.options_sha256 === sha(JSON.stringify(p.choices)), `${u.unit_name} options bound`);
  ok(u.key === k.key && u.key_option_text === p.choices[k.key - 1], `${u.unit_name} key bound to review key`);
  ok(u.draft_id !== u.existing_published_item_id_not_used && u.draft_id !== u.source_article_id, `${u.unit_name} draft/source/published ids distinct`);
  ok(u.component_count === 1 && u.component_equals_whole_criterion === true && /partial_not_instantiated/.test(u.partial) && /local/.test(u.partial), `${u.unit_name} single component, partial local`);
}
ok(RB.rubric_revision === RUBRIC_REVISION && RB.t0361_commit === PINNED.t0361_commit, 'rubric revision + T-0361 commit');
const rbText = JSON.stringify({ ...RB, not_included: [] });
ok(!/"(subscore|score|global_score|threshold|pass_rate|sample_size|growth|mastery)"\s*:/.test(rbText), 'no subscore/score/threshold/growth fields');
ok(['reasoning_subscore', 'general_english_score', 'threshold', 'growth_claim'].every((x) => RB.not_included.includes(x)), 'exclusions declared');
const S = Q.statuses;
ok(S.empirical_pair_comparability === 'NOT_ESTABLISHED' && S.rights_additional_proof === 'NOT_PROVIDED' && S.person_exposure === 'UNKNOWN'
  && S.participants_consent === 'NOT_PROVIDED' && S.product_assessment_installation === 'NONE' && S.candidate === 'CANDIDATE_READY_FOR_FURTHER_QUALIFICATION', 'qualification statuses exact');
ok(isDeepStrictEqual(Q.known_differences, M.remaining_differences), 'known differences preserved from T-0361');
ok(Q.reviewer_annotations.length === 2 && Q.reviewer_annotations.every((a) => a.changes_key === false), 'reviewer annotations kept, keys unchanged');
ok(Q.current_database_requeried === false && Q.learner_records_created === false && Q.applied_to_db === false, 'no DB / learner records');
const pText = JSON.stringify(P);
ok(!/"(key|answer|rationale|quotes|source_url|title)"/.test(pText) && !pText.includes('voanews'), 'student material free of key/rationale/title/URL framing');

// 합성 fixture: 사람 식별자 없음, 파일에 시도 기록을 쓰지 않는다
const G = byName.grass, SP = byName.spread;
const base = (u, over = {}) => ({ attempt_record: true, draft_id: u.draft_id, person_bound: true, excerpt_sha256: u.excerpt_sha256_utf8,
  rubric_revision: RUBRIC_REVISION, rights: 'VERIFIED_FOR_USE', prior_exposure: 'NONE_VERIFIED', help_during: 'NONE', procedure: 'AS_SPECIFIED', response: u.key, ...over });
const cases = [
  ['grass correct valid choice', G, base(G), VERDICT.SUCCESS],
  ['spread correct valid choice', SP, base(SP), VERDICT.SUCCESS],
  ['grass wrong valid choice (secondary detail 1)', G, base(G, { response: 1 }), VERDICT.FAILURE],
  ['spread wrong valid choice 2', SP, base(SP, { response: 2 }), VERDICT.FAILURE],
  ['blank choice', G, base(G, { response: null }), VERDICT.HOLD],
  ['out-of-range choice 6', G, base(G, { response: 6 }), VERDICT.HOLD],
  ['non-integer partial choice', SP, base(SP, { response: '4?' }), VERDICT.HOLD],
  ['known attempt, response lost', G, base(G, { response_lost: true }), VERDICT.HOLD],
  ['known attempt, rubric revision lost', SP, base(SP, { rubric_revision: undefined }), VERDICT.HOLD],
  ['known attempt, person binding lost', G, base(G, { person_bound: false }), VERDICT.HOLD],
  ['no attempt', G, null, VERDICT.UNCONFIRMED],
  ['page visit only', G, { attempt_record: false, bound_result: false, visited: true }, VERDICT.UNCONFIRMED],
  ['bound result without start log (C10)', G, base(G, { attempt_record: false, bound_result: true }), VERDICT.SUCCESS],
  ['exposure verified none', SP, base(SP, { prior_exposure: 'NONE_VERIFIED' }), VERDICT.SUCCESS],
  ['exposure unknown', SP, base(SP, { prior_exposure: 'UNKNOWN' }), VERDICT.HOLD],
  ['exposure missing field', SP, base(SP, { prior_exposure: undefined }), VERDICT.HOLD],
  ['exposure known: read published article', G, base(G, { prior_exposure: 'PUBLISHED_ARTICLE_READ' }), VERDICT.HOLD],
  ['exposure known: published item answered', SP, base(SP, { prior_exposure: 'PUBLISHED_ITEM_ANSWERED' }), VERDICT.HOLD],
  ['help during attempt (glossary)', G, base(G, { help_during: 'GLOSSARY' }), VERDICT.HOLD],
  ['answer exposed during attempt', SP, base(SP, { help_during: 'ANSWER_REVEALED' }), VERDICT.HOLD],
  ['rights not verified (current status)', G, base(G, { rights: 'NOT_PROVIDED' }), VERDICT.HOLD],
  ['source revision mismatch', G, base(G, { excerpt_sha256: SP.excerpt_sha256_utf8 }), VERDICT.HOLD],
  ['unit identity mismatch', G, base(G, { draft_id: SP.draft_id }), VERDICT.HOLD],
];
for (const [name, u, a, want] of cases) ok(judgeAttempt(u, a).verdict === want, `fixture ${name} -> ${want}`);
ok(judgeAttempt(G, base(G, { response: null })).reasons.includes('REQUIRED_RESPONSE_INVALID_OR_BLANK'), 'blank is invalid evidence, not wrong');
const ex = judgeAttempt(G, base(G, { prior_exposure: 'UNKNOWN', help_during: 'ANSWER_REVEALED' })).reasons;
ok(ex.includes('EXPOSURE_UNKNOWN') && ex.includes('HELP_OR_ANSWER_EXPOSURE_ANSWER_REVEALED'), 'all hold reasons recorded');

// 시도 묶음
const sub = (id, ev) => ({ attempt_id: id, kind: 'submit', evidence: ev });
const multi = judgeSeries(G, [sub('A1', base(G)), sub('A2', base(G, { response: 3 })), sub('A3', base(G, { response_lost: true }))]);
ok(multi.attempts.map((x) => x.verdict).join() === [VERDICT.SUCCESS, VERDICT.FAILURE, VERDICT.HOLD].join(), 'multiple attempts preserved separately (success, failure, hold)');
ok(multi.aggregation === 'AGGREGATION_UNDETERMINED' && multi.series === null, 'no aggregation across attempts');
const reread = judgeSeries(SP, [{ attempt_id: 'B1', kind: 'view' }, { attempt_id: 'B1', kind: 'view' }, sub('B1', base(SP)), { attempt_id: 'B1', kind: 'view' }]);
ok(reread.attempts.length === 1 && reread.attempts[0].views === 3 && reread.attempts[0].verdict === VERDICT.SUCCESS, 'same-attempt reread not a new attempt');
ok(judgeSeries(G, [{ kind: 'view' }]).series === VERDICT.UNCONFIRMED, 'unbound views only -> unconfirmed');
ok(judgeSeries(G, [{ attempt_id: 'C1', kind: 'view' }]).attempts[0].verdict === VERDICT.HOLD, 'started attempt without submission -> hold');
ok(judgeSeries(G, [sub('D1', base(G)), sub('D1', base(G, { response: 1 }))]).attempts[0].verdict === VERDICT.HOLD, 'conflicting submissions same attempt -> hold');

const fx = { note: 'Synthetic fixtures only; no person identifiers; not learner records.', cases: cases.map(([n, , a, w]) => ({ name: n, attempt: a, expected: w })) };
writeFileSync(new URL('fixtures.json', import.meta.url), JSON.stringify(fx, null, 2) + '\n');
console.log(`\nRESULT ${fails.length ? 'FAIL' : 'PASS'} pass=${passes} fail=${fails.length}`);
process.exit(fails.length ? 1 : 0);
