// scripts/dict/semantic-audit/run-20261111-reading-expansion/verify-fills-isolated.test.mjs
// Isolated PostgreSQL semantics only; no live DB, authorization or RLS claims.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
const require = createRequire(path.resolve('apps/web/package.json'))
const { PGlite } = require('@electric-sql/pglite')
const dir = path.dirname(fileURLToPath(import.meta.url))
const batch = process.env.DICT_READING_BATCH ?? 'fills'
assert.ok(/^[a-z][a-z0-9-]{0,31}$/.test(batch))
const read = name => fs.readFileSync(path.join(dir, name), 'utf8')
const plan = JSON.parse(read(`${batch}.changes.json`))
const snapshots = new Map(JSON.parse(read('fills.before.json')).map(r => [r.word, r]))
const apply = read(`${batch}.apply.sql`).split('-- transaction-boundary')[1]
const rollback = read(`${batch}.rollback.sql`).split('-- transaction-boundary')[1]
const literal = value => "'" + value.replaceAll("'", "''") + "'"
async function fixture() {
  const db = new PGlite()
  await db.exec(`CREATE TABLE public.shared_dictionary(word text PRIMARY KEY,pos text,primary_pos text,meaning_ko text,example_en text,example_ko text,korean_learner_note text,meanings_ko jsonb,senses jsonb,collocations text[],synonyms text[],ipa text,archived boolean,extra_tags text);
  INSERT INTO public.shared_dictionary SELECT word,pos,primary_pos,meaning_ko,example_en,example_ko,korean_learner_note,meanings_ko,senses,collocations,synonyms,ipa,archived,'original' FROM jsonb_to_recordset(${literal(JSON.stringify(plan.map(p => snapshots.get(p.word))))}::jsonb) AS r(word text,pos text,primary_pos text,meaning_ko text,example_en text,example_ko text,korean_learner_note text,meanings_ko jsonb,senses jsonb,collocations text[],synonyms text[],ipa text,archived boolean);`)
  return db
}
async function state(db) { return (await db.query('SELECT * FROM public.shared_dictionary ORDER BY word')).rows }
async function guarded(db, sql) {
  try { await db.exec(sql) } catch (error) { await db.exec('ROLLBACK'); throw error }
}
test('exact generated SQL fills every target and restores null versus empty arrays', async () => {
  const db = await fixture()
  try {
    const before = await state(db)
    await guarded(db, apply)
    const after = new Map((await state(db)).map(r => [r.word, r]))
    for (const p of plan) for (const [key, value] of Object.entries(p.new_values)) assert.deepEqual(after.get(p.word)[key], value, `${p.word}:${key}`)
    await guarded(db, rollback)
    assert.deepEqual(await state(db), before)
  } finally { await db.close() }
})
test('changed meaning rejects the entire batch atomically', async () => {
  const db = await fixture()
  try {
    await db.exec(`UPDATE public.shared_dictionary SET meaning_ko='changed' WHERE word=${literal(plan.at(-1).word)}`)
    const before = await state(db)
    await assert.rejects(guarded(db, apply), /Reading fill drift/)
    assert.deepEqual(await state(db), before)
  } finally { await db.close() }
})
test('changed nested sense rejects the batch', async () => {
  const db = await fixture()
  try {
    await db.exec(`UPDATE public.shared_dictionary SET senses='[{"sense_ko":"changed"}]'::jsonb WHERE word=${literal(plan[0].word)}`)
    const before = await state(db)
    await assert.rejects(guarded(db, apply), /Reading fill drift/)
    assert.deepEqual(await state(db), before)
  } finally { await db.close() }
})
test('filled target is protected and replay is rejected', async () => {
  const db = await fixture()
  try {
    await guarded(db, apply)
    const after = await state(db)
    await assert.rejects(guarded(db, apply), /Reading fill drift/)
    assert.deepEqual(await state(db), after)
  } finally { await db.close() }
})
test('unrelated metadata survives apply and rollback', async () => {
  const db = await fixture()
  try {
    await db.exec("UPDATE public.shared_dictionary SET extra_tags='another worker'")
    const before = await state(db)
    await guarded(db, apply)
    await guarded(db, rollback)
    assert.deepEqual(await state(db), before)
  } finally { await db.close() }
})
test('archived target rejects the batch', async () => {
  const db = await fixture()
  try {
    await db.exec(`UPDATE public.shared_dictionary SET archived=true WHERE word=${literal(plan[0].word)}`)
    const before = await state(db)
    await assert.rejects(guarded(db, apply), /Reading fill drift/)
    assert.deepEqual(await state(db), before)
  } finally { await db.close() }
})
test('rollback refuses drift instead of erasing a later correction', async () => {
  const db = await fixture()
  try {
    await guarded(db, apply)
    const p = plan.find(p => Object.hasOwn(p.new_values, 'ipa'))
    await db.exec(`UPDATE public.shared_dictionary SET ipa='later correction' WHERE word=${literal(p.word)}`)
    const before = await state(db)
    await assert.rejects(guarded(db, rollback), /Reading fill drift/)
    assert.deepEqual(await state(db), before)
  } finally { await db.close() }
})
