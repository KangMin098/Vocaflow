// output/claude-team/trees-context-correction/validate.mjs
// 산출물 검증: 입력 해시 · 행 존재 · 패치 정확히 5개·허용 필드 · before 일치 · 깊은 사본에 적용 후 나머지 무변경.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';

const DIR = 'D:/workspace/Vocaflow/output/platform-audit-20261025/evidence/continuous-execution-20261027/usgs-qualification/';
const PIN = {
  'trees-recovered-independent-input.json': '64492b49d411aa272d013190f33c62d70291d2870adb9b42497b3a0f4d8ed268',
  'TREES_INDEPENDENT_REVIEW.md': '7ccc6c058c11203ac29831eda15b596524404d4610ecd33055c5630634e0724b',
};
const Q_KEY = 'toolu_01UDgFp4uzRFcUGfBUbLHCfx';
const S_KEY = 'toolu_01NTh4C8axdxDdhzkHFx26NC';
const sha = (b) => createHash('sha256').update(b).digest('hex');
const fails = [];
const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails.push(m); };

for (const [f, h] of Object.entries(PIN)) ok(sha(readFileSync(DIR + f)) === h, `input hash ${f}`);
const a = JSON.parse(readFileSync(new URL('./correction-artifact.json', import.meta.url), 'utf8'));
ok(isDeepStrictEqual(a.inputs, PIN), 'artifact records pinned input hashes');
ok(a.current_database_requeried === false && a.applied_to_db === false && a.r0_eligible === false,
  'current_database_requeried=false, applied_to_db=false, r0_eligible=false');

const orig = JSON.parse(readFileSync(DIR + 'trees-recovered-independent-input.json', 'utf8'));
const copy = structuredClone(orig);
const S = copy.inputs[S_KEY].rows[0];
const Q = copy.inputs[Q_KEY].rows;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

ok(Array.isArray(a.patches) && a.patches.length === 5, 'exactly 5 patches');
for (const p of a.patches) {
  const tag = `patch ${p.patch_no}`;
  ok(UUID.test(p.row_id) && p.input_sha256 === PIN['trees-recovered-independent-input.json'], `${tag} full row id ${p.row_id} + input sha`);
  for (const k of ['before', 'after', 'semantic_reason', 'review_status']) ok(typeof p[k] === 'string' && p[k].length > 0, `${tag} has ${k}`);
  ok((a.allowed_fields[p.target_kind] || []).includes(p.field_path), `${tag} allowed field ${p.target_kind}.${p.field_path}`);
  if (p.target_kind === 'shared_word') {
    const w = S.words.find((x) => x.row.id === p.row_id);
    ok(!!w && w.row.set_id === p.set_id && p.set_id === S.id, `${tag} row exists in set ${S.id}`);
    if (!w) continue;
    ok(w.row.meaning_ko === p.before, `${tag} before == input`);
    ok(p.after.startsWith(p.before) && p.after.length > p.before.length, `${tag} additive (original sense kept as prefix)`);
    w.row.meaning_ko = p.after;
  } else {
    const r = Q.find((x) => x.id === p.row_id);
    ok(!!r, `${tag} question row exists`);
    if (!r) continue;
    const k = JSON.parse(r.k);
    ok(k.rationale_ko === p.before, `${tag} before == input`);
    ok(k.answer === p.answer_unchanged, `${tag} answer unchanged (${k.answer})`);
    k.rationale_ko = p.after;
    r.k = JSON.stringify(k);
  }
}
const ids = new Set(a.patches.map((p) => p.row_id));
ok(ids.size === 5, 'patch rows distinct');

// 원본과 적용 사본의 전체 차이: 정확히 패치한 5곳뿐이어야 한다.
const diffs = [];
const walk = (x, y, path) => {
  if (isDeepStrictEqual(x, y)) return;
  if (x && y && typeof x === 'object' && typeof y === 'object') {
    for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) walk(x[k], y[k], `${path}.${k}`);
  } else diffs.push(path);
};
walk(orig, copy, '$');
ok(diffs.length === 5, `diff paths after apply = ${diffs.length}`);
for (const d of diffs) ok(/\.row\.meaning_ko$/.test(d) || new RegExp(`^\\$\\.inputs\\.${Q_KEY}\\.rows\\.\\d+\\.k$`).test(d), `diff path allowed ${d}`);
for (const r of Q.filter((x) => ids.has(x.id))) {
  const o = JSON.parse(orig.inputs[Q_KEY].rows.find((y) => y.id === r.id).k);
  const n = JSON.parse(r.k);
  delete o.rationale_ko; delete n.rationale_ko;
  ok(isDeepStrictEqual(o, n), `question ${r.id} k keys other than rationale_ko unchanged`);
}
const t = JSON.parse(Q.find((x) => x.id === '5308d884-d403-487c-93b0-23a7a5a9e584').k);
const tp = JSON.parse(Q.find((x) => x.id === '0000b6c4-5974-40e7-b682-38abd0efbb9c').k);
ok(t.answer === 1 && tp.answer === 3, 'title answer 1, topic answer 3');
ok(S.words.find((x) => x.row.word === 'canopy').row.example_en.includes('rainforest'), 'rainforest canopy example preserved');
ok(!ids.has('111eabb1-3796-4cb6-a9f6-93bdb16b102f'), 'grammar_fix while item not patched');
console.log(fails.length ? `RESULT FAIL (${fails.length})` : 'RESULT PASS');
process.exit(fails.length ? 1 : 0);
