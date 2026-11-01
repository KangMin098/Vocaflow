// output/claude-team/trees-grammar-context/validate.mjs
// correction.json 을 고정 입력에 대어 기계 검증한다. DB 를 읽지 않는다.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const DIR = 'D:/workspace/Vocaflow/output/platform-audit-20261025/evidence/continuous-execution-20261027/usgs-qualification/';
const PIN = {
  'trees-recovered-independent-input.json': '64492b49d411aa272d013190f33c62d70291d2870adb9b42497b3a0f4d8ed268',
  'TREES_INDEPENDENT_REVIEW.md': '7ccc6c058c11203ac29831eda15b596524404d4610ecd33055c5630634e0724b',
};
const ID = '111eabb1-3796-4cb6-a9f6-93bdb16b102f';
const Q = 'toolu_01UDgFp4uzRFcUGfBUbLHCfx';
const PS = '81b5cf4b16c8248bbbd1ba00650a6cdda2d51dc7e5d032fcd83abe1f929cabe5';
const KS = 'bffa62e4078ec2649ee60f3c546ffb6c464d8a4493eb3ec4676ba2ef1118bebb';
const sha = (b) => createHash('sha256').update(b).digest('hex');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else fail++; console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); };

for (const [f, h] of Object.entries(PIN)) ok(sha(readFileSync(DIR + f)) === h, `input hash ${f}`);
const j = JSON.parse(readFileSync(DIR + 'trees-recovered-independent-input.json', 'utf8'));
const a = JSON.parse(readFileSync(new URL('./correction.json', import.meta.url), 'utf8'));
const rows = j.inputs[Q].rows.filter((r) => r.id === ID);
ok(rows.length === 1, 'exactly one source row for item');
const row = rows[0];
ok(sha(Buffer.from(row.p, 'utf8')) === PS && row.ps === PS, 'payload preimage sha');
ok(sha(Buffer.from(row.k, 'utf8')) === KS && row.ks === KS, 'answer-key preimage sha');
ok(a.item.row_id === ID && a.item.input_key === Q && a.item.type === 'grammar_fix', 'artifact targets exact item');
ok(a.item.payload_sha256 === PS && a.item.answer_key_sha256 === KS, 'artifact records pinned preimages');
ok(JSON.stringify(a.inputs) === JSON.stringify(PIN), 'artifact records pinned input hashes');
ok(a.original.payload === row.p && a.original.answer_key === row.k, 'original preserved verbatim');
const p = JSON.parse(row.p), k = JSON.parse(row.k);
ok(a.unchanged.stem === p.stem && a.unchanged.answer_text === k.text && k.text === 'that' && a.unchanged.rule === k.rule, 'stem/answer/rule unchanged');
ok((a.unchanged.options ?? null) === (p.options ?? null), 'options unchanged (none in source)');
ok(a.current_database_requeried === false && a.applied_to_db === false && a.r0_eligible === false, 'current_database_requeried=false, not applied, not eligible');
ok(a.proposed.field_path === 'k.explanation_ko' && a.proposed.before === k.explanation_ko, 'only k.explanation_ko proposed, before matches');
const t = a.target;
ok(p.stem.indexOf('those') === t.char_offset && p.stem.indexOf('those', t.char_offset + 1) === -1, 'target is the first/only "those"');
ok(p.stem.slice(0, t.char_offset) + 'that' + p.stem.slice(t.char_offset + 5) === t.repaired_sentence, 'repaired sentence = single-token replacement');
ok(t.char_offset < p.stem.indexOf('that was not the case'), 'target distinct from later "that was not the case"');
ok(a.proposed.after.includes(t.repaired_sentence), 'proposed explanation shows full repaired sentence');
ok(/found/.test(a.proposed.after) && /that절/.test(a.proposed.after) && /양보/.test(a.proposed.after), 'explains found + that-clause + concessive while');
ok(!/단수/.test(a.proposed.after) && !/수에 맞/.test(a.proposed.after), 'no singular-noun agreement claim');
ok(a.proposed.linguistic_descriptor === 'complementizer'
  && a.proposed.descriptor_status === 'LINGUISTIC_REVIEW_DESCRIPTOR_NOT_APPROVED_ENUM'
  && a.proposed.classification_consumer_compatibility === 'NEEDS_CONSUMER_REVIEW', 'allowlisted descriptors only');
const ALLOWED = ['field_path', 'before', 'after', 'semantic_reason', 'linguistic_descriptor', 'descriptor_status', 'original_rule_assessment', 'classification_consumer_compatibility'];
ok(Object.keys(a.proposed).every((x) => ALLOWED.includes(x)), 'no extra proposed keys');
console.log(`\nRESULT pass=${pass} fail=${fail}`);
process.exit(fail ? 1 : 0);
