// scripts/dict/w0906-fill/run-20261111-synonyms/verify-sql-isolated.test.mjs
// Executes exact proposal SQL in local memory. Live triggers, RLS and contention are not simulated.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'

const webRequire = createRequire(path.resolve('apps/web/package.json'))
const { PGlite } = webRequire('@electric-sql/pglite')
const dir = import.meta.dirname
const read = (name) => JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8'))
const plan = read('changes.json')
const baseline = new Map(read('before.json').map((row) => [row.word, row]))
const semantic = new Map(read('semantic-before.json').map((row) => [row.word, row]))
const applySql = fs.readFileSync(path.join(dir, 'apply.sql'), 'utf8')
const rollbackSql = fs.readFileSync(path.join(dir, 'rollback.sql'), 'utf8')
const sections = (sql) => {
  const parts = sql.split('-- transaction-boundary\n')
  assert.equal(parts.length, 3, 'checkpoint/data/checkpoint need separate transactions')
  return parts
}
async function execute(db, sql) {
  for (const part of sections(sql)) await db.exec(part)
}
const dataOnly = (sql) => sections(sql)[1]

async function fixture(withTimestampTrigger = true) {
  const db = new PGlite()
  await db.exec(`
    CREATE TABLE public.shared_dictionary (
      word text PRIMARY KEY, archived boolean, updated_at timestamptz,
      meaning_ko text, example_en text, pos text, primary_pos text,
      collocations text[], korean_learner_note text, ipa text,
      meanings_ko jsonb, senses jsonb, synonyms text[], unrelated text DEFAULT 'preserve'
    );
    CREATE TABLE public.observed (label text, phase text, measured_at timestamptz DEFAULT now());
    CREATE FUNCTION public.record_db_health_checkpoint(text,text,text) RETURNS void
    LANGUAGE sql AS 'INSERT INTO public.observed(label,phase) VALUES ($1,$2)';
    CREATE FUNCTION public.db_health_checkpoint_diff(text) RETURNS TABLE(status text)
    LANGUAGE sql AS $$ SELECT 'same'::text $$;
  `)
  if (withTimestampTrigger) await db.exec(`
    CREATE FUNCTION public.touch_dictionary() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN NEW.updated_at := clock_timestamp(); RETURN NEW; END $$;
    CREATE TRIGGER touch_dictionary BEFORE UPDATE ON public.shared_dictionary
    FOR EACH ROW EXECUTE FUNCTION public.touch_dictionary();
  `)
  const rows = plan.map(({ word }) => ({
    ...baseline.get(word), archived: false,
    ...semantic.get(word), unrelated: 'preserve',
  }))
  rows.push({ word: '__outside_batch__', meaning_ko: 'outside', unrelated: 'outside' })
  await db.query('INSERT INTO public.shared_dictionary SELECT * FROM jsonb_populate_recordset(NULL::public.shared_dictionary,$1::jsonb)', [JSON.stringify(rows)])
  return db
}

async function snapshot(db) {
  return (await db.query('SELECT to_jsonb(d) AS value FROM public.shared_dictionary d ORDER BY word')).rows.map((row) => row.value)
}
const valuesOnly = (rows) => rows.map(({ updated_at, ...values }) => values)

test('exact SQL applies the complete plan, preserves other keys, and rolls back original values', async () => {
  const db = await fixture()
  try {
    const before = await snapshot(db)
    await execute(db, applySql)
    const after = await snapshot(db)
    const afterByWord = new Map(after.map((row) => [row.word, row]))
    for (const row of plan) {
      for (const [key, value] of Object.entries(row.new_values)) assert.deepEqual(afterByWord.get(row.word)[key], value, `${row.word}.${key}`)
    }
    for (const old of before) {
      const changed = plan.find((row) => row.word === old.word)
      for (const [key, value] of Object.entries(old)) {
        if (key !== 'updated_at' && (!changed || !(key in changed.new_values))) assert.deepEqual(afterByWord.get(old.word)[key], value, `${old.word}.${key} preserved`)
      }
    }
    assert.equal((await db.query('SELECT count(*)::int AS n FROM public.observed')).rows[0].n, 2)
    const times = (await db.query('SELECT measured_at::text AS t FROM public.observed ORDER BY phase')).rows
    assert.notEqual(times[0].t, times[1].t, 'measurements must have distinct transaction timestamps')
    await assert.rejects(db.exec(dataOnly(applySql)), /Dictionary batch drift/)
    assert.deepEqual(await snapshot(db), after, 'replay changes nothing')
    await execute(db, rollbackSql)
    assert.deepEqual(valuesOnly(await snapshot(db)), valuesOnly(before), 'rollback restores values while timestamp trigger still runs')
    assert.equal((await db.query('SELECT count(*)::int AS n FROM public.observed')).rows[0].n, 4)
  } finally { await db.close() }
})

test('changed source context aborts all data changes and leaves only the before observation', async () => {
  const db = await fixture()
  try {
    await db.query('UPDATE public.shared_dictionary SET meaning_ko=$1 WHERE word=$2', ['changed source context', plan[0].word])
    const before = await snapshot(db)
    await assert.rejects(execute(db, applySql), /Dictionary batch drift/)
    assert.deepEqual(await snapshot(db), before)
    assert.deepEqual((await db.query('SELECT phase FROM public.observed')).rows, [{ phase: 'before' }])
  } finally { await db.close() }
})

test('unrelated enrichment and timestamp changes are preserved without invalidating source context', async () => {
  const db = await fixture()
  try {
    await db.query('UPDATE public.shared_dictionary SET korean_learner_note=$1,ipa=$2,collocations=$3 WHERE word=$4', ['concurrent note', 'concurrent IPA', ['concurrent collocation'], plan[0].word])
    const before = await snapshot(db)
    await execute(db, applySql)
    const changed = (await snapshot(db)).find((row) => row.word === plan[0].word)
    assert.equal(changed.korean_learner_note, 'concurrent note')
    assert.equal(changed.ipa, 'concurrent IPA')
    assert.deepEqual(changed.collocations, ['concurrent collocation'])
    await execute(db, rollbackSql)
    assert.deepEqual(valuesOnly(await snapshot(db)), valuesOnly(before))
  } finally { await db.close() }
})

test('nested source changes are rejected without relying on the row timestamp', async () => {
  const db = await fixture(false)
  try {
    const row = plan.find((entry) => 'synonyms' in entry.new_values)
    await db.query("UPDATE public.shared_dictionary SET meanings_ko=jsonb_set(meanings_ko,'{0,example}',to_jsonb('changed example'::text),true) WHERE word=$1", [row.word])
    const before = await snapshot(db)
    await assert.rejects(db.exec(dataOnly(applySql)), /Dictionary batch drift/)
    assert.deepEqual(await snapshot(db), before)
  } finally { await db.close() }
})

test('value drift without timestamp change is protected in apply and rollback', async () => {
  const db = await fixture(false)
  try {
    const row = plan.find((entry) => 'synonyms' in entry.new_values)
    await db.query('UPDATE public.shared_dictionary SET synonyms=$1 WHERE word=$2', [['another writer'], row.word])
    const drift = await snapshot(db)
    await assert.rejects(db.exec(dataOnly(applySql)), /Dictionary batch drift/)
    assert.deepEqual(await snapshot(db), drift)
    await db.query('UPDATE public.shared_dictionary SET synonyms=$1 WHERE word=$2', [row.old_values.synonyms, row.word])
    await execute(db, applySql)
    await db.query('UPDATE public.shared_dictionary SET synonyms=$1 WHERE word=$2', [['later writer'], row.word])
    const later = await snapshot(db)
    await assert.rejects(db.exec(dataOnly(rollbackSql)), /Dictionary batch drift/)
    assert.deepEqual(await snapshot(db), later)
  } finally { await db.close() }
})

test('same-transaction checkpoints reproduce the actual now() collision', async () => {
  const db = await fixture()
  try {
    await db.exec("DO $$ BEGIN PERFORM public.record_db_health_checkpoint('probe','before','probe'); PERFORM public.record_db_health_checkpoint('probe','after','probe'); END $$;")
    assert.equal((await db.query('SELECT count(DISTINCT measured_at)::int AS n FROM public.observed')).rows[0].n, 1)
  } finally { await db.close() }
})
