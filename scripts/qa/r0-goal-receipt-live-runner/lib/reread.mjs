// scripts/qa/r0-goal-receipt-live-runner/lib/reread.mjs
// T-0517 read-only re-read of the EXISTING goal-bound receipt. Importing does nothing (no Auth, DB, network, browser).
// It never creates a goal or an attempt: it has no goal/answer step, and its route aborts every non-read app request
// from the first navigation. Reuses the frozen helpers of lib/runner.mjs (origin, identity, Auth gate, history wait).
import { STOPS, checkBudget } from '../../r0-goal-receipt-live/lib/packet.mjs'
import { SEL, ANALYTICS, READ_METHODS, sameOrigin, authCallKey, createAuthGate, checkLoginIdentity, loginUserId, TOKEN_URL, reenterFromHistory, waitFor, sha256 } from './runner.mjs'

export const REREAD_CONTRACT = 'CORE3-RECEIPT-REREAD-READONLY-20261103 v1 (T-0517)'
const UUID_RX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const COUNT_KEYS = ['attempts', 'bound_attempts', 'receipts', 'goal_rows', 'article_texts', 'funnel_events']
export const ZERO_BOUNDS = Object.freeze({ A: Object.fromEntries(COUNT_KEYS.map((k) => [k, 0])), B: Object.fromEntries(COUNT_KEYS.map((k) => [k, 0])) })

/** fresh read-only snapshot for the re-read (queries/reread-preflight.sql): the ONE existing goal-bound receipt of A */
export function checkRereadPreflight(scope, scopeSha, snap, { now, sourceCommit }) {
  if (!snap || typeof snap !== 'object') return { stop: STOPS.FIXTURE, problems: ['preflight_missing'] }
  const p = []
  if (snap.scope_sha256 !== scopeSha) p.push('preflight_scope_sha')
  if (snap.source_commit !== sourceCommit) p.push('preflight_source_commit')
  const t = Date.parse(snap.taken_at), maxMs = (scope.preflight_snapshot?.max_age_minutes ?? 0) * 60_000
  if (!Number.isFinite(t) || t > now || now - t > maxMs) p.push('preflight_stale_or_future')
  if (p.length) return { stop: STOPS.SCOPE, problems: p }
  const A = snap.accounts?.A, B = snap.accounts?.B, id = scope.expected_identity
  if (!A || !B || A.user_id !== id?.A_user_id || B.user_id !== id?.B_user_id || A.user_id === B.user_id) return { stop: STOPS.IDENTITY, problems: ['preflight_identity'] }
  if (A.profile_status !== 'active' || B.profile_status !== 'active') return { stop: STOPS.FIXTURE, problems: ['profile_not_active'] }
  const r = snap.receipt
  if (!r || !UUID_RX.test(String(r.attempt_id))) return { stop: STOPS.FIXTURE, problems: ['receipt_attempt_missing'] }
  if (r.goal_bound_attempts_for_A !== 1) return { stop: STOPS.GOAL, problems: ['goal_bound_attempts_not_exactly_1'] }
  for (const k of ['receipt_exists', 'same_attempt', 'owner_a', 'bound_to_goal_rev1', 'same_article', 'scoped_item']) if (r[k] !== true) return { stop: STOPS.MATERIAL, problems: ['receipt_' + k] }
  const m = snap.material
  if (!m || m.article_id !== scope.material?.chosen_article || !(m.published && m.copyright_safe_in_kr && m.body_hash_ok && m.payload_hash_ok && m.key_hash_ok && m.gradeable)) return { stop: STOPS.MATERIAL, problems: ['material_not_eligible'] }
  for (const k of ['A', 'B']) for (const c of COUNT_KEYS) if (!Number.isInteger(snap.before?.[k]?.[c])) return { stop: STOPS.BUDGET_UNKNOWN, problems: ['before:' + k + '.' + c] }
  const b = snap.before
  if (b.A.goal_rows !== 1 || b.A.bound_attempts !== 1 || b.A.receipts !== 1) return { stop: STOPS.GOAL, problems: ['before_A_not_single_goal_receipt'] }
  if (b.B.attempts !== 0 || b.B.receipts !== 0 || b.B.goal_rows !== 0) return { stop: STOPS.IDENTITY, problems: ['before_B_not_empty'] }
  return { stop: null, problems: [], attemptId: r.attempt_id }
}

/** after counts must equal before counts exactly (0 delta everywhere, both accounts) */
export function checkRereadAfter(before, after) {
  const b = checkBudget(before, after, ZERO_BOUNDS)
  return b.stop ? b : { stop: null, problems: [] }
}

/** B on A's receipt: bounded wait for a verdict; only an explicit not_found (and no ready content) passes */
export async function bDenied(page, attemptId, { wait = waitFor } = {}) {
  await page.goto('/practice/receipt/' + attemptId)
  const nf = page.locator(SEL.receiptNotFound), ready = page.locator(SEL.receiptReady)
  const seen = await wait(async () => ({ nf: await nf.count().catch(() => 0), ready: await ready.count().catch(() => 0) }), (v) => v.nf >= 1 || v.ready >= 1)
  if (!seen.ok) return { stop: STOPS.JOURNEY, problems: ['b_verdict_timeout'] }
  if (seen.value.ready >= 1) return { stop: STOPS.IDENTITY, problems: ['B_can_see_A_receipt'] }
  return seen.value.nf === 1 ? { stop: null, problems: [] } : { stop: STOPS.JOURNEY, problems: ['b_not_found_count:' + seen.value.nf] }
}

/**
 * The one-shot read-only journey. A and B each sign in once (normal login; identity from the sign-in response). No goal,
 * no answer, no retry. Every non-read app request is aborted from the start; Auth is limited by createAuthGate.
 */
export async function rereadJourney({ pw, baseURL, loadCreds, expectedIdentity, attemptId, log, wait = waitFor }) {
  if (!UUID_RX.test(String(attemptId))) return { stop: STOPS.FIXTURE, problems: ['attempt_id_invalid'] }
  const pre = checkLoginIdentity(expectedIdentity, 'A', expectedIdentity?.A_user_id)
  if (pre.stop) return pre
  const offOrigin = [], blocked = { A: 0, B: 0 }, authHttp = { A: {}, B: {} }, appWritesAborted = { A: 0, B: 0 }
  const gate = createAuthGate()
  const browser = await pw.chromium.launch()
  const ctxFor = async (who) => {
    const ctx = await browser.newContext({ baseURL, viewport: { width: 1280, height: 900 } })
    await ctx.route('**/*', (r) => {
      const req = r.request()
      const ak = authCallKey(req.method(), req.url())
      if (ak) { authHttp[who][ak] = (authHttp[who][ak] ?? 0) + 1; return gate.decide(who, req.method(), ak) === 'abort' ? r.abort() : r.continue() }
      if (req.isNavigationRequest() && !sameOrigin(req.url(), baseURL)) { offOrigin.push(who); return r.abort() }
      if (ANALYTICS.some((x) => x.test(req.url()))) { blocked[who]++; return r.abort() }
      if (!READ_METHODS.includes(req.method())) { appWritesAborted[who]++; return r.abort() } // read-only mode: no app write can be dispatched
      return r.continue()
    })
    return ctx
  }
  const out = (x) => ({ ...x, blocked, authHttp, appWritesAborted, authStop: gate.state().stopped })
  const login = async (page, who) => {
    await page.goto('/login')
    const at = new URL(page.url())
    if (offOrigin.length || !sameOrigin(at.href, baseURL) || at.pathname !== '/login') return { stop: STOPS.SCOPE, problems: ['login_redirected_before_fill'] }
    const c = loadCreds(who)
    await page.fill(SEL.loginEmail, c.email)
    await page.fill(SEL.loginPassword, c.password)
    const tokenResp = page.waitForResponse((r) => TOKEN_URL.test(r.url()) && r.request().method() === 'POST', { timeout: 20_000 }).catch(() => null)
    await page.click(SEL.loginSubmit)
    const id = checkLoginIdentity(expectedIdentity, who, await loginUserId(await tokenResp))
    if (id.stop) return id
    await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20_000 })
    if (offOrigin.length || !sameOrigin(page.url(), baseURL)) return { stop: STOPS.SCOPE, problems: ['post_login_off_origin'] }
    return null
  }
  try {
    const a = await (await ctxFor('A')).newPage()
    const la = await login(a, 'A'); if (la) return out(la)
    log('A_login')
    const b = await (await ctxFor('B')).newPage()
    const lb = await login(b, 'B'); if (lb) return out(lb)
    log('B_login')
    if (gate.state().stopped) return out(gate.state().stopped)
    const re = await reenterFromHistory(a, attemptId, baseURL, { wait })
    if (re.stop) return out(re)
    log('A_history_reentry_same_receipt_ready')
    const bd = await bDenied(b, attemptId, { wait })
    if (bd.stop) return out(bd)
    log('B_not_found')
    if (offOrigin.length) return out({ stop: STOPS.SCOPE, problems: ['navigation_off_origin'] })
    if (gate.state().stopped) return out(gate.state().stopped)
    return out({ stop: null, problems: [] })
  } finally {
    await browser.close()
  }
}

/** a run result is never a full PASS; after counts come from queries/reread-after.sql via `reread.mjs check` */
export function finalizeReread(j) {
  return { ...j, pass: false, level: j.stop ? 'STOPPED' : 'UI_OBSERVED_AFTER_COUNTS_PENDING', unverified: ['server-side getUser', 'whole-journey read-only GET user total', 'total UPDATE count (0-delta counts do not prove no UPDATE)'] }
}
export { sha256 }
