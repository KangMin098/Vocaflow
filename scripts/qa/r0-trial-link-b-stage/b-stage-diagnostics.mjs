// scripts/qa/r0-trial-link-b-stage/b-stage-diagnostics.mjs
//
// R3-B-STAGE-DIAGNOSTICS-PREP (T-0426) — OFFLINE ONLY.
// The consumed R3 run stopped at coarse phase B/UNCLASSIFIED before the B password request; context/page/navigation/
// fill/submit/grant-wait shared that one phase and the original exception kind was not retained. This module splits
// B into seven substages and records, for a FUTURE separately approved runner, which substage last completed and how
// the stage terminated — using only closed enums and numbers.
//
// It never assigns a reason to the old run. It performs no I/O itself: every substage is an injected adapter call,
// and time is an injected clock. No automatic retry: each substage is attempted at most once.
//
// Recorded (allowlist): schema, stage, outcome, lastCompletedSubstage, failedSubstage, errorClass, counters, timing.
// Never recorded: raw exceptions/messages/stacks, URLs, selectors, credentials, IDs, tokens, cookies, adapter return values.

export const SCHEMA = 'r3.b-stage.diagnostics/1'

export const SUBSTAGES = Object.freeze([
  'context-create',
  'page-create',
  'login-navigation',
  'email-fill',
  'password-fill',
  'submit',
  'grant-wait',
])

/** Closed error classes. Anything not explicitly mapped becomes `unclassified` (never the raw kind). */
export const ERROR_CLASSES = Object.freeze([
  'timeout',
  'navigation_failed',
  'element_unavailable',
  'grant_rejected',
  'grant_malformed',
  'browser_closed',
  'adapter_rejected',
  'unclassified',
])

export const OUTCOMES = Object.freeze(['completed', 'failed'])

/**
 * Adapter errors may carry a `diagnosticKind` drawn from this closed map. Message, stack, name and any other
 * property are ignored — so a secret inside an error can never reach the record.
 */
const KIND_TO_CLASS = Object.freeze({
  navigation_failed: 'navigation_failed',
  element_unavailable: 'element_unavailable',
  grant_rejected: 'grant_rejected',
  grant_malformed: 'grant_malformed',
  browser_closed: 'browser_closed',
  adapter_rejected: 'adapter_rejected',
})

export function classifyError(err) {
  const kind = err && typeof err === 'object' && typeof err.diagnosticKind === 'string' ? err.diagnosticKind : null
  return kind && Object.prototype.hasOwnProperty.call(KIND_TO_CLASS, kind) ? KIND_TO_CLASS[kind] : 'unclassified'
}

/** Default per-substage budgets (ms). Mirrors the existing collector waits; callers may pass equal or larger only. */
export const DEFAULT_BUDGETS_MS = Object.freeze({
  'context-create': 30_000,
  'page-create': 30_000,
  'login-navigation': 90_000,
  'email-fill': 30_000,
  'password-fill': 30_000,
  submit: 30_000,
  'grant-wait': 45_000,
})

const ADAPTER_METHOD = Object.freeze({
  'context-create': 'createContext',
  'page-create': 'createPage',
  'login-navigation': 'navigateToLogin',
  'email-fill': 'fillEmail',
  'password-fill': 'fillPassword',
  submit: 'submit',
  'grant-wait': 'waitForGrant',
})

const TIMED_OUT = Symbol('timed-out')

/**
 * Run the B stage once against an injected adapter.
 * @param {object} o
 * @param {object} o.adapter  — methods per ADAPTER_METHOD; fill methods receive the credential, others nothing.
 * @param {{ now(): number, sleep(ms: number): Promise<void> }} o.clock — injected time.
 * @param {{ email: string, password: string }} o.credentials — passed only to the fill calls, never recorded.
 * @param {Partial<Record<string, number>>} [o.budgetsMs] — may not be lower than DEFAULT_BUDGETS_MS (budgets are not relaxed downward/upward silently: only exact or larger accepted).
 * @param {number} [o.lateGraceMs] — after a timeout, how long to keep observing (not using) a late response.
 */
export async function runBStage({ adapter, clock, credentials, budgetsMs = {}, lateGraceMs = 5_000 }) {
  const budgets = { ...DEFAULT_BUDGETS_MS }
  for (const [k, v] of Object.entries(budgetsMs)) {
    if (!SUBSTAGES.includes(k)) throw new Error('unknown substage budget')
    if (!(typeof v === 'number' && v >= DEFAULT_BUDGETS_MS[k])) throw new Error('budget below collector default')
    budgets[k] = v
  }
  const counters = { attempted: 0, completed: 0, failed: 0, timeouts: 0, lateResponses: 0, lateRejections: 0 }
  const timing = { startedAtMs: clock.now(), endedAtMs: 0, substageMs: {} }
  let lastCompletedSubstage = null
  let failedSubstage = null
  let errorClass = null
  const lateWatch = []

  for (const sub of SUBSTAGES) {
    const method = ADAPTER_METHOD[sub]
    const t0 = clock.now()
    counters.attempted += 1
    let op
    try {
      op = Promise.resolve(
        sub === 'email-fill' ? adapter[method](credentials.email)
          : sub === 'password-fill' ? adapter[method](credentials.password)
            : adapter[method](),
      )
    } catch (e) {
      op = Promise.reject(e)
    }
    const settled = op.then(() => ({ ok: true }), (e) => ({ ok: false, cls: classifyError(e) }))
    const winner = await Promise.race([settled, clock.sleep(budgets[sub]).then(() => TIMED_OUT)])
    timing.substageMs[sub] = clock.now() - t0
    if (winner === TIMED_OUT) {
      counters.timeouts += 1
      counters.failed += 1
      failedSubstage = sub
      errorClass = 'timeout'
      // observe — never use — a response that arrives after the budget
      lateWatch.push(settled.then((r) => { if (r.ok) counters.lateResponses += 1; else counters.lateRejections += 1 }))
      break
    }
    if (!winner.ok) {
      counters.failed += 1
      failedSubstage = sub
      errorClass = winner.cls
      break
    }
    counters.completed += 1
    lastCompletedSubstage = sub
  }

  if (lateWatch.length > 0) await Promise.race([Promise.all(lateWatch), clock.sleep(lateGraceMs)])
  timing.endedAtMs = clock.now()

  return Object.freeze({
    schema: SCHEMA,
    stage: 'B',
    outcome: failedSubstage ? 'failed' : 'completed',
    lastCompletedSubstage,
    failedSubstage,
    errorClass,
    counters: Object.freeze({ ...counters }),
    timing: Object.freeze({ ...timing, substageMs: Object.freeze({ ...timing.substageMs }) }),
  })
}

const TOP_KEYS = ['schema', 'stage', 'outcome', 'lastCompletedSubstage', 'failedSubstage', 'errorClass', 'counters', 'timing']
const COUNTER_KEYS = ['attempted', 'completed', 'failed', 'timeouts', 'lateResponses', 'lateRejections']
const TIMING_KEYS = ['startedAtMs', 'endedAtMs', 'substageMs']

/** Strict allowlist validator for a diagnostics record. Returns a list of violations (empty = valid). */
export function validateRecord(r) {
  const v = []
  const keysExact = (obj, keys, where) => {
    const got = Object.keys(obj ?? {}).sort().join(',')
    if (got !== [...keys].sort().join(',')) v.push(`${where}: keys`)
  }
  keysExact(r, TOP_KEYS, 'record')
  if (r.schema !== SCHEMA) v.push('schema')
  if (r.stage !== 'B') v.push('stage')
  if (!OUTCOMES.includes(r.outcome)) v.push('outcome')
  for (const k of ['lastCompletedSubstage', 'failedSubstage']) if (!(r[k] === null || SUBSTAGES.includes(r[k]))) v.push(k)
  if (!(r.errorClass === null || ERROR_CLASSES.includes(r.errorClass))) v.push('errorClass')
  if ((r.outcome === 'failed') !== (r.failedSubstage !== null && r.errorClass !== null)) v.push('outcome/failure coherence')
  keysExact(r.counters, COUNTER_KEYS, 'counters')
  for (const k of COUNTER_KEYS) if (!Number.isInteger(r.counters?.[k]) || r.counters[k] < 0) v.push(`counters.${k}`)
  keysExact(r.timing, TIMING_KEYS, 'timing')
  for (const k of ['startedAtMs', 'endedAtMs']) if (typeof r.timing?.[k] !== 'number') v.push(`timing.${k}`)
  for (const [k, ms] of Object.entries(r.timing?.substageMs ?? {})) {
    if (!SUBSTAGES.includes(k)) v.push('timing.substageMs key')
    if (typeof ms !== 'number' || ms < 0) v.push('timing.substageMs value')
  }
  return v
}
