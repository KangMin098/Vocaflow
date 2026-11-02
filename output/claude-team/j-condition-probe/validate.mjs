// output/claude-team/j-condition-probe/validate.mjs
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../..');
const errs = [];
const ok = (c, m) => { if (!c) errs.push(m); else console.log('ok  ' + m); };
const sha = (p) => createHash('sha256').update(readFileSync(path.join(root, p))).digest('hex');
const probe = JSON.parse(readFileSync(path.join(here, 'probe.json'), 'utf8'));
const obs = JSON.parse(readFileSync(path.join(here, 'observer-instrument.json'), 'utf8'));
for (const k of ['snapshot', 'inquiry', 'usability_plan']) ok(sha(probe.inputs[k].path) === probe.inputs[k].sha256, `input hash ${k}`);
ok(obs.binds.usability_plan_sha256 === probe.inputs.usability_plan.sha256, 'observer binds same plan hash');
const snap = JSON.parse(readFileSync(path.join(root, probe.inputs.snapshot.path), 'utf8'));
ok(snap.answer === probe.inputs.snapshot.official_answer && snap.item_id === probe.item_id, 'snapshot answer/item binding');
ok(createHash('sha256').update(snap.passage).digest('hex') === probe.inputs.snapshot.passage_sha256, 'passage sha');
const inq = JSON.parse(readFileSync(path.join(root, probe.inputs.inquiry.path), 'utf8'));
const it = Array.isArray(inq.items) ? inq.items.find((x) => x.item_id === probe.item_id) : inq.items[probe.item_id];
ok(it && it.analysis_version === 5 && it.review === 'verified' && it.v3.units_hash === probe.inputs.inquiry.units_hash, 'analysis v5 verified units_hash');
for (const l of probe.review.source_unit_links.filter((l) => l.meaning_id)) {
  const m = it.v3.meanings.find((x) => x.id === l.meaning_id);
  ok(m && m.scope.kind === l.scope_kind && JSON.stringify(m.sentences) === JSON.stringify(l.sentences), `source link ${l.meaning_id}`);
}
const f = probe.front;
ok(f.options.length === 3, 'front has 3 options (plan §4)');
const ids = f.options.map((o) => o.id);
ok(ids.includes(probe.review.key) && probe.review.status === 'KEY', 'key is one front option');
const alts = probe.review.alternatives.map((a) => a.id).sort();
ok(JSON.stringify(alts) === JSON.stringify(ids.filter((i) => i !== probe.review.key).sort()), 'every non-key has a failure reason');
ok(probe.review.alternatives.every((a) => ['scope', 'negation_attachment'].includes(a.fails_by) && a.reason.length > 20), 'alternatives fail for scope/negation reason');
const frontStr = JSON.stringify(f);
for (const bad of ['key', 'rationale', 'answer', 'meaning_id', 'source_unit', 'sentences', 'm1', 'm2', 'm3', 'REVIEW', '정답'])
  ok(!frontStr.includes(bad), `front lacks "${bad}"`);
const banned = [probe.review.key_rationale, ...probe.review.alternatives.map((a) => a.reason), ...it.v3.meanings.map((m) => m.scope.note + m.meaning_ko), ...it.v3.choices.map((c) => c.decisive), it.principle.statement];
const W = 12; let leak = null;
for (const t of banned) for (let i = 0; i + W <= t.length; i++) { const s = t.slice(i, i + W); if (s.trim().length === W && frontStr.includes(s)) leak = s; }
ok(leak === null, 'front shares no 12-char span with review/source text' + (leak ? ` (${leak})` : ''));
ok(probe.data_collection === 'NOT_RUN' && obs.data_collection === 'NOT_RUN' && obs.records.length === 0, 'data NOT_RUN, no records');
ok(JSON.stringify(obs.per_task_fields.task_id.enum) === '[1,2,3,4,5]', 'observer covers 5 tasks');
ok(obs.non_scoring_conditions.length > 0 && obs.invalid_help_conditions.length > 0, 'non-scoring and invalid-help present');
if (errs.length) { console.error('FAIL\n' + errs.join('\n')); process.exit(1); }
console.log('PASS');
