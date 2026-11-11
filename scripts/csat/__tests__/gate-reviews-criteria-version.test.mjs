// scripts/csat/__tests__/gate-reviews-criteria-version.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { CRITERIA_VERSION } from '../gate-rules.mjs'

test('content verifier accepts explicit supported versions and legacy omission, rejecting malformed or future versions', t => {
  const temporaryRoot = path.resolve(os.tmpdir())
  const dir = fs.mkdtempSync(path.join(temporaryRoot, 'csat-criteria-test-'))
  t.after(() => {
    assert.equal(path.dirname(path.resolve(dir)), temporaryRoot)
    assert.ok(path.basename(dir).startsWith('csat-criteria-test-'))
    fs.rmSync(dir, { recursive: true, force: true })
  })
  const source = {
    id: '11111111-1111-1111-1111-111111111111', kind: 'content', basis: 'full',
    source_updated_at: '2026-09-25T00:00:00Z', body_sha256: 'a'.repeat(64),
  }
  const review = { ...source, verdict: 'reject', genre: 'reference', why: 'The full text consists of a directory rather than connected prose.' }
  const exported = path.join(dir, 'export.json')
  const reviewed = path.join(dir, 'review.json')
  fs.writeFileSync(exported, JSON.stringify([source]))
  const run = record => {
    fs.writeFileSync(reviewed, JSON.stringify([record]))
    const result = spawnSync(process.execPath, [fileURLToPath(new URL('../gate-reviews-verify.mjs', import.meta.url)), exported, reviewed], { encoding: 'utf8', windowsHide: true })
    assert.ifError(result.error)
    return { status: result.status, report: JSON.parse(result.stdout.trim()) }
  }
  assert.equal(run(review).status, 0, 'legacy version omission remains readable')
  for (let version = 1; version <= CRITERIA_VERSION; version++) {
    const result = run({ ...review, criteria_version: version })
    assert.equal(result.status, 0, JSON.stringify(result.report))
    assert.equal(result.report.ok, true)
  }
  for (const invalid of [null, 0, -1, 1.5, '6', true, {}, [], CRITERIA_VERSION + 1]) {
    const result = run({ ...review, criteria_version: invalid })
    assert.notEqual(result.status, 0, JSON.stringify(invalid))
    assert.equal(result.report.ok, false)
    assert.ok(result.report.problems.some(problem => problem.includes('criteria_version')))
  }
  assert.notEqual(run({ ...review, criteria_version: CRITERIA_VERSION, unexpected: true }).status, 0, 'unrelated extra keys remain blocked')
  assert.notEqual(run({ ...review, criteria_version: CRITERIA_VERSION, body_sha256: 'b'.repeat(64) }).status, 0, 'body binding remains enforced')
  assert.notEqual(run({ ...review, criteria_version: CRITERIA_VERSION, genre: 'science' }).status, 0, 'reject/genre contradiction remains blocked')
})
