// scripts/ci/assert-e2e-no-skips.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { evaluate, collectTests } from './assert-e2e-no-skips.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))

const report = (rows) => ({
  suites: [
    {
      file: 'a.isolated.spec.ts',
      specs: [],
      suites: [
        {
          title: 'group',
          specs: rows.map(([file, status], i) => ({ title: `t${i}`, file, tests: [{ status }] })),
        },
      ],
    },
  ],
})

test('nested suites are flattened with basename', () => {
  const t = collectTests(report([['dir/a.isolated.spec.ts', 'expected']]))
  assert.deepEqual(t, [{ file: 'a.isolated.spec.ts', title: 't0', status: 'expected' }])
})

test('all core tests pass → ok', () => {
  const r = evaluate(report([['a.isolated.spec.ts', 'expected'], ['b.isolated.spec.ts', 'expected']]), ['a.isolated.spec.ts'])
  assert.equal(r.ok, true)
  assert.equal(r.totals.skipped, 0)
})

test('core skip fails', () => {
  const r = evaluate(report([['a.isolated.spec.ts', 'skipped']]), ['a.isolated.spec.ts'])
  assert.equal(r.ok, false)
  assert.match(r.errors.join('\n'), /skipped 1/)
})

test('missing core spec fails (not executed = failure)', () => {
  const r = evaluate(report([['a.isolated.spec.ts', 'expected']]), ['missing.isolated.spec.ts'])
  assert.equal(r.ok, false)
})

test('non-core skip is reported but passes unless --all', () => {
  const rows = [['a.isolated.spec.ts', 'expected'], ['x.isolated.spec.ts', 'skipped']]
  assert.equal(evaluate(report(rows), ['a.isolated.spec.ts']).ok, true)
  assert.equal(evaluate(report(rows), ['a.isolated.spec.ts']).totals.skipped, 1)
  assert.equal(evaluate(report(rows), ['a.isolated.spec.ts'], { all: true }).ok, false)
})

test('any failure fails', () => {
  const r = evaluate(report([['a.isolated.spec.ts', 'expected'], ['x.isolated.spec.ts', 'unexpected']]), ['a.isolated.spec.ts'])
  assert.equal(r.ok, false)
})

test('core manifest lists existing isolated specs', () => {
  const dir = path.join(here, '../../apps/web/tests/e2e-isolated')
  const { specs } = JSON.parse(fs.readFileSync(path.join(dir, 'R0_CORE_SUITE.json'), 'utf8'))
  assert.ok(specs.length > 0)
  for (const s of specs) assert.ok(fs.existsSync(path.join(dir, s)), s)
})
