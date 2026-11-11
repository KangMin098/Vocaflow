// scripts/dict/semantic-audit/run-20261111-hold-followup/validate-outputs.mjs
// Offline source-bound validation only; content judgments remain the reviewers' work.
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'

const dir = import.meta.dirname
const read = (name) => JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8'))
const allowed = new Set(['meaning_ko', 'pos', 'primary_pos', 'example_en', 'example_ko', 'korean_learner_note', 'meanings_ko', 'senses'])
const names = fs.readdirSync(dir).filter((name) => /^(root|vocab|library|learning)-\d{2}\.out\.json$/.test(name)).sort()
const summary = { chunks: 0, words: 0, verdicts: { fix: 0, no_change: 0, hold: 0 }, paths: 0, failures: [] }
const seen = new Set()
for (const name of names) {
  try {
    const input = read(name.replace('.out', ''))
    const output = read(name)
    assert.equal(output.length, input.length)
    let paths = 0
    const counts = { fix: 0, no_change: 0, hold: 0 }
    for (let index = 0; index < input.length; index++) {
      const row = output[index], original = input[index].original
      assert.equal(row.word, input[index].word)
      assert(!seen.has(row.word), `${row.word}: duplicate reviewed word`)
      assert(['fix', 'no_change', 'hold'].includes(row.verdict))
      assert(typeof row.why === 'string' && row.why.length >= 10)
      assert(Array.isArray(row.changes) && Array.isArray(row.sources))
      if (row.verdict === 'fix') {
        assert(row.changes.length && row.sources.length)
        assert(row.sources.every((source) => typeof source === 'string' && /^https:\/\//.test(source)))
      } else assert.equal(row.changes.length, 0)
      const keys = new Set()
      for (const change of row.changes) {
        assert(allowed.has(change.column) && Array.isArray(change.path))
        assert(typeof change.to === 'string' && change.to.trim().length)
        assert(!/\uFFFD|\?{3,}/.test(change.to))
        assert.equal(['meanings_ko', 'senses'].includes(change.column), change.path.length > 0)
        const key = JSON.stringify([change.column, change.path])
        assert(!keys.has(key), `${row.word}: duplicate change path`)
        keys.add(key)
        let value = original[change.column]
        for (const part of change.path) {
          assert(value !== null && typeof value === 'object' && Object.hasOwn(value, part))
          value = value[part]
        }
        assert.deepEqual(value, change.from, `${row.word}: original drift`)
        assert(change.path.length === 0 || typeof value === 'string', 'Nested changes must target existing text leaves')
        assert.notDeepEqual(change.from, change.to)
      }
      paths += row.changes.length
      counts[row.verdict]++
    }
    for (const row of output) seen.add(row.word)
    summary.chunks++
    summary.words += output.length
    summary.paths += paths
    for (const key of Object.keys(counts)) summary.verdicts[key] += counts[key]
  } catch (error) { summary.failures.push({ name, error: error.message }) }
}
for (const owner of ['root', 'vocab', 'library', 'learning']) {
  if (!fs.existsSync(path.join(dir, `${owner}-patches.json`))) continue
  try {
    const patches = read(`${owner}-patches.json`)
    const fixes = names.filter((name) => name.startsWith(`${owner}-`)).flatMap(read).filter((row) => row.verdict === 'fix')
    assert.equal(patches.length, fixes.length)
    assert.equal(new Set(patches.map((row) => row.word)).size, patches.length)
    for (const patch of patches) {
      const fix = fixes.find((row) => row.word === patch.word)
      assert(fix)
      for (const key of ['why', 'sources', 'changes']) assert.deepEqual(patch[key], fix[key])
    }
  } catch (error) { summary.failures.push({ name: `${owner}-patches.json`, error: error.message }) }
}
summary.complete = summary.words === 1051 && summary.failures.length === 0
console.log(JSON.stringify(summary, null, 2))
if (summary.failures.length) process.exitCode = 1
