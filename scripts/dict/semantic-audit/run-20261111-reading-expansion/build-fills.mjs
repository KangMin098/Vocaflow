// scripts/dict/semantic-audit/run-20261111-reading-expansion/build-fills.mjs
// Offline only. Consumes completed, directly judged chunks and a read-only DB snapshot.
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { gateCollocations, gateSynonyms, gateIpa } from '../../w0906-fill-gates.mjs'

const dir = path.dirname(fileURLToPath(import.meta.url))
const batch = process.argv[2] ?? 'fills'
assert.ok(/^[a-z][a-z0-9-]{0,31}$/.test(batch), 'Invalid batch name')
const read = name => JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8'))
const write = (name, value) => fs.writeFileSync(path.join(dir, name), value)
const dump = (name, value) => write(name, JSON.stringify(value, null, 2) + '\n')
const before = new Map(read('fills.before.json').map(row => [row.word, row]))
const gates = { collocations: gateCollocations, synonyms: gateSynonyms, ipa: gateIpa }
const contextKeys = ['pos', 'primary_pos', 'meaning_ko', 'meanings_ko', 'senses', 'example_en', 'example_ko', 'korean_learner_note']
const plan = []
const seen = new Set()
let judged = 0
let withheld = 0
let chunks = 0
const cohort = read(`${batch}.cohort.json`)
for (const entry of cohort) {
  const filename = entry.file
  assert.ok(/^chunk-\d{3}\.out\.json$/.test(filename))
  assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(dir, filename))).digest('hex'), entry.sha256, `Frozen cohort changed: ${filename}`)
  const input = read(filename.replace('.out', ''))
  const output = read(filename)
  assert.equal(output.length, input.length, filename)
  chunks++
  for (let i = 0; i < input.length; i++) {
    const row = output[i]
    const original = input[i]
    assert.equal(row.word, original.word, filename)
    assert.ok(!seen.has(row.word), `duplicate ${row.word}`)
    seen.add(row.word)
    judged++
    assert.ok(['no_obvious_issue', 'hold', 'fix'].includes(row.verdict))
    assert.deepEqual([...Object.keys(row.fills ?? {}), ...Object.keys(row.skips ?? {})].sort(), [...(original.need ?? [])].sort(), row.word)
    if (row.verdict !== 'no_obvious_issue') { withheld++; continue }
    if (!Object.keys(row.fills ?? {}).length) continue
    const snapshot = before.get(row.word)
    assert.ok(snapshot && snapshot.archived !== true, row.word)
    for (const key of ['pos', 'primary_pos', 'meaning_ko', 'example_en', 'example_ko', 'korean_learner_note']) assert.deepEqual(snapshot[key], original[key], `${row.word}:${key}: stale input`)
    assert.deepEqual(snapshot.meanings_ko == null ? null : snapshot.meanings_ko.map(m => ({pos: m.pos, meaning: m.meaning})), original.meanings, `${row.word}: meanings drift`)
    const item = { word: row.word, context: Object.fromEntries(contextKeys.map(k => [k, snapshot[k]])), old_values: {}, new_values: {} }
    for (const [key, value] of Object.entries(row.fills)) {
      assert.ok(Object.hasOwn(gates, key), key)
      const normalized = gates[key](value, row.word)
      assert.ok(normalized, `${row.word}: ${key} gate`)
      if (key !== 'ipa') assert.deepEqual(normalized, value, `${row.word}: lossy ${key}`)
      assert.ok(key === 'ipa' ? snapshot[key] == null || snapshot[key].trim() === '' : snapshot[key] == null || Array.isArray(snapshot[key]) && snapshot[key].length === 0, `${row.word}: existing ${key}`)
      item.old_values[key] = snapshot[key]
      item.new_values[key] = normalized
    }
    plan.push(item)
  }
}
assert.ok(plan.length > 0)
plan.sort((a, b) => a.word.localeCompare(b.word, 'en'))
dump(`${batch}.changes.json`, plan)
const literal = value => "'" + value.replaceAll("'", "''") + "'"
const json = JSON.stringify(plan)
assert.ok(!json.includes('$payload$'))
const label = 'dict-reading-expansion-20261111-fill' + (batch === 'fills' ? '' : '-' + batch)
for (const rollback of [false, true]) {
  const guard = rollback ? 'new_values' : 'old_values'
  const aim = rollback ? 'old_values' : 'new_values'
  const checkpoint = label + (rollback ? '-rollback' : '')
  const sql = `-- scripts/dict/semantic-audit/run-20261111-reading-expansion/${batch}.${rollback ? 'rollback' : 'apply'}.sql
-- ${plan.length} existing dictionary rows; missing collocations/synonyms/IPA only.
-- Excludes held/fix words. No row insertion/deletion, DDL, publication or personal/copy updates.
-- Source-context and target-value CAS; three sections MUST execute in separate transactions.
SELECT public.record_db_health_checkpoint(${literal(checkpoint)}, 'before', 'Reviewed reading dictionary gap fields');
-- transaction-boundary
DO $fill$
DECLARE
  payload jsonb := $payload$${json}$payload$::jsonb;
  matched integer;
  touched integer;
BEGIN
  PERFORM set_config('lock_timeout','5s',true);
  PERFORM 1 FROM public.shared_dictionary d JOIN jsonb_to_recordset(payload) AS p(word text) ON d.word=p.word ORDER BY d.word FOR UPDATE OF d;
  SELECT count(*) INTO matched FROM public.shared_dictionary d JOIN jsonb_to_recordset(payload) AS p(word text,context jsonb,old_values jsonb,new_values jsonb) ON d.word=p.word
  WHERE d.archived IS NOT TRUE
    AND NOT EXISTS (SELECT 1 FROM jsonb_each(p.context) e WHERE (to_jsonb(d)->e.key) IS DISTINCT FROM e.value)
    AND NOT EXISTS (SELECT 1 FROM jsonb_each(p.${guard}) e WHERE (to_jsonb(d)->e.key) IS DISTINCT FROM e.value);
  IF matched <> ${plan.length} THEN RAISE EXCEPTION 'Reading fill drift: expected ${plan.length}, found %', matched; END IF;
  UPDATE public.shared_dictionary d SET
    collocations = CASE WHEN p.${aim} ? 'collocations' THEN CASE WHEN p.${aim}->'collocations' = 'null'::jsonb THEN NULL ELSE ARRAY(SELECT jsonb_array_elements_text(p.${aim}->'collocations')) END ELSE d.collocations END,
    synonyms = CASE WHEN p.${aim} ? 'synonyms' THEN CASE WHEN p.${aim}->'synonyms' = 'null'::jsonb THEN NULL ELSE ARRAY(SELECT jsonb_array_elements_text(p.${aim}->'synonyms')) END ELSE d.synonyms END,
    ipa = CASE WHEN p.${aim} ? 'ipa' THEN p.${aim}->>'ipa' ELSE d.ipa END
  FROM jsonb_to_recordset(payload) AS p(word text,old_values jsonb,new_values jsonb) WHERE d.word=p.word;
  GET DIAGNOSTICS touched = ROW_COUNT;
  IF touched <> ${plan.length} THEN RAISE EXCEPTION 'Reading fill row count mismatch: %', touched; END IF;
END;
$fill$;
-- transaction-boundary
SELECT public.record_db_health_checkpoint(${literal(checkpoint)}, 'after', 'Reading gap values updated; verify exact targets');
SELECT status,count(*) FROM public.db_health_checkpoint_diff(${literal(checkpoint)}) GROUP BY status ORDER BY status;
`
  const filename = `${batch}.${rollback ? 'rollback' : 'apply'}.sql`
  if (fs.existsSync(path.join(dir, `${batch}.applied.json`))) assert.equal(sql, fs.readFileSync(path.join(dir, filename), 'utf8').replaceAll('\r\n', '\n'), 'Cannot revise an already applied SQL batch')
  write(filename, sql)
}
const count = field => plan.filter(row => Object.hasOwn(row.new_values, field)).length
const hash = filename => crypto.createHash('sha256').update(fs.readFileSync(path.join(dir, filename))).digest('hex')
const summary = { status: fs.existsSync(path.join(dir, `${batch}.applied.json`)) ? 'APPLIED_DB_VALUES_VERIFIED' : 'PREPARED_NOT_APPROVED', completed_chunks: chunks, judged_words: judged, withheld_words: withheld, rows: plan.length, fields: { collocations: count('collocations'), synonyms: count('synonyms'), ipa: count('ipa') }, apply_sha256: hash(`${batch}.apply.sql`), rollback_sha256: hash(`${batch}.rollback.sql`) }
dump(`${batch}.scope.json`, summary)
console.log(JSON.stringify(summary, null, 2))
