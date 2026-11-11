// scripts/dict/w0906-fill/run-20261111-catalog/verify-sql-isolated.test.mjs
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

async function fixture() {
  const db = new PGlite()
  await db.exec(`
    CREATE TABLE public.shared_dictionary (
      word text PRIMARY KEY, archived boolean, updated_at timestamptz,
      meaning_ko text, example_en text, pos text, primary_pos text,
      collocations text[], korean_learner_note text, ipa text,
      meanings_ko jsonb, senses jsonb, unrelated text DEFAULT 'preserve'
    );
    CREATE TABLE public.observed (label text, phase text);
    CREATE FUNCTION public.record_db_health_checkpoint(text,text,text) RETURNS void
    LANGUAGE sql AS 'INSERT INTO public.observed VALUES ($1,$2)';
    CREATE FUNCTION public.db_health_checkpoint_diff(text) RETURNS TABLE(status text)
    LANGUAGE sql AS $$ SELECT 'same'::text $$;
  `)
  const rows = plan.map(({ word }) => ({
    ...baseline.get(word), archived: false,
    meanings_ko: [{ preserve: word }], senses: [{ preserve: word }],
    ...semantic.get(word), unrelated: 'preserve',
  }))
  rows.push({ word: '__outside_batch__', meaning_ko: 'outside', unrelated: 'outside' })
  await db.query('INSERT INTO public.shared_dictionary SELECT * FROM jsonb_populate_recordset(NULL::public.shared_dictionary,$1::jsonb)', [JSON.stringify(rows)])
  return db
}

async function snapshot(db) {
  return (await db.query('SELECT to_jsonb(d) AS value FROM public.shared_dictionary d ORDER BY word')).rows.map((row) => row.value)
}

test('exact SQL applies 913 words, preserves other keys, and rolls back original values', async () => {
  const db = await fixture()
  try {
    const before = await snapshot(db)
    await db.exec(applySql)
    const after = await snapshot(db)
    const afterByWord = new Map(after.map((row) => [row.word, row]))
    for (const row of plan) {
      for (const [key, value] of Object.entries(row.new_values)) assert.deepEqual(afterByWord.get(row.word)[key], value, `${row.word}.${key}`)
    }
    for (const old of before) {
      const changed = plan.find((row) => row.word === old.word)
      for (const [key, value] of Object.entries(old)) {
        if (!changed || !(key in changed.new_values)) assert.deepEqual(afterByWord.get(old.word)[key], value, `${old.word}.${key} preserved`)
      }
    }
    assert.equal((await db.query('SELECT count(*)::int AS n FROM public.observed')).rows[0].n, 2)
    await assert.rejects(db.exec(applySql), /Dictionary batch drift/)
    assert.deepEqual(await snapshot(db), after, 'replay changes nothing')
    await db.exec(rollbackSql)
    assert.deepEqual(await snapshot(db), before)
    assert.equal((await db.query('SELECT count(*)::int AS n FROM public.observed')).rows[0].n, 4)
  } finally { await db.close() }
})

test('changed revision aborts the whole batch before checkpoint writes', async () => {
  const db = await fixture()
  try {
    await db.query('UPDATE public.shared_dictionary SET updated_at=$1 WHERE word=$2', ['2030-01-01T00:00:00Z', plan[0].word])
    const before = await snapshot(db)
    await assert.rejects(db.exec(applySql), /Dictionary batch drift/)
    assert.deepEqual(await snapshot(db), before)
    assert.equal((await db.query('SELECT count(*)::int AS n FROM public.observed')).rows[0].n, 0)
  } finally { await db.close() }
})

test('value drift without timestamp change is protected in apply and rollback', async () => {
  const db = await fixture()
  try {
    const row = plan.find((entry) => 'korean_learner_note' in entry.new_values)
    await db.query('UPDATE public.shared_dictionary SET korean_learner_note=$1 WHERE word=$2', ['another writer', row.word])
    const drift = await snapshot(db)
    await assert.rejects(db.exec(applySql), /Dictionary batch drift/)
    assert.deepEqual(await snapshot(db), drift)
    await db.query('UPDATE public.shared_dictionary SET korean_learner_note=$1 WHERE word=$2', [row.old_values.korean_learner_note, row.word])
    await db.exec(applySql)
    await db.query('UPDATE public.shared_dictionary SET korean_learner_note=$1 WHERE word=$2', ['later writer', row.word])
    const later = await snapshot(db)
    await assert.rejects(db.exec(rollbackSql), /Dictionary batch drift/)
    assert.deepEqual(await snapshot(db), later)
  } finally { await db.close() }
})
