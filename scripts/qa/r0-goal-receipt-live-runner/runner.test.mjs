// scripts/qa/r0-goal-receipt-live-runner/runner.test.mjs — offline only: 0 Auth, 0 DB, 0 network, no browser
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as R from './lib/runner.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '../../..')
const scopeBytes = readFileSync(resolve(HERE, 'scope.proposed.json'))
const scope = JSON.parse(scopeBytes.toString('utf8'))
const pins = JSON.parse(readFileSync(resolve(HERE, 'source-pins.json'), 'utf8'))
const show = (p) => R.sha256(execFileSync('git', ['show', `${pins.commit}:${p}`], { cwd: ROOT }))
const actual = () => {
  const o = { app: {}, reused_offline: {}, functions: { ...pins.live_function_def_md5_2026_11_02 } }
  for (const g of ['app', 'reused_offline']) for (const p of Object.keys(pins[g])) o[g][p] = show(p)
  return o
}
const counts = (A, B = {}) => ({ A: { attempts: 0, bound_attempts: 0, receipts: 0, goal_rows: 0, article_texts: 0, funnel_events: 0, ...A }, B: { attempts: 0, bound_attempts: 0, receipts: 0, goal_rows: 0, article_texts: 0, funnel_events: 0, ...B } })

test('default: no execute flag -> NOT_EXECUTED_DEFAULT before anything', () => {
  assert.equal(R.gate({ execute: false }).stop, 'NOT_EXECUTED_DEFAULT')
})
test('default CLI plan performs no live work and exits 0', () => {
  const out = execFileSync(process.execPath, [resolve(HERE, 'run.mjs')], { env: { PATH: process.env.PATH } }).toString()
  const j = JSON.parse(out)
  assert.equal(j.status, 'EXTERNAL_DECISION'); assert.equal(j.gate.stop, 'NOT_EXECUTED_DEFAULT'); assert.equal(j.scope_sha256, R.sha256(scopeBytes))
})
test('execute CLI refuses the shipped EXTERNAL_DECISION scope (exit 2), even with its exact sha', () => {
  let code = 0, out = ''
  try { execFileSync(process.execPath, [resolve(HERE, 'run.mjs'), 'execute', '--approved-scope-sha', R.sha256(scopeBytes)]) } catch (e) { code = e.status; out = String(e.stdout) }
  assert.equal(code, 2)
  // source pins fail first here only because the live function md5 file was not supplied — still a stop, never a run
  assert.match(out, /STOP_SOURCE_MISMATCH|EXTERNAL_DECISION/)
})
test('real source pins match the pinned commit bytes; any change stops', () => {
  assert.equal(R.gate({ execute: true, scopeBytes, approvedSha: R.sha256(scopeBytes), pins, actualPins: actual() }).stop, 'EXTERNAL_DECISION')
  const a = actual(); a.app[Object.keys(a.app)[0]] = '0'.repeat(64)
  assert.equal(R.gate({ execute: true, scopeBytes, approvedSha: R.sha256(scopeBytes), pins, actualPins: a }).stop, 'STOP_SOURCE_MISMATCH')
})
test('scope binding hashes raw file bytes: re-serialized or wrong sha stops', () => {
  const reser = Buffer.from(JSON.stringify(scope))
  assert.equal(R.gate({ execute: true, scopeBytes: reser, approvedSha: R.sha256(scopeBytes), pins, actualPins: actual() }).stop, 'STOP_SCOPE_MISMATCH')
  assert.equal(R.gate({ execute: true, scopeBytes, approvedSha: null, pins, actualPins: actual() }).stop, 'STOP_SCOPE_MISMATCH')
})
test('an APPROVED scope must still bind the exact T-0509 scope sha', () => {
  const ok = Buffer.from(scopeBytes.toString('utf8').replace('"EXTERNAL_DECISION"', '"APPROVED"'))
  assert.equal(R.gate({ execute: true, scopeBytes: ok, approvedSha: R.sha256(ok), pins, actualPins: actual() }), null)
  const bad = Buffer.from(ok.toString('utf8').replace(R.T0509.scopeSha256, 'f'.repeat(64)))
  assert.equal(R.gate({ execute: true, scopeBytes: bad, approvedSha: R.sha256(bad), pins, actualPins: actual() }).stop, 'STOP_SCOPE_MISMATCH')
})
test('T-0509 packet unchanged: scope file and packet.mjs hashes', () => {
  assert.equal(R.sha256(readFileSync(resolve(ROOT, 'scripts/qa/r0-goal-receipt-live/scope.proposed.json'))), R.T0509.scopeSha256)
  assert.equal(pins.reused_offline['scripts/qa/r0-goal-receipt-live/lib/packet.mjs'], 'f6eab1fda2172e928272e2156b8dd16eb359c5d99fd0a79ab8371d1cbfb4143d')
})
test('budget: exactly one goal + attempt + bound + receipt for A, nothing for B', () => {
  const before = counts({}), ok = counts({ attempts: 1, bound_attempts: 1, receipts: 1, goal_rows: 1 })
  assert.equal(R.checkRun(scope, before, ok).stop, null)
  assert.equal(R.checkRun(scope, before, counts({ attempts: 2, bound_attempts: 1, receipts: 1, goal_rows: 1 })).stop, 'STOP_BUDGET_EXCEEDED')
  assert.equal(R.checkRun(scope, before, counts({ attempts: 1, bound_attempts: 1, receipts: 1, goal_rows: 2 })).stop, 'STOP_BUDGET_EXCEEDED')
  assert.equal(R.checkRun(scope, before, counts({ attempts: 1, bound_attempts: 1, receipts: 0, goal_rows: 1 })).stop, 'STOP_JOURNEY_FAIL')
  assert.equal(R.checkRun(scope, before, counts({ attempts: 1, bound_attempts: 1, receipts: 1, goal_rows: 1, funnel_events: 1 })).stop, 'STOP_BUDGET_EXCEEDED')
  assert.equal(R.checkRun(scope, before, counts({ attempts: 1, bound_attempts: 1, receipts: 1, goal_rows: 1 }, { goal_rows: 1 })).stop, 'STOP_BUDGET_EXCEEDED')
  assert.equal(R.checkRun(scope, before, { A: {}, B: {} }).stop, 'STOP_BUDGET_UNKNOWN')
})
test('goal pick: exactly one own revision-1 goal plus none, else STOP_GOAL_MISMATCH', () => {
  const id = '11111111-2222-3333-4444-555555555555'
  assert.equal(R.pickGoal([`${id}#1`, 'none']).goalId, id)
  assert.equal(R.pickGoal(['none']).stop, 'STOP_GOAL_MISMATCH')
  assert.equal(R.pickGoal([`${id}#1`, `${id.replace('1', '9')}#1`, 'none']).stop, 'STOP_GOAL_MISMATCH')
  assert.equal(R.pickGoal([`${id}#2`, 'none']).stop, 'STOP_GOAL_MISMATCH')
})
test('receipt href and error classification', () => {
  assert.equal(R.attemptFromHref('/practice/receipt/11111111-2222-3333-4444-555555555555'), '11111111-2222-3333-4444-555555555555')
  assert.equal(R.attemptFromHref('/practice/receipt/latest'), null)
  assert.equal(R.classifyError('Goal not active'), 'STOP_KNOWN_SQL_REJECTION')
  assert.equal(R.classifyError('network'), 'STOP_AMBIGUOUS_SUBMIT')
})
test('selectors exist verbatim in pinned app source', () => {
  const src = Object.keys(pins.app).map((p) => execFileSync('git', ['show', `${pins.commit}:${p}`], { cwd: ROOT }).toString()).join('\n')
  for (const t of ['article-goal-picker', 'article-goal-start', 'article-goal-attribution', 'article-receipt-link', 'receipt-ready', 'receipt-not-found', 'data-reading-goals', '이 목표 저장하기', '목표 저장 확인', 'aria-label="목표"', 'aria-label="선택지"', 'type="email"', 'type="password"'])
    assert.ok(src.includes(t), t)
  assert.ok(src.includes("`${c.goalId}#${c.revision}`"))
})
test('journey refuses ineligible material before launching a browser', async () => {
  let launched = false
  const r = await R.journey({ pw: { chromium: { launch: async () => { launched = true } } }, articleId: 'x', log: () => {} })
  assert.equal(r.stop, 'STOP_MATERIAL_MISMATCH'); assert.equal(launched, false)
})
test('redaction removes uuid, email, jwt', () => {
  const s = JSON.stringify(R.redact({ a: '11111111-2222-3333-4444-555555555555 x@y.com eyJabcdefghij.abcdefghij.abcdefghij' }))
  assert.ok(!/@|eyJ|1111/.test(s))
})
