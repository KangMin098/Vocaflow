// scripts/qa/r0-goal-receipt-live-runner/lib/runner.mjs
// T-0514 — one-shot normal-app runner. Importing this file does nothing: no Auth, DB, network or browser.
// Live execution happens only through run.mjs `execute`, which first requires an APPROVED scope (this packet ships
// EXTERNAL_DECISION) whose raw-file SHA-256 equals the operator-supplied approved hash.
import { createHash } from 'node:crypto'
import { STOPS, checkScope, checkSourcePins, checkBudget, checkIsolation } from '../../r0-goal-receipt-live/lib/packet.mjs'
import { KNOWN_SQL_ERRORS } from '../../r0-article-goal-receipt-preflight/lib/collector.mjs'

export const CONTRACT = 'CORE3-GOAL-FIXTURE-LIVE-RUNNER-PREP-20261102 v1'
export const T0509 = Object.freeze({ commit: 'a442f2008ed8fe889efab75fa44902ce30d67fd8', scopeSha256: 'eb89164689a7171c268b2eb7fc9560ab84067a3025ee2dfaba68e18a7e93d4ae' })
export const ELIGIBLE_ARTICLES = Object.freeze(['267ef969-2a3a-4dc9-b6b7-a85246df543f', '62fd54db-ce5d-479a-b897-f0732c0da664'])
export const RUNNER_STOPS = Object.freeze({ ...STOPS, NOT_APPROVED: 'EXTERNAL_DECISION', NO_EXECUTE: 'NOT_EXECUTED_DEFAULT', BLOCKED_SOURCE: 'BLOCKED_SOURCE' })

/** Real selectors read from the pinned app source (see source-pins.json) — not guessed */
export const SEL = Object.freeze({
  loginEmail: 'input[type="email"]', loginPassword: 'input[type="password"]', loginSubmit: 'button[type="submit"]',
  goalsSection: '[data-reading-goals]',
  goalDraft: { role: 'button', name: '이 목표 저장하기' },
  goalConfirmGroup: { role: 'group', name: '목표 저장 확인' },
  goalConfirm: { role: 'button', name: '저장' },
  goalList: { role: 'list', name: '목표' },
  picker: '[data-testid="article-goal-picker"]',
  pickerRadios: '[data-testid="article-goal-picker"] input[type="radio"]',
  pickerStart: '[data-testid="article-goal-start"]',
  choiceGroup: { role: 'radiogroup', name: '선택지' },
  submit: { role: 'button', name: '제출' },
  attribution: '[data-testid="article-goal-attribution"]',
  receiptLink: '[data-testid="article-receipt-link"]',
  receiptReady: '[data-testid="receipt-ready"]',
  receiptNotFound: '[data-testid="receipt-not-found"]',
  history: '[data-testid="practice-history"]',
  historyOpen: '[data-testid="practice-history-open"]',
  viewerChanged: '[data-testid="receipt-viewer-hidden"][data-viewer="changed"]',
})
export const ANALYTICS = Object.freeze([/\/api\/analytics\/event(\?|$)/, /posthog/i])

export const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex')

/** Gate before any live action. Returns null when allowed, else a stop. Scope must be APPROVED and hash-bound. */
export function gate({ scopeBytes, approvedSha, pins, actualPins, execute }) {
  if (!execute) return { stop: RUNNER_STOPS.NO_EXECUTE, problems: [] }
  const src = checkSourcePins(pins, actualPins)
  if (src.stop) return src
  // T-0517: candidate (not-yet-main) login page must match its pin, and the final execution pin must be released
  const cand = Object.entries(pins?.candidate?.app ?? {}).filter(([p, h]) => actualPins?.candidate?.[p] !== h).map(([p]) => `candidate:${p}`)
  if (cand.length) return { stop: STOPS.SOURCE, problems: cand }
  if (pins?.final_execution_pin?.status !== 'PINNED_MAIN' || pins.final_execution_pin.commit !== pins.commit) return { stop: RUNNER_STOPS.BLOCKED_SOURCE, problems: [`final_execution_pin:${pins?.final_execution_pin?.status ?? 'missing'}`] }
  const sc = checkScope({ sha256 }, scopeBytes, approvedSha)
  if (sc.stop) return sc
  let scope
  try { scope = JSON.parse(Buffer.from(scopeBytes).toString('utf8')) } catch { return { stop: STOPS.SCOPE, problems: ['scope_unparseable'] } }
  if (scope.status !== 'APPROVED') return { stop: RUNNER_STOPS.NOT_APPROVED, problems: [`status:${scope.status}`] }
  if (scope.binds?.t0509_scope_file_sha256 !== T0509.scopeSha256) return { stop: STOPS.SCOPE, problems: ['t0509_binding'] }
  return null
}

/** F01: the base URL must be exactly the scope-bound origin (checked before any credential is read) */
export function checkOrigin(scope, baseURL) {
  const want = scope?.origin?.base_url
  if (!want || !baseURL) return { stop: STOPS.SCOPE, problems: ['origin_missing'] }
  let u
  try { u = new URL(baseURL) } catch { return { stop: STOPS.SCOPE, problems: ['origin_unparseable'] } }
  return u.origin === new URL(want).origin && baseURL.replace(/\/$/, '') === want ? { stop: null, problems: [] } : { stop: STOPS.SCOPE, problems: ['origin_mismatch'] }
}
export const sameOrigin = (url, base) => { try { return new URL(url).origin === new URL(base).origin } catch { return false } }

const COUNT_KEYS = ['attempts', 'bound_attempts', 'receipts', 'goal_rows', 'article_texts', 'funnel_events']
/** F02: fresh read-only operator snapshot bound to this scope/source, checked before credentials and writes */
export function checkPreflight(scope, scopeSha, snap, { now, articleId, sourceCommit }) {
  const p = []
  if (!snap || typeof snap !== 'object') return { stop: STOPS.FIXTURE, problems: ['preflight_missing'] }
  if (snap.scope_sha256 !== scopeSha) p.push('preflight_scope_sha')
  if (snap.source_commit !== sourceCommit) p.push('preflight_source_commit')
  const t = Date.parse(snap.taken_at)
  const maxMs = (scope.preflight_snapshot?.max_age_minutes ?? 0) * 60_000
  if (!Number.isFinite(t) || t > now || now - t > maxMs) p.push('preflight_stale_or_future')
  if (p.length) return { stop: STOPS.SCOPE, problems: p }
  const A = snap.accounts?.A, B = snap.accounts?.B
  if (!A || !B || A.user_id !== scope.expected_identity?.A_user_id || B.user_id !== scope.expected_identity?.B_user_id || A.user_id === B.user_id) return { stop: STOPS.IDENTITY, problems: ['preflight_identity'] }
  if (A.profile_status !== 'active' || B.profile_status !== 'active') return { stop: STOPS.FIXTURE, problems: ['profile_not_active'] }
  if (A.goal_rows !== 0) return { stop: STOPS.GOAL, problems: ['A_goal_rows_not_zero'] }
  const m = snap.material
  if (!ELIGIBLE_ARTICLES.includes(articleId) || m?.article_id !== articleId) return { stop: STOPS.MATERIAL, problems: ['material_article'] }
  if (!(m.published && m.copyright_safe_in_kr && m.body_hash_ok && m.payload_hash_ok && m.key_hash_ok && m.gradeable && m.A_own_copies === 1 && m.A_copy_body_matches)) return { stop: STOPS.MATERIAL, problems: ['material_not_eligible'] }
  for (const k of ['A', 'B']) for (const c of COUNT_KEYS) if (!Number.isInteger(snap.before?.[k]?.[c])) return { stop: STOPS.BUDGET_UNKNOWN, problems: ['before:' + k + '.' + c] }
  if (snap.before.A.goal_rows !== 0) return { stop: STOPS.GOAL, problems: ['before_goal_rows_not_zero'] }
  return { stop: null, problems: [] }
}

/** one-use: exclusive create; an existing marker means this approval was already spent */
export function claimOneUse(fs, path, body) {
  try { fs.writeFileSync(path, body, { flag: 'wx' }); return { stop: null, problems: [] } } catch (e) { return { stop: STOPS.SCOPE, problems: [e?.code === 'EEXIST' ? 'approval_already_used' : 'one_use_unwritable'] } }
}

/** what this browser-only runner can never prove; a run result is never a full QA PASS */
export const UNVERIFIED = Object.freeze(['submitted_rpc_args_and_presented_payload', 'server_goal_echo_same_attempt_row', 'total_update_budget'])
export function finalize(journeyResult, afterCheck) {
  if (journeyResult.stop) return { ...journeyResult, pass: false, unverified: UNVERIFIED }
  if (!afterCheck) return { ...journeyResult, pass: false, level: 'UI_OBSERVED_AFTER_COUNTS_MISSING', unverified: [...UNVERIFIED, 'after_row_counts'] }
  if (afterCheck.stop) return { ...journeyResult, stop: afterCheck.stop, problems: afterCheck.problems, pass: false, unverified: UNVERIFIED }
  return { ...journeyResult, pass: false, level: 'UI_AND_COUNTS_OBSERVED_PARTIAL', unverified: UNVERIFIED }
}

/** F03: bounded read-only wait for a condition; never clicks or resends */
export async function waitFor(read, ok, { timeoutMs = 15_000, stepMs = 250, sleep = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
  let last
  for (let t = 0; t <= timeoutMs; t += stepMs) {
    last = await read()
    if (ok(last)) return { ok: true, value: last }
    await sleep(stepMs)
  }
  return { ok: false, value: last }
}

/** budget of this packet (A may add exactly one goal row) — reuses T-0509 checkBudget with explicit bounds */
export function bounds(scope) {
  return scope.write_budget_upper_bounds.budget_bounds_for_checkBudget
}
export function checkRun(scope, before, after) {
  const b = checkBudget(before, after, bounds(scope))
  if (b.stop) return b
  // exact, not just upper bound: the one-shot journey must have produced each A row once
  const exact = ['attempts', 'bound_attempts', 'receipts', 'goal_rows'].filter((k) => after.A[k] - before.A[k] !== 1)
  return exact.length ? { stop: STOPS.JOURNEY, problems: exact.map((k) => `A.${k}:not_exactly_1`) } : { stop: null, problems: [] }
}

/** picker must show exactly one own goal, revision 1, plus the no-goal option */
export function pickGoal(radioValues) {
  const goals = radioValues.filter((v) => v !== 'none')
  if (!radioValues.includes('none') || goals.length !== 1) return { stop: STOPS.GOAL, problems: [`goal_options:${goals.length}`] }
  const m = /^([0-9a-f-]{36})#(\d+)$/.exec(goals[0])
  if (!m || m[2] !== '1') return { stop: STOPS.GOAL, problems: ['goal_option_shape'] }
  return { stop: null, value: goals[0], goalId: m[1], revision: 1 }
}

export function attemptFromHref(href) {
  const m = /^\/practice\/receipt\/([0-9a-f-]{36})$/.exec(String(href ?? ''))
  return m ? m[1] : null
}

/** a visible error text that names a known SQL rejection is a STOP, never retried */
export function classifyError(text) {
  return KNOWN_SQL_ERRORS.some((k) => String(text).includes(k)) ? STOPS.REJECTED : STOPS.AMBIGUOUS
}

const RX = [[/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '[uuid]'], [/eyJ[\w-]{8,}\.[\w-]{8,}\.[\w-]{8,}/g, '[jwt]'], [/[\w.%+-]+@[\w.-]+\.[A-Za-z]{2,}/g, '[email]'], [/(sb-[a-z0-9]+-auth-token[^=]*)=[^;\s"]+/gi, '$1=[cookie]']]
export function redact(v) {
  let s = JSON.stringify(v)
  for (const [r, t] of RX) s = s.replace(r, t)
  return JSON.parse(s)
}

/**
 * The one-shot journey. `pw` = injected playwright module, `creds` = { A:{email,password}, B:{...} }, `log(step)` records.
 * No retries anywhere: every unexpected state returns a stop immediately.
 */
export const TOKEN_URL = /\/auth\/v1\/token\?grant_type=password(&|$)/
/** user.id from the sign-in response JSON; null when missing/unreadable. Token and body are never returned or logged. */
export async function loginUserId(resp) {
  if (!resp || !resp.ok?.()) return null
  try { const id = (await resp.json())?.user?.id; return typeof id === 'string' && id ? id : null } catch { return null }
}
/** the signed-in account must be exactly the approved one for this context; the other approved id is a swap */
export function checkLoginIdentity(expected, who, uid) {
  const want = expected?.[`${who}_user_id`]
  if (!want || !expected?.A_user_id || !expected?.B_user_id || expected.A_user_id === expected.B_user_id) return { stop: STOPS.IDENTITY, problems: ['expected_identity_missing'] }
  if (!uid) return { stop: STOPS.IDENTITY, problems: [`${who}_login_user_unknown`] }
  if (uid !== want) return { stop: STOPS.IDENTITY, problems: [Object.values(expected).includes(uid) ? `${who}_login_user_swapped` : `${who}_login_user_unexpected`] }
  return { stop: null, problems: [] }
}

export async function journey({ pw, baseURL, loadCreds, expectedIdentity, articleId, log, wait = waitFor }) {
  if (!ELIGIBLE_ARTICLES.includes(articleId)) return { stop: STOPS.MATERIAL, problems: ['article_not_eligible'] }
  const pre = checkLoginIdentity(expectedIdentity, 'A', expectedIdentity?.A_user_id)
  if (pre.stop) return pre
  const offOrigin = []
  const browser = await pw.chromium.launch()
  const blocked = { A: 0, B: 0 }
  const authHttp = { A: {}, B: {} }
  const authGate = createAuthGate()
  const authStop = () => authGate.state().stopped
  const ctxFor = async (who) => {
    const ctx = await browser.newContext({ baseURL, viewport: { width: 1280, height: 900 } })
    await ctx.route('**/*', (r) => {
      const req = r.request()
      const ak = authCallKey(req.method(), req.url())
      if (ak) authHttp[who][ak] = (authHttp[who][ak] ?? 0) + 1
      if (ak && authGate.decide(who, req.method(), ak) === 'abort') return r.abort()
      // R3: once STOP is latched, every later mutating request (Auth or app, e.g. a server-action POST) is aborted before dispatch
      if (!ak && authStop() && !READ_METHODS.includes(req.method())) { authGate.blockLater(who, req.method()); return r.abort() }
      if (req.isNavigationRequest() && !sameOrigin(req.url(), baseURL)) { offOrigin.push(who); return r.abort() }
      return ANALYTICS.some((x) => x.test(req.url())) ? (blocked[who]++, r.abort()) : r.continue()
    })
    return ctx
  }
  const login = async (page, who) => {
    await page.goto('/login')
    const at = new URL(page.url())
    if (offOrigin.length || !sameOrigin(at.href, baseURL) || at.pathname !== '/login') return { stop: STOPS.SCOPE, problems: ['login_redirected_before_fill'] }
    const c = loadCreds(who) // credentials read only here, after the origin/redirect check
    await page.fill(SEL.loginEmail, c.email)
    await page.fill(SEL.loginPassword, c.password)
    // the app's own password sign-in response (supabase-js -> /auth/v1/token?grant_type=password); user.id kept in memory only
    const tokenResp = page.waitForResponse((r) => TOKEN_URL.test(r.url()) && r.request().method() === 'POST', { timeout: 20_000 }).catch(() => null)
    await page.click(SEL.loginSubmit)
    const uid = await loginUserId(await tokenResp)
    const id = checkLoginIdentity(expectedIdentity, who, uid)
    if (id.stop) return id
    await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20_000 })
    if (offOrigin.length || !sameOrigin(page.url(), baseURL)) return { stop: STOPS.SCOPE, problems: ['post_login_off_origin'] }
    return null
  }
  try {
    const a = await (await ctxFor('A')).newPage()
    const la = await login(a, 'A'); if (la) return { ...la, blocked, authHttp }
    if (authStop()) return { ...authStop(), blocked, authHttp }
    log('A_login')
    // B signs in (separate context) and is identity-checked BEFORE the first mutation (goal create)
    const b = await (await ctxFor('B')).newPage()
    const lb = await login(b, 'B'); if (lb) return { ...lb, blocked, authHttp }
    if (authStop()) return { ...authStop(), blocked, authHttp }
    log('B_login')
    await a.goto('/library/scripts')
    await a.locator(SEL.goalsSection).first().waitFor()
    if (authStop()) return { ...authStop(), blocked, authHttp }
    await a.getByRole(SEL.goalDraft.role, { name: SEL.goalDraft.name }).click()
    await a.getByRole(SEL.goalConfirmGroup.role, { name: SEL.goalConfirmGroup.name }).getByRole(SEL.goalConfirm.role, { name: SEL.goalConfirm.name }).click()
    log('A_goal_create_clicked_once')
    const listed = await wait(() => a.getByRole(SEL.goalList.role, { name: SEL.goalList.name }).getByRole('listitem').count().catch(() => 0), (n) => n >= 1)
    if (!listed.ok || listed.value !== 1) return { stop: listed.value > 1 ? STOPS.GOAL : STOPS.AMBIGUOUS, problems: [`goal_list_items:${listed.value}`], blocked, authHttp }

    await a.goto(`/practice/article/${articleId}`)
    await a.locator(SEL.picker).waitFor()
    const values = await a.locator(SEL.pickerRadios).evaluateAll((els) => els.map((e) => e.value))
    const g = pickGoal(values)
    if (g.stop) return { ...g, blocked, authHttp }
    await a.locator(`${SEL.pickerRadios}[value="${g.value}"]`).check()
    await a.locator(SEL.pickerStart).click(); log('A_goal_selected')
    await a.getByRole(SEL.choiceGroup.role, { name: SEL.choiceGroup.name }).getByRole('radio').first().click()
    if (authStop()) return { ...authStop(), blocked, authHttp }
    await a.getByRole(SEL.submit.role, { name: SEL.submit.name }).click(); log('A_submitted_once')
    const link = a.locator(SEL.receiptLink)
    try { await link.waitFor({ timeout: 30_000 }) } catch { return { stop: classifyError(await a.locator('[role="alert"],[role="status"]').allInnerTexts().catch(() => [])), problems: ['no_receipt_link'], blocked, authHttp } }
    if (!(await a.locator(SEL.attribution).count())) return { stop: STOPS.GOAL, problems: ['goal_attribution_missing'], blocked, authHttp }
    const attemptId = attemptFromHref(await link.getAttribute('href'))
    if (!attemptId) return { stop: STOPS.JOURNEY, problems: ['receipt_href_shape'], blocked, authHttp }

    await a.goto(`/practice/receipt/${attemptId}`)
    await a.locator(SEL.receiptReady).waitFor(); log('A_receipt_ready')
    await a.reload()
    await a.locator(SEL.receiptReady).waitFor(); log('A_receipt_ready_after_reload')
    const re = await reenterFromHistory(a, attemptId, baseURL, { wait })
    if (re.stop) return { ...re, blocked, authHttp }
    log('A_history_reentry_same_receipt')

    await b.goto(`/practice/receipt/${attemptId}`)
    const bState = (await b.locator(SEL.receiptNotFound).count()) === 1 && (await b.locator(SEL.receiptReady).count()) === 0 ? 'not_found' : 'visible_or_other'
    const iso = checkIsolation({ state: bState })
    if (iso.stop) return { ...iso, blocked, authHttp }
    log('B_denied')
    if (offOrigin.length) return { stop: STOPS.SCOPE, problems: ['navigation_off_origin'], blocked, authHttp }
    if (authStop()) return { ...authStop(), blocked, authHttp }
    return { stop: null, problems: [], authHttp, attemptId, goal: { goalId: g.goalId, revision: 1 }, blocked, authHttp }
  } finally {
    await browser.close()
  }
}

/**
 * Every check that must pass BEFORE credentials are read or any write can happen, in order:
 * gate (execute flag, source pins, raw-byte scope sha, APPROVED, T-0509 binding) -> exact origin -> fresh preflight
 * snapshot (identity, material, before counts, goal zero) -> one-use claim. First failure stops; nothing is retried.
 */
export function preExecute({ scopeBytes, approvedSha, pins, actualPins, baseURL, preflight, articleId, now, fs, markerPath }) {
  const g = gate({ execute: true, scopeBytes, approvedSha, pins, actualPins })
  if (g) return g
  const scope = JSON.parse(Buffer.from(scopeBytes).toString('utf8'))
  const o = checkOrigin(scope, baseURL)
  if (o.stop) return o
  if (!scope.material?.chosen_article || articleId !== scope.material.chosen_article) return { stop: STOPS.MATERIAL, problems: ['not_the_one_scoped_material'] }
  const pf = checkPreflight(scope, sha256(scopeBytes), preflight, { now, articleId, sourceCommit: pins.commit })
  if (pf.stop) return pf
  return claimOneUse(fs, markerPath, JSON.stringify({ scope_sha256: sha256(scopeBytes), claimed_at: new Date(now).toISOString() }) + '\n')
}

/** T-0517: classify an Auth HTTP call by method + path/grant only (no body, no token) */
export function authCallKey(method, url) {
  let u
  try { u = new URL(url) } catch { return null }
  if (!u.pathname.startsWith('/auth/v1/')) return null
  const p = u.pathname.slice('/auth/v1/'.length)
  if (p === 'token') return method + ' token?grant_type=' + (u.searchParams.get('grant_type') ?? '')
  if (p === 'logout') return method + ' logout?scope=' + (u.searchParams.get('scope') ?? '')
  return method + ' ' + p
}
/**
 * Exact per-account Auth HTTP check against scope.auth_http_budget. outcome 'success' | 'failure' per account.
 * Refresh-token calls are counted and reported, never assumed 0, and never part of PASS.
 */
export const READ_ONLY_AUTH = Object.freeze(['GET user'])
export function checkAuthHttp(budget, outcome, observed) {
  // T-0517 R5: only state-changing Auth calls are exact (incl. refresh_token and logout: not granted unless listed).
  // Read-only GET user is observed and reported per account, never capped (other normal pages also call getUser).
  const problems = [], refresh = {}, readOnly = {}
  for (const who of ['A', 'B']) {
    const want0 = budget?.[outcome?.[who]]
    if (!want0) return { stop: STOPS.BUDGET_UNKNOWN, problems: ['auth_budget_or_outcome_missing:' + who] }
    const want = Object.fromEntries(Object.entries(want0).filter(([k]) => !READ_ONLY_AUTH.includes(k)))
    const got = { ...(observed?.[who] ?? {}) }
    refresh[who] = got['POST token?grant_type=refresh_token'] ?? 0
    readOnly[who] = Object.fromEntries(READ_ONLY_AUTH.map((k) => [k, got[k] ?? 0]))
    for (const k of READ_ONLY_AUTH) delete got[k]
    for (const k of new Set([...Object.keys(want), ...Object.keys(got)])) if ((got[k] ?? 0) !== (want[k] ?? 0)) problems.push(who + '.' + k + ':' + (got[k] ?? 0) + '!=' + (want[k] ?? 0))
  }
  return problems.length ? { stop: STOPS.BUDGET_EXCEEDED, problems, refresh, readOnly } : { stop: null, problems: [], refresh, readOnly }
}

/**
 * T-0517 R4 — read-only re-entry: /practice -> own history (T-0508 PracticeAttemptHistory) -> the SAME receipt.
 * Exactly one history link must point at /practice/receipt/<attemptId>; it is opened by click (normal navigation), and the
 * receipt must render ready at that same path. Reads only; any other state stops (no retry, no other link, no guessed id).
 */
export async function reenterFromHistory(page, attemptId, baseURL, { wait = waitFor } = {}) {
  await page.goto('/practice')
  const sec = page.locator(SEL.history)
  await sec.waitFor()
  const state = await sec.getAttribute('data-state')
  if (state !== 'ok') return { stop: STOPS.JOURNEY, problems: ['history_state:' + state] } // readPracticeAttemptHistory states: ok | signed_out | unavailable
  const href = '/practice/receipt/' + attemptId
  // the list is rendered inside ReceiptViewerGate: hidden while useStoryAuthGuard is 'checking'. Wait (bounded, read-only)
  // until the exact visible link appears or the gate reports a changed viewer; never click before that, never resend.
  const link = page.locator(SEL.historyOpen + '[href="' + href + '"]:visible')
  const changed = page.locator(SEL.viewerChanged)
  const seen = await wait(async () => ({ links: await link.count().catch(() => 0), changed: await changed.count().catch(() => 0) }), (v) => v.links >= 1 || v.changed >= 1)
  if (seen.value?.changed >= 1) return { stop: STOPS.IDENTITY, problems: ['history_viewer_changed'] }
  if (!seen.ok) return { stop: STOPS.JOURNEY, problems: ['history_link_timeout'] }
  const n = seen.value.links
  if (n !== 1) return { stop: STOPS.JOURNEY, problems: ['history_links_to_attempt:' + n] }
  await link.click()
  await page.locator(SEL.receiptReady).waitFor()
  const at = new URL(page.url())
  if (!sameOrigin(at.href, baseURL) || at.pathname !== href) return { stop: STOPS.JOURNEY, problems: ['history_reentry_other_receipt'] }
  return { stop: null, problems: [] }
}

/**
 * T-0517 R6 — enforce the mutating Auth budget BEFORE network dispatch (called from the existing ctx.route).
 * Allowed through: the first password POST per account; at most one attempt-local logout?scope=local per account, only
 * after that account's own login (the app's failure cleanup); every read-only GET (e.g. extra GET /auth/v1/user from
 * normal pages). Everything else that can change Auth state — a second password POST, any refresh_token, a global or
 * second logout, any other non-GET /auth/v1 call — is aborted and latches STOP; after the latch every mutating Auth
 * request is aborted. Pure state machine: no SDK/config change.
 */
export const READ_METHODS = Object.freeze(['GET', 'HEAD', 'OPTIONS'])
export function createAuthGate() {
  const st = { stopped: null, logins: { A: 0, B: 0 }, logouts: { A: 0, B: 0 }, aborted: [] }
  const latch = (who, key, why) => { st.aborted.push(who + ':' + key); if (!st.stopped) st.stopped = { stop: STOPS.BUDGET_EXCEEDED, problems: ['auth_blocked_before_dispatch:' + who + ':' + why] }; return 'abort' }
  return {
    decide(who, method, key) {
      if (!key) return 'continue'
      if (method === 'GET') return 'continue' // read-only (observed, reported)
      if (st.stopped) { st.aborted.push(who + ':' + key); return 'abort' }
      if (key === 'POST token?grant_type=password') return st.logins[who]++ === 0 ? 'continue' : latch(who, key, 'second_password_login')
      if (key === 'POST logout?scope=local') return st.logins[who] === 1 && st.logouts[who]++ === 0 ? 'continue' : latch(who, key, 'unscoped_local_logout')
      if (key === 'POST token?grant_type=refresh_token') return latch(who, key, 'refresh_not_granted')
      if (key.startsWith('POST logout')) return latch(who, key, 'global_logout')
      return latch(who, key, 'mutating_auth_not_granted')
    },
    blockLater(who, method) { st.aborted.push(who + ':app ' + method) },
    state: () => ({ stopped: st.stopped, logins: { ...st.logins }, logouts: { ...st.logouts }, aborted: [...st.aborted] }),
  }
}

/**
 * T-0517 dependency preflight — resolve the declared @playwright/test of apps/web (standard Node resolution from
 * apps/web/package.json) and import it BEFORE any approval gate can claim the one-use marker. Missing or unloadable =>
 * STOP_DEPENDENCY_MISSING, nothing claimed. No install, link or config change.
 */
export const STOP_DEPENDENCY_MISSING = 'STOP_DEPENDENCY_MISSING'
export async function loadPlaywright({ appPackageJson, createRequireFn, importFn }) {
  let path
  try { path = createRequireFn(appPackageJson).resolve('@playwright/test') } catch { return { stop: STOP_DEPENDENCY_MISSING, problems: ['playwright_unresolvable_from_apps_web'] } }
  let ns
  try { ns = await importFn(path) } catch { return { stop: STOP_DEPENDENCY_MISSING, problems: ['playwright_import_failed'] } }
  const pw = normalizePlaywright(ns)
  return pw ? { stop: null, problems: [], pw } : { stop: STOP_DEPENDENCY_MISSING, problems: ['playwright_chromium_launch_unusable'] }
}
/** CJS index.js imported dynamically exposes the exports on namespace.default; pick whichever carries a usable chromium.launch */
export function normalizePlaywright(ns) {
  for (const c of [ns, ns?.default]) if (c && typeof c.chromium?.launch === 'function') return c
  return null
}
/** order contract: dependency first, then the gates that claim the marker. A dependency stop never reaches pre(). */
export async function prepareExecute({ loadDep, pre }) {
  const dep = await loadDep()
  if (dep.stop) return { stop: dep.stop, problems: dep.problems }
  const g = pre()
  return g.stop ? g : { stop: null, problems: [], pw: dep.pw }
}
