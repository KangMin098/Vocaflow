// scripts/dict/semantic-audit/run-20261111-hold-followup/prepare-proposal.mjs
// Compose reviewed text-leaf repairs and explicitly reviewed public-copy changes offline.
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'

const dir = import.meta.dirname
const dest = path.join(dir, 'proposal')
assert(!fs.existsSync(path.join(dest, 'applied.json')), 'Applied proposals are immutable')
const validation = spawnSync(process.execPath, [path.join(dir, 'validate-outputs.mjs')], { encoding: 'utf8' })
assert.equal(validation.status, 0, validation.stdout + validation.stderr)
assert.equal(JSON.parse(validation.stdout).complete, true, 'All 1,051 words must be reviewed')
const read = (name) => JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8'))
const before = new Map(read('before.json').map((row) => [row.word, row]))
const patches = [], copies = [], reviews = []
for (const owner of ['root', 'vocab', 'library', 'learning']) {
  patches.push(...read(`${owner}-patches.json`))
  const original = read(`${owner}-copies.before.json`)
  const review = read(`${owner}-copies.review.json`)
  assert.equal(original.length, review.length)
  assert.equal(new Set(review.map((row) => row.id)).size, review.length)
  for (const item of review) {
    const row = original.find((value) => value.id === item.id)
    assert(row && item.why && ['propagate', 'exclude'].includes(item.decision))
    assert(Array.isArray(item.changes))
    assert.equal(item.changes.length > 0, item.decision === 'propagate')
    const columns = new Set()
    for (const change of item.changes) {
      assert(['meaning_ko', 'example_en', 'part_of_speech'].includes(change.column))
      assert(!columns.has(change.column))
      columns.add(change.column)
      assert.deepEqual(row[change.column], change.from)
      assert(typeof change.to === 'string' && change.to.trim().length && !change.to.includes('\uFFFD'))
      assert.notDeepEqual(change.from, change.to)
    }
  }
  copies.push(...original); reviews.push(...review)
}
assert.equal(new Set(patches.map((row) => row.word)).size, patches.length)
assert.equal(new Set(copies.map((row) => row.id)).size, copies.length)
fs.mkdirSync(dest, { recursive: true })
const dump = (name, value) => fs.writeFileSync(path.join(dest, name), `${JSON.stringify(value, null, 2)}\n`)
dump('semantic-patches.json', patches)
dump('before.json', patches.map((row) => { assert(before.has(row.word)); return before.get(row.word) }))
dump('propagation-before-all.json', copies)
dump('propagation-extra.json', [])
dump('propagation-candidates.json', { candidates: reviews.filter((row) => row.decision === 'propagate').map((row) => ({ before: copies.find((copy) => copy.id === row.id), why: row.why, changes: row.changes })) })
dump('propagation-exclusions.json', reviews.filter((row) => row.decision === 'exclude').map((row) => ({ id: row.id, why: row.why })))
const template = path.join(dir, '../run-20261111-reading-expansion/reading-final-repairs')
for (const name of ['build-proposal.py', 'verify-sql-isolated.test.mjs']) {
  let source = fs.readFileSync(path.join(template, name), 'utf8')
    .replaceAll('run-20261111-reading-expansion/reading-final-repairs/', 'run-20261111-hold-followup/proposal/')
    .replaceAll('dict-reading-final-repairs-20261111', 'dict-hold-followup-20261111')
  if (name === 'build-proposal.py') source = source.replace("p=Path(__file__).parent", "p=Path(__file__).parent\nassert not (p/'applied.json').exists(), 'Applied SQL must remain immutable'")
  fs.writeFileSync(path.join(dest, name), source)
}
console.log(JSON.stringify({ dictionary_words: patches.length, paths: patches.reduce((n, row) => n + row.changes.length, 0), public_copies_reviewed: copies.length, copy_rows: reviews.filter((row) => row.decision === 'propagate').length, copy_fields: reviews.reduce((n, row) => n + row.changes.length, 0), excluded: reviews.filter((row) => row.decision === 'exclude').length }))
