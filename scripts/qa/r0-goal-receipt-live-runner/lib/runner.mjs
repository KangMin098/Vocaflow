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
export const RUNNER_STOPS = Object.freeze({ ...STOPS, NOT_APPROVED: 'EXTERNAL_DECISION', NO_EXECUTE: 'NOT_EXECUTED_DEFAULT' })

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
})
export const ANALYTICS = Object.freeze([/\/api\/analytics\/event(\?|$)/, /posthog/i])

export const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex')

/** Gate before any live action. Returns null when allowed, else a stop. Scope must be APPROVED and hash-bound. */
export function gate({ scopeBytes, approvedSha, pins, actualPins, execute }) {
  if (!execute) return { stop: RUNNER_STOPS.NO_EXECUTE, problems: [] }
  const src = checkSourcePins(pins, actualPins)
  if (src.stop) return src
  const sc = checkScope({ sha256 }, scopeBytes, approvedSha)
  if (sc.stop) return sc
  let scope
  try { scope = JSON.parse(Buffer.from(scopeBytes).toString('utf8')) } catch { return { stop: STOPS.SCOPE, problems: ['scope_unparseable'] } }
  if (scope.status !== 'APPROVED') return { stop: RUNNER_STOPS.NOT_APPROVED, problems: [`status:${scope.status}`] }
  if (scope.binds?.t0509_scope_file_sha256 !== T0509.scopeSha256) return { stop: STOPS.SCOPE, problems: ['t0509_binding'] }
  return null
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
export async function journey({ pw, baseURL, creds, articleId, log }) {
  if (!ELIGIBLE_ARTICLES.includes(articleId)) return { stop: STOPS.MATERIAL, problems: ['article_not_eligible'] }
  const browser = await pw.chromium.launch()
  const blocked = { A: 0, B: 0 }
  const ctxFor = async (who) => {
    const ctx = await browser.newContext({ baseURL, viewport: { width: 1280, height: 900 } })
    await ctx.route('**/*', (r) => (ANALYTICS.some((x) => x.test(r.request().url())) ? (blocked[who]++, r.abort()) : r.continue()))
    return ctx
  }
  const login = async (page, c) => {
    await page.goto('/login')
    await page.fill(SEL.loginEmail, c.email)
    await page.fill(SEL.loginPassword, c.password)
    await page.click(SEL.loginSubmit)
    await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20_000 })
  }
  try {
    const a = await (await ctxFor('A')).newPage()
    await login(a, creds.A); log('A_login')
    await a.goto('/library/scripts')
    await a.locator(SEL.goalsSection).first().waitFor()
    await a.getByRole(SEL.goalDraft.role, { name: SEL.goalDraft.name }).click()
    await a.getByRole(SEL.goalConfirmGroup.role, { name: SEL.goalConfirmGroup.name }).getByRole(SEL.goalConfirm.role, { name: SEL.goalConfirm.name }).click()
    log('A_goal_create_clicked_once')
    const listed = await a.getByRole(SEL.goalList.role, { name: SEL.goalList.name }).getByRole('listitem').count().catch(() => -1)
    if (listed !== 1) return { stop: STOPS.AMBIGUOUS, problems: [`goal_list_items:${listed}`], blocked }

    await a.goto(`/practice/article/${articleId}`)
    await a.locator(SEL.picker).waitFor()
    const values = await a.locator(SEL.pickerRadios).evaluateAll((els) => els.map((e) => e.value))
    const g = pickGoal(values)
    if (g.stop) return { ...g, blocked }
    await a.locator(`${SEL.pickerRadios}[value="${g.value}"]`).check()
    await a.locator(SEL.pickerStart).click(); log('A_goal_selected')
    await a.getByRole(SEL.choiceGroup.role, { name: SEL.choiceGroup.name }).getByRole('radio').first().click()
    await a.getByRole(SEL.submit.role, { name: SEL.submit.name }).click(); log('A_submitted_once')
    const link = a.locator(SEL.receiptLink)
    try { await link.waitFor({ timeout: 30_000 }) } catch { return { stop: classifyError(await a.locator('[role="alert"],[role="status"]').allInnerTexts().catch(() => [])), problems: ['no_receipt_link'], blocked } }
    if (!(await a.locator(SEL.attribution).count())) return { stop: STOPS.GOAL, problems: ['goal_attribution_missing'], blocked }
    const attemptId = attemptFromHref(await link.getAttribute('href'))
    if (!attemptId) return { stop: STOPS.JOURNEY, problems: ['receipt_href_shape'], blocked }

    await a.goto(`/practice/receipt/${attemptId}`)
    await a.locator(SEL.receiptReady).waitFor(); log('A_receipt_ready')
    await a.reload()
    await a.locator(SEL.receiptReady).waitFor(); log('A_receipt_ready_after_reload')

    const b = await (await ctxFor('B')).newPage()
    await login(b, creds.B); log('B_login')
    await b.goto(`/practice/receipt/${attemptId}`)
    const bState = (await b.locator(SEL.receiptNotFound).count()) === 1 && (await b.locator(SEL.receiptReady).count()) === 0 ? 'not_found' : 'visible_or_other'
    const iso = checkIsolation({ state: bState })
    if (iso.stop) return { ...iso, blocked }
    log('B_denied')
    return { stop: null, problems: [], attemptId, goal: { goalId: g.goalId, revision: 1 }, blocked }
  } finally {
    await browser.close()
  }
}
