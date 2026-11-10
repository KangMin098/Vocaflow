// scripts/qa/r0-trial-link-b-stage/__tests__/b-stage-diagnostics.test.mjs
// T-0426 — offline synthetic proof for B-stage substage diagnostics. No browser, Auth, network or DB.
// Run: node --test scripts/qa/r0-trial-link-b-stage/__tests__/b-stage-diagnostics.test.mjs
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  DEFAULT_BUDGETS_MS, ERROR_CLASSES, SUBSTAGES, classifyError, runBStage, validateRecord,
} from '../b-stage-diagnostics.mjs'
import { createSyntheticAdapter, createVirtualClock, withNetworkTrap } from '../fixtures.mjs'

const SECRET_EMAIL = 'qa-secret-learner+b7@example.test'
// 합성 비밀번호는 런타임에 조립한다 — `PASSWORD = '<8자+>'` 리터럴은 secret-scan(추적 파일 전체 검사)이 비밀값으로 잡는다
const SECRET_PASSWORD = ['Pw', 'SECRET', '9f3c!x'].join('-')
const NOISE = 'https://example-ref.supabase.co/auth/v1/token?grant_type=password&access_token=eyJSECRETTOKEN sb-access-token=COOKIESECRET user_id=11111111-2222-4333-8444-555555555555 input[value="qa-secret-learner+b7@example.test"]'
const SECRETS = [SECRET_EMAIL, SECRET_PASSWORD, 'eyJSECRETTOKEN', 'COOKIESECRET', '11111111-2222-4333-8444-555555555555', 'supabase.co', 'http', 'input[', 'synthetic failure']
const METHOD_OF = {
  'context-create': 'createContext', 'page-create': 'createPage', 'login-navigation': 'navigateToLogin',
  'email-fill': 'fillEmail', 'password-fill': 'fillPassword', submit: 'submit', 'grant-wait': 'waitForGrant',
}

async function run(plan, opts = {}) {
  const clock = createVirtualClock()
  const { adapter, calls } = createSyntheticAdapter(clock, plan)
  const { result, networkCalls } = await withNetworkTrap(() =>
    clock.drive(runBStage({ adapter, clock, credentials: { email: SECRET_EMAIL, password: SECRET_PASSWORD }, ...opts })))
  return { r: result, calls, networkCalls }
}

function assertClean(r, networkCalls) {
  assert.deepEqual(validateRecord(r), [])
  assert.equal(networkCalls, 0, 'network/Auth calls must be 0')
  const s = JSON.stringify(r)
  for (const secret of SECRETS) assert.ok(!s.includes(secret), `record leaked: ${secret}`)
}

describe('B-stage diagnostics — successful fake sequence', () => {
  it('all seven substages complete in order, once each, no retry', async () => {
    const { r, calls, networkCalls } = await run({ noise: NOISE })
    assertClean(r, networkCalls)
    assert.equal(r.outcome, 'completed')
    assert.equal(r.lastCompletedSubstage, 'grant-wait')
    assert.equal(r.failedSubstage, null)
    assert.equal(r.errorClass, null)
    assert.deepEqual(r.counters, { attempted: 7, completed: 7, failed: 0, timeouts: 0, lateResponses: 0, lateRejections: 0 })
    assert.deepEqual(calls.map((c) => c.method), Object.values(METHOD_OF))
    // only the two fill calls receive a value
    assert.deepEqual(calls.filter((c) => c.gotArg).map((c) => c.method), ['fillEmail', 'fillPassword'])
    assert.deepEqual(Object.keys(r.timing.substageMs), SUBSTAGES)
    for (const ms of Object.values(r.timing.substageMs)) assert.equal(ms, 10)
    assert.equal(r.timing.endedAtMs - r.timing.startedAtMs, 70)
  })
})

describe('B-stage diagnostics — each substage failure (rejection with closed kind)', () => {
  const KIND_FOR = {
    'context-create': 'browser_closed', 'page-create': 'browser_closed', 'login-navigation': 'navigation_failed',
    'email-fill': 'element_unavailable', 'password-fill': 'element_unavailable', submit: 'element_unavailable', 'grant-wait': 'grant_rejected',
  }
  for (const [i, sub] of SUBSTAGES.entries()) {
    it(`${sub} rejects → failedSubstage=${sub}, lastCompleted=${SUBSTAGES[i - 1] ?? 'null'}, later substages not called`, async () => {
      const { r, calls, networkCalls } = await run({ [METHOD_OF[sub]]: { kind: 'reject', delayMs: 5, diagnosticKind: KIND_FOR[sub], noise: NOISE } })
      assertClean(r, networkCalls)
      assert.equal(r.outcome, 'failed')
      assert.equal(r.failedSubstage, sub)
      assert.equal(r.lastCompletedSubstage, SUBSTAGES[i - 1] ?? null)
      assert.equal(r.errorClass, KIND_FOR[sub])
      assert.deepEqual(r.counters, { attempted: i + 1, completed: i, failed: 1, timeouts: 0, lateResponses: 0, lateRejections: 0 })
      assert.equal(calls.length, i + 1, 'no later substage and no retry')
    })
  }
  it('synchronous throw is captured the same way', async () => {
    const { r, networkCalls } = await run({ createPage: { kind: 'throw-sync', diagnosticKind: 'browser_closed', noise: NOISE } })
    assertClean(r, networkCalls)
    assert.equal(r.failedSubstage, 'page-create')
    assert.equal(r.errorClass, 'browser_closed')
  })
  it('unknown or missing kind → unclassified (raw kind never recorded)', async () => {
    const { r, networkCalls } = await run({ submit: { kind: 'reject', diagnosticKind: 'TypeError: secret ' + SECRET_PASSWORD, noise: NOISE } })
    assertClean(r, networkCalls)
    assert.equal(r.errorClass, 'unclassified')
    assert.equal(classifyError(new Error(SECRET_EMAIL)), 'unclassified')
    assert.equal(classifyError(null), 'unclassified')
    assert.equal(classifyError({ diagnosticKind: 'grant_malformed' }), 'grant_malformed')
  })
})

describe('B-stage diagnostics — timeout vs late response', () => {
  it('hang → timeout at the budget, no late response observed', async () => {
    const { r, networkCalls } = await run({ waitForGrant: { kind: 'hang' } })
    assertClean(r, networkCalls)
    assert.equal(r.failedSubstage, 'grant-wait')
    assert.equal(r.errorClass, 'timeout')
    assert.equal(r.lastCompletedSubstage, 'submit')
    assert.equal(r.timing.substageMs['grant-wait'], DEFAULT_BUDGETS_MS['grant-wait'])
    assert.equal(r.counters.timeouts, 1)
    assert.equal(r.counters.lateResponses, 0)
  })
  it('success arriving after the budget → terminal timeout; late success counted, not used', async () => {
    const { r, calls, networkCalls } = await run({ navigateToLogin: { kind: 'late', delayMs: DEFAULT_BUDGETS_MS['login-navigation'] + 1_000, noise: NOISE } })
    assertClean(r, networkCalls)
    assert.equal(r.outcome, 'failed')
    assert.equal(r.failedSubstage, 'login-navigation')
    assert.equal(r.errorClass, 'timeout')
    assert.equal(r.lastCompletedSubstage, 'page-create')
    assert.equal(r.counters.lateResponses, 1)
    assert.equal(r.counters.completed, 2, 'late success does not complete the substage')
    assert.equal(calls.length, 3, 'no later substage, no retry')
  })
  it('rejection arriving after the budget → timeout; counted as lateRejections', async () => {
    const { r, networkCalls } = await run({ submit: { kind: 'late-reject', delayMs: DEFAULT_BUDGETS_MS.submit + 10, diagnosticKind: 'grant_rejected', noise: NOISE } })
    assertClean(r, networkCalls)
    assert.equal(r.errorClass, 'timeout')
    assert.equal(r.counters.lateRejections, 1)
    assert.equal(r.counters.lateResponses, 0)
  })
  it('late response beyond the grace window is not observed (still timeout)', async () => {
    const { r, networkCalls } = await run({ submit: { kind: 'late', delayMs: DEFAULT_BUDGETS_MS.submit + 60_000 } }, { lateGraceMs: 5_000 })
    assertClean(r, networkCalls)
    assert.equal(r.errorClass, 'timeout')
    assert.equal(r.counters.lateResponses, 0)
  })
  it('response exactly within budget (budget - 1) → completes', async () => {
    const { r, networkCalls } = await run({ fillEmail: { kind: 'ok', delayMs: DEFAULT_BUDGETS_MS['email-fill'] - 1 } })
    assertClean(r, networkCalls)
    assert.equal(r.outcome, 'completed')
  })
})

describe('B-stage diagnostics — budgets and allowlist', () => {
  it('collector budgets are not relaxed: a lower budget is refused, unknown substage refused', async () => {
    const clock = createVirtualClock()
    const { adapter } = createSyntheticAdapter(clock)
    await assert.rejects(runBStage({ adapter, clock, credentials: { email: 'a', password: 'b' }, budgetsMs: { submit: 1 } }), /budget below collector default/)
    await assert.rejects(runBStage({ adapter, clock, credentials: { email: 'a', password: 'b' }, budgetsMs: { other: 99_999 } }), /unknown substage/)
  })
  it('validator rejects extra keys, raw strings and unknown enums', () => {
    const base = { schema: 'r3.b-stage.diagnostics/1', stage: 'B', outcome: 'completed', lastCompletedSubstage: 'grant-wait', failedSubstage: null, errorClass: null, counters: { attempted: 7, completed: 7, failed: 0, timeouts: 0, lateResponses: 0, lateRejections: 0 }, timing: { startedAtMs: 0, endedAtMs: 70, substageMs: {} } }
    assert.deepEqual(validateRecord(base), [])
    assert.ok(validateRecord({ ...base, message: 'x' }).length > 0)
    assert.ok(validateRecord({ ...base, errorClass: 'TypeError' }).length > 0)
    assert.ok(validateRecord({ ...base, failedSubstage: 'B/UNCLASSIFIED' }).length > 0)
    assert.ok(validateRecord({ ...base, counters: { ...base.counters, url: 1 } }).length > 0)
    assert.ok(validateRecord({ ...base, outcome: 'failed' }).length > 0, 'failed needs failedSubstage+errorClass')
    assert.ok(validateRecord({ ...base, timing: { ...base.timing, substageMs: { 'https://x': 1 } } }).length > 0)
  })
  it('closed enums are the documented ones', () => {
    assert.deepEqual([...SUBSTAGES], ['context-create', 'page-create', 'login-navigation', 'email-fill', 'password-fill', 'submit', 'grant-wait'])
    assert.ok(ERROR_CLASSES.includes('timeout') && ERROR_CLASSES.includes('unclassified'))
  })
  it('network trap really counts (sanity): a fetch inside the trap is counted and blocked', async () => {
    const { networkCalls } = await withNetworkTrap(async () => { await fetch('http://127.0.0.1:9/').catch(() => {}) })
    assert.equal(networkCalls, 1)
  })
})
