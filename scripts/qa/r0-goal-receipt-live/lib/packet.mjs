// scripts/qa/r0-goal-receipt-live/lib/packet.mjs — pure stop-condition logic for the proposed Core3 live QA (T-0509).
// No login, browser, network or DB. Reuses the accepted T-0506 collector (verifyJourney) and the pinned guards helpers.
// Every function only DECIDES; nothing here can perform a write or a retry.
import { verifyJourney } from '../../r0-article-goal-receipt-preflight/lib/collector.mjs'

export const STOPS = Object.freeze({
  SOURCE: 'STOP_SOURCE_MISMATCH',
  SCOPE: 'STOP_SCOPE_MISMATCH',
  FIXTURE: 'BLOCKED_MISSING_FIXTURE',
  IDENTITY: 'STOP_IDENTITY_MISMATCH',
  MATERIAL: 'STOP_MATERIAL_MISMATCH',
  GOAL: 'STOP_GOAL_MISMATCH',
  BUDGET_UNKNOWN: 'STOP_BUDGET_UNKNOWN',
  BUDGET_EXCEEDED: 'STOP_BUDGET_EXCEEDED',
  AMBIGUOUS: 'STOP_AMBIGUOUS_SUBMIT',
  REJECTED: 'STOP_KNOWN_SQL_REJECTION',
  JOURNEY: 'STOP_JOURNEY_FAIL',
})

/** source pins: every pinned path must be present with the same sha256 */
export function checkSourcePins(pins, actual) {
  const bad = []
  for (const group of ['app', 'sql', 'controlled_tests', 'reused_offline']) {
    for (const [p, h] of Object.entries(pins?.[group] ?? {})) if (actual?.[group]?.[p] !== h) bad.push(`${group}:${p}`)
  }
  for (const [f, h] of Object.entries(pins?.live_function_def_md5_2026_11_02 ?? {})) if (actual?.functions?.[f] !== h) bad.push(`function:${f}`)
  if (!pins || Object.keys(pins.app ?? {}).length === 0) bad.push('pins_empty')
  return bad.length ? { stop: STOPS.SOURCE, problems: bad } : { stop: null, problems: [] }
}

/**
 * scope binding (F01): the approval binds the sha256 of the scope FILE'S ORIGINAL BYTES (the digest a user approves,
 * e.g. sha256sum scope.proposed.json). Hash exactly those bytes and parse the scope from the same bytes — never re-serialize.
 * @param {{ sha256: (b: Buffer) => string }} guards
 * @param {Buffer|null} scopeBytes  raw bytes as read from disk (null = file missing)
 * @param {string|null} approvedScopeSha256
 */
export function checkScope(guards, scopeBytes, approvedScopeSha256) {
  if (!approvedScopeSha256) return { stop: STOPS.SCOPE, problems: ['no_approval_binding'] }
  if (!Buffer.isBuffer(scopeBytes) || scopeBytes.length === 0) return { stop: STOPS.SCOPE, problems: ['scope_file_missing'] }
  if (guards.sha256(scopeBytes) !== approvedScopeSha256) return { stop: STOPS.SCOPE, problems: ['scope_sha_mismatch'] }
  let scope
  try { scope = JSON.parse(scopeBytes.toString('utf8')) } catch { return { stop: STOPS.SCOPE, problems: ['scope_unparseable'] } }
  return { stop: null, problems: [], scope }
}

/** fixtures: A has >=1 active C-RD1 v1 goal; A owns a current copy of an eligible article; both profiles active */
export function checkFixtures(obs) {
  const missing = []
  if (!obs?.accounts?.A || !obs?.accounts?.B) missing.push('qa_account')
  if ((obs?.accounts?.A?.active_crd1_v1_goals ?? 0) < 1) missing.push('reading_goal_revision:active_C-RD1_v1_for_A')
  if (!(obs?.material ?? []).some((m) => m.published && m.copyright_safe_in_kr && m.body_hash_ok && m.payload_hash_ok && m.key_hash_ok && m.gradeable && m.A_own_copies === 1 && m.A_copy_body_matches)) missing.push('eligible_article_copy_for_A')
  for (const k of ['A', 'B']) if (obs?.accounts?.[k] && obs.accounts[k].profile_status !== 'active') missing.push(`active_profile_${k}`)
  return missing.length ? { stop: STOPS.FIXTURE, problems: missing } : { stop: null, problems: [] }
}

/** budget: before/after counters per account; unreadable → unknown; over the bounds → exceeded */
export const BOUNDS = Object.freeze({
  A: { attempts: 1, bound_attempts: 1, receipts: 1, goal_rows: 0, article_texts: 0, funnel_events: 0 },
  B: { attempts: 0, bound_attempts: 0, receipts: 0, goal_rows: 0, article_texts: 0, funnel_events: 0 },
})
export function checkBudget(before, after, bounds = BOUNDS) {
  const problems = []
  for (const [acct, lim] of Object.entries(bounds)) {
    for (const [k, max] of Object.entries(lim)) {
      const b = before?.[acct]?.[k], a = after?.[acct]?.[k]
      if (!Number.isInteger(b) || !Number.isInteger(a)) return { stop: STOPS.BUDGET_UNKNOWN, problems: [`unreadable:${acct}.${k}`] }
      const d = a - b
      if (d < 0 || d > max) problems.push(`${acct}.${k}:+${d}>${max}`)
    }
  }
  return problems.length ? { stop: STOPS.BUDGET_EXCEEDED, problems } : { stop: null, problems: [] }
}

/** one context = one expected account; any mismatch stops */
export function checkIdentity(expected, observed) {
  return expected && observed && expected === observed ? { stop: null, problems: [] } : { stop: STOPS.IDENTITY, problems: ['context_account_mismatch'] }
}

/**
 * Decide the A journey from recorded events (T-0506 collector shape) plus the expected material/goal.
 * Never returns "retry": every non-OK outcome is a terminal STOP.
 */
export function decideJourney(events, expect) {
  const submit = (events ?? []).find((e) => e?.kind === 'call' && /submit_article_practice/.test(e.rpc ?? ''))
  if (submit && expect) {
    const a = submit.args ?? {}
    if (a.p_article_id !== expect.articleId || a.p_item_id !== expect.itemId || a.p_text_id !== expect.textId) return { stop: STOPS.MATERIAL, problems: ['material_args_mismatch'] }
    if (a.p_goal_id !== expect.goalId || a.p_goal_revision !== expect.revision) return { stop: STOPS.GOAL, problems: ['goal_args_mismatch'] }
  }
  const v = verifyJourney(events)
  if (v.verdict === 'SYNTHETIC_JOURNEY_OK') return { stop: null, problems: [], journey: v }
  if (v.verdict === 'UNKNOWN_OUTCOME') return { stop: STOPS.AMBIGUOUS, problems: v.problems, journey: v }
  if (v.verdict === 'REJECTED_KNOWN_SQL') return { stop: STOPS.REJECTED, problems: [], journey: v }
  if (v.problems.some((p) => p.startsWith('alternate_goal') || p.startsWith('returned_goal'))) return { stop: STOPS.GOAL, problems: v.problems, journey: v }
  return { stop: STOPS.JOURNEY, problems: v.problems, journey: v }
}

/** B isolation: B's read of A's attempt must be exactly {state:'not_found'} */
export function checkIsolation(bRead) {
  return bRead && Object.keys(bRead).length === 1 && bRead.state === 'not_found' ? { stop: null, problems: [] } : { stop: STOPS.IDENTITY, problems: ['B_can_see_A_or_unexpected_shape'] }
}
