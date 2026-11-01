// output/claude-team/dashboard-auth-capture-r3/run.r3.mjs
// R3 candidate, copied from R2 runtime/execution-coordinator/dashboard-auth-readonly-prep/run.mjs (sha 0835b478…; R2 folder untouched).
// PREPARED ONLY. Requires a NEW exact-script approval for R3; never reuses the R2 grant/marker or any browser/session.
// R3 changes: capture via collector.r3.mjs (settled reads, close-safe); attest only after the dashboard recent section is
// auth-ready AND the actual dashboard client module sources were captured; stop diagnostics are closed phase/code only.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'

import { attestSources, createScriptCollector, sha } from './collector.r3.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = 'D:/workspace/Vocaflow-main-serving'
const CONTROL = 'D:/workspace/Vocaflow-AI-Control'
const req = createRequire(`${ROOT}/apps/web/package.json`)
const { parse } = req('dotenv')
const { chromium } = req('@playwright/test')
const arg = (name) => process.argv[process.argv.indexOf(name) + 1]
const scope = JSON.parse(fs.readFileSync(path.join(HERE, 'scope.r3.json'), 'utf8'))
const pins = () => {
  for (const [rel, hash] of Object.entries(scope.source_sha256)) assert.equal(sha(fs.readFileSync(`${ROOT}/${rel}`)), hash, 'SOURCE_CHANGED_REQUIRES_REVIEW')
  assert.equal(sha(fs.readFileSync(path.join(HERE, 'collector.r3.mjs'))), scope.collector_sha256, 'COLLECTOR_CHANGED_REQUIRES_REVIEW')
}
pins()
assert.equal(execFileSync('git', ['branch', '--show-current'], { cwd: ROOT, encoding: 'utf8' }).trim(), 'main', 'MAIN_BRANCH_REQUIRED')
const config = parse(fs.readFileSync(`${ROOT}/apps/web/.env.local`))
const accounts = parse(fs.readFileSync(`${CONTROL}/.env.lcp-story-dev-e2e.local`))
const backend = new URL(config.NEXT_PUBLIC_SUPABASE_URL)
assert.equal(backend.hostname, 'jajenrevcbmrpaliomxv.supabase.co', 'WRONG_DEV_PROJECT')
for (const actor of ['A', 'B']) for (const suffix of ['EMAIL', 'PASSWORD', 'USER_ID']) assert.ok(accounts[`VFC_STORY_DEV_LEARNER_${actor}_${suffix}`], 'MISSING_PRIVATE_QA_CONFIGURATION')
assert.notEqual(accounts.VFC_STORY_DEV_LEARNER_A_USER_ID, accounts.VFC_STORY_DEV_LEARNER_B_USER_ID, 'ACTORS_NOT_DISTINCT')
if (!process.argv.includes('--execute')) {
  console.log(JSON.stringify({ request_id: scope.request_id, status: 'PREPARED_NOT_EXECUTED', credentials_present: true, source_pins_match: true, collector_pin_match: true, required_new_auth_logins: { A: 1, B: 1 }, learner_writes_allowed: 0 }))
  process.exit(0)
}
assert.ok(process.argv.includes('--approval'), 'NEW_EXACT_APPROVAL_REQUIRED')
const approval = JSON.parse(fs.readFileSync(arg('--approval'), 'utf8'))
assert.equal(approval.approved, true, 'NOT_APPROVED')
assert.equal(approval.scope, scope.request_id, 'WRONG_APPROVAL_SCOPE')
assert.equal(approval.script_sha256, sha(fs.readFileSync(fileURLToPath(import.meta.url))), 'APPROVAL_SCRIPT_SHA_MISMATCH')
assert.equal(approval.scope_sha256, sha(fs.readFileSync(path.join(HERE, 'scope.r3.json'))), 'APPROVAL_SCOPE_SHA_MISMATCH')
assert.equal(approval.collector_sha256, scope.collector_sha256, 'APPROVAL_COLLECTOR_SHA_MISMATCH')
assert.deepEqual(approval.auth_logins_max, { A: 1, B: 1 }, 'WRONG_AUTH_BUDGET')
assert.equal(approval.learner_writes_max, 0, 'APPLICATION_WRITES_FORBIDDEN')
assert.equal(approval.readonly_database_metadata_confirmed, true, 'CURRENT_RPC_METADATA_MUST_BE_REVIEWED')
assert.ok(Date.parse(approval.expires_at) > Date.now(), 'APPROVAL_EXPIRED')
assert.equal(execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim(), approval.source_head, 'MAIN_HEAD_CHANGED')
const origin = new URL(approval.local_origin)
assert.equal(origin.hostname, '127.0.0.1', 'LOCAL_SERVER_ONLY')
assert.equal(origin.protocol, 'http:', 'LOCAL_HTTP_ONLY')
const used = path.join(HERE, 'execution-used.r3.json')
fs.writeFileSync(used, JSON.stringify({ request_id: scope.request_id, started_at: new Date().toISOString(), script_sha256: approval.script_sha256, status: 'STARTED_NO_RETRY' }), { flag: 'wx' })
const out = path.join(HERE, 'result.r3.json')
const proof = { request_id: scope.request_id, source_head: approval.source_head, status: 'IN_PROGRESS', auth_logins: { A: 0, B: 0 }, application_writes_executed: 0, blocked: {}, checks: [], not_run: ['practice navigation or submission', 'learning/SRS/profile/content writes', 'real assistive technology', 'people/usability/learning effects'] }
const save = () => fs.writeFileSync(out, JSON.stringify(proof, null, 2))
const check = (name, pass) => { proof.checks.push({ name, pass }); save(); assert.ok(pass, name) }
const block = (kind) => { proof.blocked[kind] = (proof.blocked[kind] || 0) + 1 }
let nextLogin = null
let browser
let phase = 'SETUP'
const collectors = []
// Closed codes only — never raw error text, URLs, responses or credentials.
const STOP_CODES = new Set(['SOURCE_CHANGED_REQUIRES_REVIEW', 'COLLECTOR_CHANGED_REQUIRES_REVIEW', 'MAIN_BRANCH_CHANGED', 'NORMAL_LOGIN_FAILED_NO_RETRY', 'WRONG_QA_IDENTITY', 'WRONG_QA_COHORT', 'NOT_SYNTHETIC_QA', 'NORMAL_GET_USER_FAILED', 'GET_USER_IDENTITY_MISMATCH', 'RECENT_QUERY_FAILED', 'DASHBOARD_CLIENT_MODULE_MISSING', 'SERVED_SOURCE_STALE', 'SERVER_SOURCE_MISSING', 'AUTHENTICATED_READ_FAILED'])
const stopCode = (e) => (e && STOP_CODES.has(e.message) ? e.message : 'UNCLASSIFIED')
process.on('unhandledRejection', () => {
  proof.status = 'STOPPED_EVIDENCE_REQUIRED_NO_RETRY'
  proof.stop = { phase, code: 'UNHANDLED_REJECTION' }
  process.exitCode = 1
  save()
})
const auth = new Map() // Private in-memory credentials/tokens only. Never serialized.
const userId = (actor) => accounts[`VFC_STORY_DEV_LEARNER_${actor}_USER_ID`]
const ATTEST_TARGETS = [
  ['server', 'apps/web/src/lib/learner/recent-activity-query.ts'],
  ['server', 'apps/web/src/lib/learner/article-practice-activity.ts'],
  ['client', 'apps/web/src/components/dashboard/RecentActivity.tsx'],
  ['client', 'apps/web/src/components/library/story/use-story-auth-guard.ts'],
]
const CLIENT_TARGETS = ATTEST_TARGETS.filter(([side]) => side === 'client').map(([, rel]) => rel)
function attestServedSources(clientScripts) {
  pins()
  assert.equal(execFileSync('git', ['branch', '--show-current'], { cwd: ROOT, encoding: 'utf8' }).trim(), 'main', 'MAIN_BRANCH_CHANGED')
  const server = fs.readFileSync(`${ROOT}/apps/web/.next-dev/server/app/(main)/dashboard/page.js`, 'utf8')
  const { checks, pass } = attestSources({ serverText: server, clientScripts, targets: ATTEST_TARGETS, expectedText: (rel) => fs.readFileSync(`${ROOT}/${rel}`, 'utf8') })
  proof.served_source_attestation = { observed_at: new Date().toISOString(), after: 'fresh A normal login, recent section auth-ready, actual dashboard client module captured; before any B login', server_artifact: 'apps/web/.next-dev/server/app/(main)/dashboard/page.js', server_artifact_sha256: sha(server), client_http_scripts: clientScripts.map((s) => ({ pathname: s.pathname, sha256: sha(s.body) })), checks: checks.map((c) => ({ ...c, source_bytes_sha256: scope.source_sha256[c.source_path] })) }
  save()
  if (!pass) assert.fail(checks.find((c) => !c.pass).code)
}
async function read(actor, endpoint, query) {
  const url = new URL(`/rest/v1/${endpoint}`, backend)
  for (const [key, value] of Object.entries(query)) url.searchParams.set(key, String(value))
  const r = await fetch(url, { headers: { apikey: config.NEXT_PUBLIC_SUPABASE_ANON_KEY, authorization: `Bearer ${auth.get(actor)}` }, signal: AbortSignal.timeout(20000), redirect: 'error' })
  assert.equal(r.status, 200, 'AUTHENTICATED_READ_FAILED')
  return r.json()
}
async function expected(actor) {
  const own = userId(actor)
  const records = await read(actor, 'learning_records', { select: 'id,attempted_at', user_id: `eq.${own}`, order: 'attempted_at.desc', limit: 5 })
  const scores = await read(actor, 'scores', { select: 'id,created_at', user_id: `eq.${own}`, order: 'created_at.desc', limit: 5 })
  const attempts = await read(actor, 'csat_item_attempts', { select: 'id,text_id,dcp_item_id,responded_at', user_id: `eq.${own}`, order: 'responded_at.desc', limit: 5 })
  const top = [...records.filter((r) => r.attempted_at).map((r) => ({ at: r.attempted_at })), ...scores.filter((r) => r.created_at).map((r) => ({ at: r.created_at })), ...attempts.filter((r) => r.responded_at).map((r) => ({ ...r, at: r.responded_at }))].sort((a, b) => a.at > b.at ? -1 : a.at < b.at ? 1 : 0).slice(0, 5)
  // These are only candidate refs; eligibility is established by the real server's existing RPC, not invented by this script.
  return { ownAttemptCount: attempts.length, topCandidateIds: top.filter((r) => r.dcp_item_id && r.text_id).map((r) => r.text_id) }
}
try {
  browser = await chromium.launch({ headless: true })
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' })
  await context.addInitScript(() => { navigator.sendBeacon = () => false })
  // Installed before the first navigation. No HAR, trace, storageState, cookies or auth responses are saved.
  await context.route('**/*', async (route) => {
    const r = route.request(), u = new URL(r.url()), method = r.method(), headers = r.headers()
    if (u.origin === backend.origin && u.pathname === '/auth/v1/token' && method === 'POST') {
      let body; try { body = r.postDataJSON() } catch { block('AUTH_BAD_BODY'); return route.abort() }
      const actor = nextLogin
      if (u.searchParams.get('grant_type') !== 'password' || !actor || proof.auth_logins[actor] !== 0 || body.email !== accounts[`VFC_STORY_DEV_LEARNER_${actor}_EMAIL`] || body.password !== accounts[`VFC_STORY_DEV_LEARNER_${actor}_PASSWORD`]) { block('AUTH_OUTSIDE_EXACT_BUDGET'); return route.abort() }
      proof.auth_logins[actor] = 1; nextLogin = null; save()
      return route.continue()
    }
    if (u.origin === backend.origin && method === 'GET' && (u.pathname === '/auth/v1/user' || /^\/rest\/v1\/(user_profiles|user_stats|daily_activity|vocabularies)(?:\?|$)/.test(u.pathname))) return route.continue()
    if (u.origin === origin.origin && ['GET', 'HEAD'].includes(method) && !headers['next-action']) {
      if (['/dashboard', '/login'].includes(u.pathname) || u.pathname.startsWith('/_next/') || /\.(?:css|woff2?|png|jpg|webp|svg|ico)$/.test(u.pathname)) return route.continue()
    }
    block(u.pathname.startsWith('/auth/') ? 'OTHER_AUTH_BLOCKED' : u.pathname.includes('analytics') || u.pathname.includes('funnel') ? 'ANALYTICS_BLOCKED' : 'OUT_OF_SCOPE_NETWORK_BLOCKED')
    return route.abort('blockedbyclient')
  })
  async function login(actor) {
    phase = `LOGIN_${actor}`
    const page = await context.newPage()
    const collector = createScriptCollector({ origin: origin.origin })
    collectors.push(collector)
    page.on('response', (response) => collector.onResponse(response))
    page.on('close', () => collector.close())
    await page.goto(`${origin.origin}/login?next=%2Fdashboard`, { waitUntil: 'domcontentloaded' })
    await page.locator('input[type=email]').fill(accounts[`VFC_STORY_DEV_LEARNER_${actor}_EMAIL`])
    await page.locator('input[type=password]').fill(accounts[`VFC_STORY_DEV_LEARNER_${actor}_PASSWORD`])
    nextLogin = actor
    const response = page.waitForResponse((r) => new URL(r.url()).origin === backend.origin && new URL(r.url()).pathname === '/auth/v1/token' && r.request().method() === 'POST', { timeout: 30000 })
    await page.locator('form button[type=submit]').click()
    const r = await response
    assert.equal(r.status(), 200, 'NORMAL_LOGIN_FAILED_NO_RETRY')
    const body = await r.json()
    assert.equal(body.user?.id, userId(actor), 'WRONG_QA_IDENTITY')
    assert.equal(body.user?.app_metadata?.vfc_dev_run, accounts.VFC_STORY_DEV_COHORT, 'WRONG_QA_COHORT')
    assert.equal(body.user?.app_metadata?.vfc_actor, 'ai_development', 'NOT_SYNTHETIC_QA')
    auth.set(actor, body.access_token)
    const identity = await fetch(new URL('/auth/v1/user', backend), { headers: { apikey: config.NEXT_PUBLIC_SUPABASE_ANON_KEY, authorization: `Bearer ${body.access_token}` }, signal: AbortSignal.timeout(20000), redirect: 'error' })
    assert.equal(identity.status, 200, 'NORMAL_GET_USER_FAILED')
    assert.equal((await identity.json()).id, userId(actor), 'GET_USER_IDENTITY_MISMATCH')
    await page.waitForURL(`${origin.origin}/dashboard`, { timeout: 60000 })
    await page.waitForLoadState('load', { timeout: 60000 })
    phase = `AUTH_READY_${actor}`
    const section = page.locator('section[aria-label^="최근 학습 활동"]')
    await section.locator('[data-auth]').waitFor({ state: 'hidden', timeout: 20000 })
    assert.equal(await section.getAttribute('role'), null, 'RECENT_QUERY_FAILED')
    if (actor === 'A') {
      // No caller-supplied boolean. Wait for the ACTUAL dashboard client module sources, then attest before any B login.
      phase = 'CAPTURE_A'
      if (!(await collector.waitForSources(CLIENT_TARGETS, 30000))) assert.fail('DASHBOARD_CLIENT_MODULE_MISSING')
      phase = 'ATTEST_A'
      attestServedSources(collector.scripts)
    }
    return { page, section }
  }
  const a = await login('A')
  phase = 'VERIFY_A'
  const ae = await expected('A')
  check('A has retained own attempts available for read-only verification', ae.ownAttemptCount > 0)
  const aHrefs = await a.section.locator('li[data-source="reading_practice"] a').evaluateAll((els) => els.map((e) => e.getAttribute('href')))
  check('A displayed practice links correspond to its own top recent attempt refs', aHrefs.length > 0 && aHrefs.every((h) => ae.topCandidateIds.includes(h.split('/').pop())))
  check('A authenticated RLS cannot select B attempts', (await read('A', 'csat_item_attempts', { select: 'id', user_id: `eq.${userId('B')}`, limit: 1 })).length === 0)
  await a.section.screenshot({ path: path.join(HERE, 'a-recent-1280.r3.png') })
  const b = await login('B')
  phase = 'VERIFY_B'
  const be = await expected('B')
  const bHrefs = await b.section.locator('li[data-source="reading_practice"] a').evaluateAll((els) => els.map((e) => e.getAttribute('href')))
  check('B displayed practice links only correspond to B top recent attempt refs', bHrefs.every((h) => be.topCandidateIds.includes(h.split('/').pop())))
  check('B authenticated RLS cannot select A attempts', (await read('B', 'csat_item_attempts', { select: 'id', user_id: `eq.${userId('A')}`, limit: 1 })).length === 0)
  await a.section.locator('[data-auth="changed"]').waitFor({ state: 'visible', timeout: 15000 })
  check('A old mounted recent section hides all personal chips/links after real B sign-in', await a.section.locator('li[data-source],li a').count() === 0)
  await a.section.screenshot({ path: path.join(HERE, 'a-after-b-1280.r3.png') })
  await b.section.screenshot({ path: path.join(HERE, 'b-recent-1280.r3.png') })
  pins()
  check('exact fresh normal sign-in budget used', proof.auth_logins.A === 1 && proof.auth_logins.B === 1)
  proof.status = 'PASS_BOUNDED_REAL_AUTH_READONLY'
} catch (e) {
  // Preserve one-shot consumption, never retry ambiguous login or save raw errors/URLs/credentials.
  proof.status = 'STOPPED_EVIDENCE_REQUIRED_NO_RETRY'
  proof.stop = { phase, code: stopCode(e) }
  process.exitCode = 1
} finally {
  phase = 'CLOSE'
  for (const c of collectors) c.close()
  if (browser) await browser.close().catch(() => {})
  // Every capture read settles (never rejects); late bodies after close are ignored by code, not by an unhandled rejection.
  let settled = true
  for (const c of collectors) if (!(await c.settleAll(5000))) settled = false
  // 끝나지 않은 캡처 읽기가 남았으면 PASS 로 두지 않는다 — 기한이 있는 안전한 중단 코드로 끝낸다
  if (!settled) {
    if (proof.status !== 'STOPPED_EVIDENCE_REQUIRED_NO_RETRY') proof.stop = { phase: 'CLOSE', code: 'CAPTURE_SETTLE_TIMEOUT' }
    proof.status = 'STOPPED_EVIDENCE_REQUIRED_NO_RETRY'
    process.exitCode = 1
  }
  proof.capture_codes = [...new Set(collectors.flatMap((c) => c.codes))]
  save()
  auth.clear()
  console.log(JSON.stringify({ request_id: proof.request_id, status: proof.status, stop: proof.stop ?? null, auth_logins: proof.auth_logins, application_writes_executed: 0 }))
}
