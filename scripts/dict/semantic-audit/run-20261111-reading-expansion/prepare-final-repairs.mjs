// scripts/dict/semantic-audit/run-20261111-reading-expansion/prepare-final-repairs.mjs
// Offline composition of complete, source-bound semantic and public-copy judgments.
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'

const root = import.meta.dirname
const dir = path.join(root, 'reading-final-repairs')
const load = (name) => JSON.parse(fs.readFileSync(path.join(root, name), 'utf8'))
const dump = (name, value) => fs.writeFileSync(path.join(dir, name), `${JSON.stringify(value, null, 2)}\n`)
assert(!fs.existsSync(path.join(dir, 'applied.json')), 'Applied proposals are immutable')
const patches = [], before = [], allCopies = [], reviews = []
const allowed = new Set(['meaning_ko', 'meanings_ko', 'senses', 'pos', 'primary_pos', 'example_en', 'example_ko', 'korean_learner_note'])
for (const owner of ['vocab', 'library', 'learning', 'root']) {
  const patch = load(`reading-${owner}-repairs.out.json`)
  const original = load(`reading-${owner}-repairs.before.json`)
  assert.equal(new Set(original.map((row) => row.word)).size, original.length)
  assert.equal(original.length, patch.length)
  for (const item of patch) {
    const row = original.find((value) => value.word === item.word)
    assert(row && row.archived !== true && item.sources.length && item.why)
    const paths = new Set()
    for (const change of item.changes) {
      assert(allowed.has(change.column) && typeof change.to === 'string')
      const key = JSON.stringify([change.column, change.path])
      assert(!paths.has(key), `${item.word}: duplicate path`)
      paths.add(key)
      let old = row[change.column]
      for (const part of change.path) old = old[part]
      assert.deepEqual(old, change.from, `${item.word}: original mismatch`)
      assert.notDeepEqual(change.from, change.to)
      assert(!change.to.includes('\uFFFD'))
    }
  }
  const copies = load(`reading-${owner}-copies.before.json`)
  const review = load(`reading-${owner}-copies.review.json`)
  assert.equal(review.length, copies.length)
  assert.equal(new Set(review.map((row) => row.id)).size, copies.length)
  for (const item of review) {
    const row = copies.find((value) => value.id === item.id)
    assert(row && item.why && ['propagate', 'exclude'].includes(item.decision))
    assert(Array.isArray(item.changes))
    if (item.decision === 'propagate') assert(item.changes.length)
    else assert.equal(item.changes.length, 0)
    const columns = new Set()
    for (const change of item.changes) {
      assert(['meaning_ko', 'example_en', 'part_of_speech'].includes(change.column))
      assert(!columns.has(change.column))
      columns.add(change.column)
      assert.deepEqual(row[change.column], change.from)
      assert(typeof change.to === 'string' && change.to.length && !change.to.includes('\uFFFD'))
      assert.notDeepEqual(change.from, change.to)
    }
  }
  patches.push(...patch); before.push(...original); allCopies.push(...copies); reviews.push(...review)
}
assert.equal(new Set(patches.map((row) => row.word)).size, patches.length)
assert.equal(new Set(allCopies.map((row) => row.id)).size, allCopies.length)
fs.mkdirSync(dir, { recursive: true })
dump('before.json', before)
dump('semantic-patches.json', patches)
dump('propagation-before-all.json', allCopies)
dump('propagation-extra.json', [])
dump('propagation-candidates.json', { candidates: reviews.filter((row) => row.decision === 'propagate').map((row) => ({ before: allCopies.find((copy) => copy.id === row.id), changes: row.changes, why: row.why })) })
dump('propagation-exclusions.json', reviews.filter((row) => row.decision === 'exclude').map((row) => ({ id: row.id, why: row.why })))
for (const name of ['build-proposal.py', 'verify-sql-isolated.test.mjs']) {
  let source = fs.readFileSync(path.join(root, 'reading-repairs', name), 'utf8')
    .replaceAll('/reading-repairs/', '/reading-final-repairs/')
    .replaceAll('dict-reading-repairs-20261111', 'dict-reading-final-repairs-20261111')
  if (name === 'build-proposal.py') {
    const old = "changes=[c for c in changes if c['column'] not in columns]+overrides"
    assert(source.includes(old))
    source = source.replace(old, 'changes=overrides # Every final copy field requires its explicit context review')
    const lockAnchor = "  PERFORM 1 FROM public.shared_dictionary d JOIN jsonb_to_recordset(payload)"
    assert(source.includes(lockAnchor))
    source = source.replace(lockAnchor, "  PERFORM 1 FROM public.shared_word_sets s WHERE s.id IN (SELECT DISTINCT p.set_id FROM jsonb_to_recordset(copy_payload) AS p(set_id uuid)) ORDER BY s.id FOR SHARE OF s;\n" + lockAnchor)
  }
  fs.writeFileSync(path.join(dir, name), source)
}
console.log(JSON.stringify({ dictionary_words: patches.length, paths: patches.reduce((n, row) => n + row.changes.length, 0), public_copies_reviewed: allCopies.length, propagated: reviews.filter((row) => row.decision === 'propagate').length, excluded: reviews.filter((row) => row.decision === 'exclude').length }))
