// D:/workspace/Vocaflow-AI-Control/runtime/execution-coordinator/r0-trial-link-pilot-prep/run.pilot.mjs
// R0-TRIAL-LINK-LOOPBACK-PILOT-R3-EB74A88F — loopback dev-only active pilot of the integrated trial-link bridge.
// PREPARED ONLY. Structure follows dashboard-auth-readonly-r3-c2a46424/run.r3.mjs; none of its approvals, markers, credentials or tokens are reused.
//
//   node run.pilot.mjs                       → preflight only (no browser writes, no Auth, no DB). Prints PREPARED_NOT_EXECUTED.
//   node run.pilot.mjs --execute --approval <approval.pilot.json>
//                                            → requires a NEW exact approval, the pilot server on 127.0.0.1:3311 and before.json.
//
// One shot: execution-used.pilot.json is created with flag 'wx' before the first write; if it exists the run refuses.
// No automatic retry. Any ambiguous write (network error · 5xx · unexpected shape) stops with a closed code.
// Nothing raw is persisted: no HAR/trace/video/storageState, no cookie values, tokens, emails, user ids or linkIds.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'

import { attestServed, budgetsExact, createPolicy, sha } from './collector.pilot.mjs'
// R2 (T-0374): classified preflight stages (P1) and isolated tsconfig byte checks (P2)
import { runPreflightStages } from './preflight-stages.mjs'
import { deviations, snapshot } from './pilot-tsconfig-owned.mjs'
// R3: terminal evidence on every executed path (closed HTTP status/code, sanitized counters, finished_at after owned cleanup)
import { SERVER_ERROR_CODES, UNKNOWN, finalizeTerminal, observeHttp } from './terminal-evidence.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
// Isolated source: a detached checkout frozen at scope.source_head. Private config stays in main-serving and is read into memory only.
const ROOT = 'D:/workspace/vocaflow-u03'
const CONFIG_ENV = 'D:/workspace/Vocaflow-main-serving/apps/web/.env.local'
const CONTROL = 'D:/workspace/Vocaflow-AI-Control'
// source pins are frozen once in scope.pilot.json (source_head 2d3e3440, isolated checkout D:/workspace/vocaflow-u03); this script never re-pins
const PILOT_ORIGIN = 'http://127.0.0.1:3311'
const req = createRequire(`${ROOT}/apps/web/package.json`)
const { parse } = req('dotenv')
const arg = (name) => process.argv[process.argv.indexOf(name) + 1]
const scope = JSON.parse(fs.readFileSync(path.join(HERE, 'scope.pilot.json'), 'utf8'))
const WEB = `${ROOT}/apps/web`
const ps = (cmd) => execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', cmd], { encoding: 'utf8' }).trim()
const PACKET = ['collector.pilot.mjs', 'run.pilot.mjs', 'verify.pilot.mjs', 'db-snapshot.pilot.sql', 'start-server.pilot.mjs', 'scope.pilot.json', 'preflight-stages.mjs', 'pilot-tsconfig-owned.mjs', 'terminal-evidence.mjs', 'verify-core.mjs']
// R2: pins are LF-normalized content hashes (the isolated checkout may use core.autocrlf=true)
const lfSha = (b) => sha(Buffer.from(b.toString('utf8').replace(/\r\n/g, '\n'), 'utf8'))
const packetSha = () => Object.fromEntries(PACKET.map((f) => [f, sha(fs.readFileSync(path.join(HERE, f)))]))

function pins() {
  // the isolated checkout, not main: detached at the frozen head with a clean tracked tree (main-serving HEAD is not asserted)
  assert.equal(execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim(), scope.source_head, 'SOURCE_HEAD_CHANGED')
  assert.equal(execFileSync('git', ['status', '--porcelain', '--untracked-files=no'], { cwd: ROOT, encoding: 'utf8' }).trim(), '', 'SOURCE_TREE_DIRTY')
  for (const [rel, hash] of Object.entries(scope.source_sha256_lf)) assert.equal(lfSha(fs.readFileSync(`${ROOT}/${rel}`)), hash, 'SOURCE_CHANGED_REQUIRES_REVIEW')
}

// ── preflight that never writes ──
pins()
const web = parse(fs.readFileSync(CONFIG_ENV)) // private config from main-serving; values stay in memory; never printed or copied
const accounts = parse(fs.readFileSync(`${CONTROL}/.env.lcp-story-dev-e2e.local`))
const backend = new URL(web.NEXT_PUBLIC_SUPABASE_URL)
assert.equal(backend.hostname, 'jajenrevcbmrpaliomxv.supabase.co', 'WRONG_DEV_PROJECT')
for (const actor of ['A', 'B']) for (const s of ['EMAIL', 'PASSWORD', 'USER_ID']) assert.ok(accounts[`VFC_STORY_DEV_LEARNER_${actor}_${s}`], 'MISSING_PRIVATE_QA_CONFIGURATION')
assert.ok(accounts.VFC_STORY_DEV_COHORT, 'MISSING_PRIVATE_QA_CONFIGURATION')
assert.notEqual(accounts.VFC_STORY_DEV_LEARNER_A_USER_ID, accounts.VFC_STORY_DEV_LEARNER_B_USER_ID, 'ACTORS_NOT_DISTINCT')
if (!process.argv.includes('--execute')) {
  console.log(JSON.stringify({ request_id: scope.request_id, status: 'PREPARED_NOT_EXECUTED', source_pins_match: true, credentials_present: true, packet_sha256: packetSha(), required_new_auth_logins: { A: 1, B: 1 } }))
  process.exit(0)
}

// ── approval ──
assert.ok(process.argv.includes('--approval'), 'NEW_EXACT_APPROVAL_REQUIRED')
const approval = JSON.parse(fs.readFileSync(arg('--approval'), 'utf8'))
assert.equal(approval.approved, true, 'NOT_APPROVED')
assert.equal(approval.scope, scope.request_id, 'WRONG_APPROVAL_SCOPE')
assert.deepEqual(approval.packet_sha256, packetSha(), 'APPROVAL_PACKET_SHA_MISMATCH')
assert.equal(approval.source_head, scope.source_head, 'APPROVAL_SOURCE_HEAD_MISMATCH')
assert.equal(approval.local_origin, PILOT_ORIGIN, 'PILOT_ORIGIN_ONLY')
assert.deepEqual(approval.auth_logins_max, { A: 1, B: 1 }, 'WRONG_AUTH_BUDGET')
assert.deepEqual(approval.db_bounds, scope.db_bounds_new_tables_only, 'WRONG_DB_BOUNDS')
assert.equal(approval.fit_trial_sql_applied_confirmed, true, 'FIT_TRIAL_SQL_NOT_CONFIRMED')
assert.ok(Date.parse(approval.expires_at) > Date.now(), 'APPROVAL_EXPIRED')
// R3: any attempted --execute consumes this approval, even if it stops before the armed marker (wx; a second attempt refuses here)
fs.writeFileSync(path.join(HERE, 'attempt-consumed.pilot.json'), JSON.stringify({ request_id: scope.request_id, attempted_at: new Date().toISOString(), packet_sha256: approval.packet_sha256, status: 'APPROVAL_CONSUMED_BY_ATTEMPT' }), { flag: 'wx' })
const before = JSON.parse(fs.readFileSync(path.join(HERE, 'before.json'), 'utf8'))
assert.ok(Object.values(before.tables_present ?? {}).every(Boolean) && Object.keys(before.tables_present ?? {}).length === 5, 'NOT_READY_TABLES_ABSENT')
const fns = before.fit_trial_functions ?? {}
assert.ok(fns.total === 10 && fns.service_role_exec === 8 && fns.anon_or_authenticated_exec === 0, 'NOT_READY_FUNCTIONS_UNEXPECTED')
assert.ok(Object.keys(fns.rpcs_service_role ?? {}).length === 8 && Object.values(fns.rpcs_service_role).every(Boolean), 'NOT_READY_RPCS_ABSENT')
assert.ok(Object.keys(fns.internal_not_service_role ?? {}).length === 2 && Object.values(fns.internal_not_service_role).every(Boolean), 'NOT_READY_INTERNAL_FUNCTIONS_EXPOSED')
assert.equal(before.fit_trial_rows?.records >= 0, true, 'NOT_READY_TABLES_ABSENT')
assert.equal(before.cohort_learners_present >= 2, true, 'COHORT_NOT_PRESENT')
assert.equal(typeof before.d2_link_events_allowed, 'boolean', 'D2_STATE_UNKNOWN')
assert.equal(before.d2_link_events_allowed, approval.d2_link_events_allowed, 'D2_STATE_DIFFERS_FROM_APPROVAL')
// D2 was applied (T-0360, definition sha 2f8653c2…) → the ≤7 event path. The run-time snapshot must still show that exact definition.
assert.equal(before.d2_link_events_allowed, true, 'D2_EXPECTED_APPLIED')
assert.equal(before.funnel_check_sha256, '2f8653c2d7a55beb0172139b0232c4124ab6f9c1b9a1ec9c0868dbcde5a0530b', 'D2_DEFINITION_CHANGED')

const { chromium } = req('@playwright/test')
const out = path.join(HERE, 'result.pilot.json')
const proof = { request_id: scope.request_id, source_head: scope.source_head, status: 'PREFLIGHT', preflight: [], steps: [], counts: null, stop: null, http: [] }
const save = () => fs.writeFileSync(out, JSON.stringify(proof, null, 2))
const pre = (name, pass) => { proof.preflight.push({ name, pass: Boolean(pass) }); save(); assert.ok(pass, name) }
const step = (name, pass) => { proof.steps.push({ name, pass: Boolean(pass) }); save(); assert.ok(pass, name) }
const STOP = new Set(['PREFLIGHT_STAGE_FAILED', 'TRACKED_BYTES_CHANGED', 'SOURCE_HEAD_CHANGED', 'SOURCE_TREE_DIRTY', 'SOURCE_CHANGED_REQUIRES_REVIEW', 'SERVER_IS_PILOT', 'LINK_PAGE_GATE_ON', 'SERVER_RECEIPT_MATCH', 'RECEIPT_PROCESS_OWNS_PORT', 'SERVED_FROM_FROZEN_SOURCE', 'GATES_EXPECTED', 'HEADERS_MATCH', 'HOST_COOKIE_ON_LOOPBACK', 'COLLECTOR_READY',
  'RECORD_FAILED_NO_RETRY', 'LOGIN_FAILED_NO_RETRY', 'WRONG_QA_IDENTITY', 'WRONG_QA_COHORT', 'NOT_SYNTHETIC_QA', 'LANDED_ON_LINK_PAGE', 'PREPARE_SUMMARY_EXACT', 'CLAIM_LINKED',
  'A_RESULT_HAS_RECORD', 'B_RESULT_EMPTY', 'B_WITHDRAW_DENIED', 'A_WITHDRAWN', 'A_RESULT_ABSENT', 'NO_BLOCKED_REQUESTS_IN_FLOW', 'BUDGETS_EXACT'])
const code = (e) => (e && STOP.has(e.message) ? e.message : 'UNCLASSIFIED')
let phase = 'SETUP'
let browser
let policyRef = null // R3: the collector is read in finally on every path
process.on('unhandledRejection', () => { proof.status = 'STOPPED_EVIDENCE_REQUIRED_NO_RETRY'; proof.stop = { phase, code: 'UNHANDLED_REJECTION' }; process.exitCode = 1; save() })

try {
  // ── pre-write checks (no write, no Auth) ──
  phase = 'PREFLIGHT'
  pins()
  pre('SOURCE_SHA_MATCH', true)
  const probe = await fetch(`${PILOT_ORIGIN}/api/fit/trial`, { signal: AbortSignal.timeout(60000), redirect: 'error' }).catch(() => null)
  pre('SERVER_IS_PILOT', probe !== null && new URL(PILOT_ORIGIN).port === '3311')
  const probeBody = await probe.json().catch(() => null)
  pre('GATES_EXPECTED', probe.status === 401 && probeBody?.code === 'unauthenticated')
  pre('HEADERS_MATCH', /application\/json/.test(probe.headers.get('content-type') ?? '') && probe.headers.get('cache-control') === 'no-store' && probe.headers.getSetCookie().length === 0)
  const linkPage = await fetch(`${PILOT_ORIGIN}/fit/link`, { signal: AbortSignal.timeout(120000), redirect: 'error' })
  const linkHtml = await linkPage.text()
  pre('LINK_PAGE_GATE_ON', linkPage.status === 200 && linkHtml.includes('체험 기록을 내 계정에 연결할까요?') && linkPage.headers.getSetCookie().length === 0)

  // ── F03: the process serving :3311 is the one start-server.pilot.mjs started, from the frozen source, in its fresh distDir ──
  const receipt = JSON.parse(fs.readFileSync(path.join(HERE, 'server-receipt.pilot.json'), 'utf8'))
  pre('SERVER_RECEIPT_MATCH', receipt.request_id === scope.request_id && receipt.source_head === scope.source_head && receipt.port === 3311 && receipt.host === '127.0.0.1' &&
    receipt.cwd === WEB && /^\.next-pilot-trial-link-[0-9a-f]{8}$/.test(receipt.dist_dir) && receipt.source_pins_sha256 === sha(JSON.stringify(scope.source_sha256_lf)) && receipt.pins_verified_at_start === true)
  const listenPid = Number(ps('(Get-NetTCPConnection -LocalAddress 127.0.0.1 -LocalPort 3311 -State Listen | Select-Object -First 1 -ExpandProperty OwningProcess)'))
  const owner = JSON.parse(fs.readFileSync(path.join(WEB, receipt.dist_dir, '.dev-server-owner.json'), 'utf8'))
  const ancestry = []
  for (let p = listenPid, i = 0; p && i < 6; i += 1) {
    ancestry.push(p)
    p = Number(ps(`(Get-CimInstance Win32_Process -Filter "ProcessId=${p}").ParentProcessId`)) || 0
  }
  proof.server = { receipt_pid_in_listener_ancestry: ancestry.includes(receipt.pid), listener_is_dist_owner: owner.pid === listenPid, owner_cwd_match: owner.cwd.replaceAll('\\', '/') === WEB, dist_dir: receipt.dist_dir }
  pre('RECEIPT_PROCESS_OWNS_PORT', listenPid > 0 && ancestry.includes(receipt.pid) && owner.pid === listenPid && proof.server.owner_cwd_match)
  pins()
  const disk = (rel) => fs.readFileSync(`${ROOT}/${rel}`, 'utf8')
  const apiArtifact = fs.readFileSync(path.join(WEB, receipt.dist_dir, 'server/app/api/fit/trial/route.js'), 'utf8')
  const linkArtifact = fs.readFileSync(path.join(WEB, receipt.dist_dir, 'server/app/(marketing)/fit/link/page.js'), 'utf8')
  const served = [
    ...attestServed(apiArtifact, ['apps/web/src/app/api/fit/trial/route.ts', 'apps/web/src/lib/textfit/trial-link-server.ts', 'apps/web/src/lib/textfit/trial-link-store.ts', 'apps/web/src/lib/textfit/trial-link-contract.ts'], disk),
    ...attestServed(linkArtifact, ['apps/web/src/app/(marketing)/fit/link/page.tsx', 'apps/web/src/components/textfit/TrialLinkConsent.tsx'], disk),
  ]
  proof.served_source = served.map((x) => ({ ...x, pinned_sha256: scope.source_sha256_lf[x.source_path] }))
  pre('SERVED_FROM_FROZEN_SOURCE', served.every((x) => x.pass))

  // ── P2: tracked bytes unchanged after startup and the first required compile. Never restore live source; record safe rel path + hash only ──
  const tracked = deviations(receipt.tracked_before, snapshot(WEB, Object.keys(receipt.tracked_before)))
  // next-env.d.ts is git-ignored: created-when-absent is expected (owned by this start); any change of an existing one is a deviation
  const trackedBad = tracked.filter((d) => !(d.path === 'next-env.d.ts' && d.before === 'absent'))
  proof.tracked_bytes = { checked: Object.keys(receipt.tracked_before), deviations: trackedBad.map((d) => ({ path: d.path, before: d.before, after: d.after })), next_env_created: tracked.some((d) => d.path === 'next-env.d.ts' && d.before === 'absent') }
  pre('TRACKED_BYTES_CHANGED', trackedBad.length === 0)
  pre('PILOT_TSCONFIG_SELECTED', receipt.tsconfig?.name === `tsconfig.pilot-${receipt.dist_dir.slice(-8)}.json` && fs.existsSync(path.join(WEB, receipt.tsconfig.name)))

  // ── P1: classified preflight stages (browser_launch · context_create · probe_navigate · probe_cookie_set_read_remove) ──
  // persisted even before arming; on failure the run stops with the stage + safe class only (no raw error text)
  const stages = await runPreflightStages({
    chromium,
    origin: PILOT_ORIGIN,
    timeoutMs: 30000,
    persist: (rec) => { proof.preflight_stages = rec.preflight_stages; proof.counters_pre_arm = rec.counters; save() },
  })
  if (!stages.ok) {
    proof.preflight_stage_failure = { stage: stages.stage, error_class: stages.error_class }
    pre('PREFLIGHT_STAGE_FAILED', false)
  }
  pre('HOST_COOKIE_ON_LOOPBACK', true)
  browser = stages.browser
  await stages.context.close()
  const policy = createPolicy({ pilotOrigin: PILOT_ORIGIN, backendOrigin: backend.origin, d2Applied: approval.d2_link_events_allowed })
  policyRef = policy
  async function newActorContext(actor) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' })
    // sendBeacon off so the analytics client falls back to fetch and every event passes the router
    await ctx.addInitScript(() => { Object.defineProperty(navigator, 'sendBeacon', { value: undefined, configurable: true }) })
    await ctx.route('**/*', async (route) => {
      const r = route.request()
      const u = new URL(r.url())
      let eventBody = null
      let trialOp = null
      if (u.pathname === '/api/analytics/event') { try { eventBody = r.postDataJSON() } catch { eventBody = null } }
      if (u.pathname === '/api/fit/trial' && r.method() === 'POST') { try { trialOp = r.postDataJSON()?.op ?? null } catch { trialOp = null } }
      const d = policy.decide({ origin: u.origin, pathname: u.pathname, method: r.method(), grantType: u.searchParams.get('grant_type'), eventBody, actor: actor.current, trialOp })
      return d.action === 'continue' ? route.continue() : route.abort('blockedbyclient')
    })
    return ctx
  }
  // the "actor" label of the anonymous context becomes A after A's login (same browser, same trial cookies)
  const actorA = { current: 'anon' }
  const actorB = { current: 'B' }
  const ctxA = await newActorContext(actorA)
  const pageA = await ctxA.newPage()
  // R2: the cookie probe already ran as the classified stage above (Playwright-fulfilled empty text/html, dedicated cookie set/read/remove)
  pre('COLLECTOR_READY', !policy.armed && policy.counts.events_total === 0 && Object.keys(policy.counts.events).length === 0 &&
    Object.keys(policy.counts.trial_api).length === 0 && policy.counts.auth_password_grants.A === 0 && policy.counts.auth_password_grants.B === 0 &&
    Object.keys(policy.counts.blocked).length === 0)

  // ── one-shot marker immediately before the FIRST write-capable navigation; only then arm the collector ──
  proof.started_at = new Date().toISOString()
  fs.writeFileSync(path.join(HERE, 'execution-used.pilot.json'), JSON.stringify({ request_id: scope.request_id, started_at: proof.started_at, packet_sha256: approval.packet_sha256, status: 'STARTED_NO_RETRY' }), { flag: 'wx' })
  policy.arm()
  proof.status = 'IN_PROGRESS'
  await pageA.goto(`${PILOT_ORIGIN}/fit`, { waitUntil: 'domcontentloaded' })

  // 1. record 1 (anonymous)
  phase = 'RECORD'
  await pageA.getByTestId('fit-trial-open').click()
  const recordResp = pageA.waitForResponse((r) => new URL(r.url()).pathname === '/api/fit/trial' && r.request().method() === 'POST', { timeout: 30000 })
  await pageA.getByText('how familiar and unfamiliar words affect reading differently').click()
  await pageA.getByRole('button', { name: '제출', exact: true }).click()
  const rec = await recordResp
  proof.http.push(await observeHttp('RECORD', rec))
  save()
  step('RECORD_FAILED_NO_RETRY', rec.status() === 200)
  await pageA.getByTestId('fit-trial-record-saved').waitFor({ timeout: 15000 })

  // 2. A login 1 (normal password grant) via the saved-notice link → /login?next=/fit/link
  async function login(page, actorLabel, actor) {
    phase = `LOGIN_${actor}`
    await page.locator('input[type=email]').fill(accounts[`VFC_STORY_DEV_LEARNER_${actor}_EMAIL`])
    await page.locator('input[type=password]').fill(accounts[`VFC_STORY_DEV_LEARNER_${actor}_PASSWORD`])
    actorLabel.current = actor
    policy.expectLogin(actor)
    const grant = page.waitForResponse((r) => new URL(r.url()).origin === backend.origin && new URL(r.url()).pathname === '/auth/v1/token' && r.request().method() === 'POST', { timeout: 30000 })
    await page.locator('form button[type=submit]').click()
    const g = await grant
    step('LOGIN_FAILED_NO_RETRY', g.status() === 200)
    const body = await g.json()
    step('WRONG_QA_IDENTITY', body.user?.id === accounts[`VFC_STORY_DEV_LEARNER_${actor}_USER_ID`])
    step('WRONG_QA_COHORT', body.user?.app_metadata?.vfc_dev_run === accounts.VFC_STORY_DEV_COHORT)
    step('NOT_SYNTHETIC_QA', body.user?.app_metadata?.vfc_actor === 'ai_development')
    await page.waitForURL(`${PILOT_ORIGIN}/fit/link`, { timeout: 60000 })
    step('LANDED_ON_LINK_PAGE', true)
  }
  await pageA.getByTestId('fit-trial-link-login').click()
  await pageA.waitForURL(/\/login\?next=%2Ffit%2Flink$/, { timeout: 60000 })
  await login(pageA, actorA, 'A')

  // 3. prepare 1
  phase = 'PREPARE'
  await pageA.getByTestId('trial-link-prepare').click()
  await pageA.getByTestId('trial-link-summary').waitFor({ timeout: 30000 })
  step('PREPARE_SUMMARY_EXACT', /1건/.test(await pageA.getByTestId('trial-link-count').innerText()))

  // 4. explicit consent claim 1 → 5. result (the UI reads it once)
  phase = 'CLAIM'
  await pageA.getByTestId('trial-link-agree').check()
  // A's linkId is taken from A's own claim response into memory only (never saved) — needed for B's denied withdraw
  const claimResp = pageA.waitForResponse((r) => new URL(r.url()).pathname === '/api/fit/trial' && r.request().method() === 'POST', { timeout: 30000 })
  await pageA.getByTestId('trial-link-accept').click()
  const claimed = await claimResp
  proof.http.push(await observeHttp('CLAIM', claimed))
  save()
  const aLinkId = claimed.status() === 200 ? ((await claimed.json().catch(() => null))?.linkId ?? null) : null
  await pageA.getByTestId('trial-link-records').waitFor({ timeout: 30000 })
  step('CLAIM_LINKED', (await pageA.getByTestId('trial-link-linked').getAttribute('data-replayed')) === '0')
  step('A_RESULT_HAS_RECORD', (await pageA.getByTestId('trial-link-record').count()) === 1)
  step('CLAIM_LINKED', typeof aLinkId === 'string')

  // 6. B login 1 — separate context, no trial cookies. B reads its own result; B's withdraw of A's link is denied.
  phase = 'B'
  const ctxB = await newActorContext(actorB)
  const pageB = await ctxB.newPage()
  await pageB.goto(`${PILOT_ORIGIN}/login?next=%2Ffit%2Flink`, { waitUntil: 'domcontentloaded' })
  await login(pageB, actorB, 'B')
  const bResult = await pageB.evaluate(async () => { const r = await fetch('/api/fit/trial', { cache: 'no-store' }); return { status: r.status, n: (await r.json()).records?.length ?? -1 } })
  proof.http.push({ phase: 'B_RESULT', http_status: Number.isInteger(bResult.status) ? bResult.status : null, code: null, code_source: 'none' })
  step('B_RESULT_EMPTY', bResult.status === 200 && bResult.n === 0)
  const bWithdraw = await pageB.evaluate(async (linkId) => {
    const r = await fetch('/api/fit/trial', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ op: 'withdraw', linkId }) })
    return { status: r.status, code: (await r.json()).code ?? null }
  }, aLinkId)
  proof.http.push({ phase: 'B_WITHDRAW', http_status: Number.isInteger(bWithdraw.status) ? bWithdraw.status : null, code: typeof bWithdraw.code === 'string' ? (SERVER_ERROR_CODES.includes(bWithdraw.code) ? bWithdraw.code : UNKNOWN.NOT_ALLOWED) : UNKNOWN.NO_CODE, code_source: SERVER_ERROR_CODES.includes(bWithdraw.code) ? 'body' : 'unknown' })
  step('B_WITHDRAW_DENIED', bWithdraw.status === 403 && bWithdraw.code === 'link_other_account')

  // 7. A withdraw 1 — same A page, no reload, through the UI confirm step
  phase = 'WITHDRAW_A'
  await pageA.getByTestId('trial-link-withdraw').click()
  await pageA.getByTestId('trial-link-withdraw-confirm-btn').click()
  await pageA.getByTestId('trial-link-withdrawn').waitFor({ timeout: 30000 })
  step('A_WITHDRAWN', (await pageA.getByTestId('trial-link-withdrawn').getAttribute('data-replayed')) === '0')

  // 8. A result — the record is absent (A's 2nd result read; the 1st was the UI's own read after claim)
  phase = 'RESULT_A'
  const aAfter = await pageA.evaluate(async () => { const r = await fetch('/api/fit/trial', { cache: 'no-store' }); return { status: r.status, n: (await r.json()).records?.length ?? -1 } })
  // F02 — sanitized time after the last allowed response; verify requires the after snapshot >= finished_at + 5 s
  proof.http.push({ phase: 'RESULT_A', http_status: Number.isInteger(aAfter.status) ? aAfter.status : null, code: null, code_source: 'none' })
  step('A_RESULT_ABSENT', aAfter.status === 200 && aAfter.n === 0)

  phase = 'BUDGET'
  proof.counts = { events: policy.counts.events, events_total: policy.counts.events_total, trial_api: policy.counts.trial_api, auth_password_grants: policy.counts.auth_password_grants, blocked: policy.counts.blocked }
  const exact = budgetsExact(policy.counts, policy.budget)
  proof.budgets = exact
  step('BUDGETS_EXACT', exact.events_exact && exact.trial_api_exact && exact.auth_exact)
  pins()
  proof.status = 'BROWSER_FLOW_PASS_AWAIT_DB_VERIFY'
} catch (e) {
  proof.status = 'STOPPED_EVIDENCE_REQUIRED_NO_RETRY'
  proof.stop = { phase, code: code(e) }
  process.exitCode = 1
} finally {
  // R3: owned browser/context cleanup → finished_at → sanitized counters + NOT_RUN stages, on every executed path (no rearm, no retry)
  await finalizeTerminal(proof, { cleanup: async () => { if (browser) await browser.close() }, counts: () => policyRef?.counts ?? null })
  save()
  console.log(JSON.stringify({ request_id: proof.request_id, status: proof.status, stop: proof.stop }))
}
