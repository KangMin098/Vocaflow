// scripts/dict/semantic-audit/run-20261111-reading-expansion/reading-final-repairs/verify-sql-isolated.test.mjs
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
const copies = read('propagation-changes.json')
const copyBaseline = read('propagation-before-all.json')
const semantic = new Map()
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
      meaning_ko text, example_en text, example_ko text, pos text, primary_pos text,
      collocations text[], korean_learner_note text, ipa text,
      meanings_ko jsonb, senses jsonb, synonyms text[], unrelated text DEFAULT 'preserve'
    );
    CREATE TABLE public.shared_word_sets (id uuid PRIMARY KEY, is_published boolean);
    CREATE TABLE public.shared_words (
      id uuid PRIMARY KEY, set_id uuid, word text, lemma text, meaning_ko text,
      definitions_ko_full jsonb, part_of_speech text, example_en text, source_sentence text,
      pronunciation text, unrelated text DEFAULT 'preserve'
    );
    CREATE TABLE public.vocabularies (id text PRIMARY KEY, meaning_ko text);
    INSERT INTO public.vocabularies VALUES ('personal','learner meaning');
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
  await db.query('INSERT INTO public.shared_words SELECT * FROM jsonb_populate_recordset(NULL::public.shared_words,$1::jsonb)', [JSON.stringify(copyBaseline.map((row) => ({ ...row, pronunciation: 'preserve pronunciation', unrelated: 'preserve' })))])
  for (const id of new Set(copyBaseline.map((row) => row.set_id))) await db.query('INSERT INTO public.shared_word_sets VALUES ($1,true)', [id])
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
    const copyBefore = await snapshotCopies(db)
    await execute(db, applySql)
    const after = await snapshot(db)
    const copyAfter = await snapshotCopies(db)
    for (const row of copies) for (const [key, value] of Object.entries(row.new_values)) assert.deepEqual(copyAfter.find((copy) => copy.id === row.id)[key], value)
    for (const old of copyBefore) {
      const changed = copies.find((row) => row.id === old.id)
      for (const [key, value] of Object.entries(old)) if (!changed || !(key in changed.new_values)) assert.deepEqual(copyAfter.find((row) => row.id === old.id)[key], value)
    }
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
    assert.deepEqual(await snapshotCopies(db), copyBefore)
    assert.deepEqual((await db.query('SELECT * FROM public.vocabularies')).rows, [{ id: 'personal', meaning_ko: 'learner meaning' }])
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
    const row = plan[0]
    await db.query("UPDATE public.shared_dictionary SET meanings_ko=jsonb_set(meanings_ko,'{0,example}',to_jsonb('changed example'::text),true) WHERE word=$1", [row.word])
    const before = await snapshot(db)
    await assert.rejects(db.exec(dataOnly(applySql)), /Dictionary batch drift/)
    assert.deepEqual(await snapshot(db), before)
  } finally { await db.close() }
})

test('value drift without timestamp change is protected in apply and rollback', async () => {
  const db = await fixture(false)
  try {
    const row = plan[0]
    const column = Object.keys(row.new_values)[0]
    const json = ['meanings_ko', 'senses'].includes(column)
    const change = (value) => db.query(`UPDATE public.shared_dictionary SET ${column}=$1${json ? '::jsonb' : ''} WHERE word=$2`, [json ? JSON.stringify(value) : value, row.word])
    await change(json ? { drift: 'another writer' } : 'another writer')
    const drift = await snapshot(db)
    await assert.rejects(db.exec(dataOnly(applySql)), /Dictionary batch drift/)
    assert.deepEqual(await snapshot(db), drift)
    await change(row.old_values[column])
    await execute(db, applySql)
    await change(json ? { drift: 'later writer' } : 'later writer')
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

async function snapshotCopies(db) {
  return (await db.query('SELECT * FROM public.shared_words ORDER BY id')).rows
}

test('copy drift aborts both tables atomically', async () => {
  const db = await fixture()
  try {
    await db.query('UPDATE public.shared_words SET meaning_ko=$1 WHERE id=$2', ['another meaning', copies[0].id])
    const before = await snapshot(db)
    const copyBefore = await snapshotCopies(db)
    await assert.rejects(db.exec(dataOnly(applySql)), /batch drift/)
    assert.deepEqual(await snapshot(db), before)
    assert.deepEqual(await snapshotCopies(db), copyBefore)
  } finally { await db.close() }
})

test('copy source drift and unpublished sets prevent changes', async () => {
  const db = await fixture()
  try {
    await db.query('UPDATE public.shared_words SET example_en=$1 WHERE id=$2', ['changed example', copies[0].id])
    const before = await snapshot(db)
    await assert.rejects(db.exec(dataOnly(applySql)), /batch drift/)
    assert.deepEqual(await snapshot(db), before)
    await db.query('UPDATE public.shared_words SET example_en=$1 WHERE id=$2', [copyBaseline.find((row) => row.id === copies[0].id).example_en, copies[0].id])
    await db.query('UPDATE public.shared_word_sets SET is_published=false WHERE id=$1', [copies[0].set_id])
    await assert.rejects(db.exec(dataOnly(applySql)), /batch drift/)
    assert.deepEqual(await snapshot(db), before)
  } finally { await db.close() }
})

test('later copy edits stop the entire rollback and preserve pronunciation', async () => {
  const db = await fixture()
  try {
    await db.query('UPDATE public.shared_words SET pronunciation=$1 WHERE id=$2', ['concurrent pronunciation', copies[0].id])
    await execute(db, applySql)
    assert.equal((await snapshotCopies(db)).find((row) => row.id === copies[0].id).pronunciation, 'concurrent pronunciation')
    await db.query('UPDATE public.shared_words SET meaning_ko=$1 WHERE id=$2', ['later meaning', copies[0].id])
    const before = await snapshot(db)
    const copyBefore = await snapshotCopies(db)
    await assert.rejects(db.exec(dataOnly(rollbackSql)), /batch drift/)
    assert.deepEqual(await snapshot(db), before)
    assert.deepEqual(await snapshotCopies(db), copyBefore)
  } finally { await db.close() }
})
