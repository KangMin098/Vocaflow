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
const CAND_WT = 'D:/workspace/vocaflow-login-status-read'
// released copy of the pins for tests that exercise checks AFTER the final source block
const pinsReady = pins // baseline main pins are the execution pins (T-0517 Root clarification)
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
  assert.match(out, /STOP_SOURCE_MISMATCH|EXTERNAL_DECISION|STOP_DEPENDENCY_MISSING/) // dependency preflight may stop first (no node_modules here)
})
test('real source pins match the pinned commit bytes; any change stops', () => {
  assert.equal(R.gate({ execute: true, scopeBytes, approvedSha: R.sha256(scopeBytes), pins: pinsReady, actualPins: actual() }).stop, 'EXTERNAL_DECISION')
  const a = actual(); a.app[Object.keys(a.app)[0]] = '0'.repeat(64)
  assert.equal(R.gate({ execute: true, scopeBytes, approvedSha: R.sha256(scopeBytes), pins, actualPins: a }).stop, 'STOP_SOURCE_MISMATCH')
})
test('scope binding hashes raw file bytes: re-serialized or wrong sha stops', () => {
  const reser = Buffer.from(JSON.stringify(scope))
  assert.equal(R.gate({ execute: true, scopeBytes: reser, approvedSha: R.sha256(scopeBytes), pins: pinsReady, actualPins: actual() }).stop, 'STOP_SCOPE_MISMATCH')
  assert.equal(R.gate({ execute: true, scopeBytes, approvedSha: null, pins: pinsReady, actualPins: actual() }).stop, 'STOP_SCOPE_MISMATCH')
})
test('an APPROVED scope must still bind the exact T-0509 scope sha', () => {
  const ok = Buffer.from(scopeBytes.toString('utf8').replace('"EXTERNAL_DECISION"', '"APPROVED"'))
  assert.equal(R.gate({ execute: true, scopeBytes: ok, approvedSha: R.sha256(ok), pins: pinsReady, actualPins: actual() }), null)
  const bad = Buffer.from(ok.toString('utf8').replace(R.T0509.scopeSha256, 'f'.repeat(64)))
  assert.equal(R.gate({ execute: true, scopeBytes: bad, approvedSha: R.sha256(bad), pins: pinsReady, actualPins: actual() }).stop, 'STOP_SCOPE_MISMATCH')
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

// ── T-0514 R2: F01 origin · F02 preflight/one-use · F03 bounded wait ──
const approved = Buffer.from(scopeBytes.toString('utf8').replace('"EXTERNAL_DECISION"', '"APPROVED"'))
const aScope = JSON.parse(approved.toString('utf8'))
const NOW = Date.parse('2026-11-02T12:00:00Z')
const ART = R.ELIGIBLE_ARTICLES[0]
const snap = (over = {}) => ({
  scope_sha256: R.sha256(approved), source_commit: pins.commit, taken_at: '2026-11-02T11:50:00Z',
  accounts: { A: { user_id: aScope.expected_identity.A_user_id, profile_status: 'active', goal_rows: 0 }, B: { user_id: aScope.expected_identity.B_user_id, profile_status: 'active', goal_rows: 0 } },
  material: { article_id: ART, published: true, copyright_safe_in_kr: true, body_hash_ok: true, payload_hash_ok: true, key_hash_ok: true, gradeable: true, A_own_copies: 1, A_copy_body_matches: true },
  before: counts({}), ...over,
})
const memFs = () => { const files = new Map(); return { files, writeFileSync: (p, b, o) => { if (o?.flag === 'wx' && files.has(p)) { const e = new Error('exists'); e.code = 'EEXIST'; throw e } files.set(p, b) } } }
const pre = (o = {}) => R.preExecute({ scopeBytes: approved, approvedSha: R.sha256(approved), pins: pinsReady, actualPins: actual(), baseURL: 'http://localhost:3000', preflight: snap(), articleId: ART, now: NOW, fs: memFs(), markerPath: 'm', ...o })

test('F01: missing / wrong / look-alike origin stops before credentials or marker', () => {
  for (const baseURL of [null, 'http://evil.example', 'http://localhost:3001', 'https://localhost:3000', 'http://localhost:3000.evil.example', 'http://localhost:3000/x']) {
    const fs = memFs()
    assert.equal(pre({ baseURL, fs }).stop, 'STOP_SCOPE_MISMATCH', String(baseURL)); assert.equal(fs.files.size, 0)
  }
  assert.equal(pre().stop, null)
})

// fake browser: records fills and whether credentials were requested
function fakePw({ loginLandsAt = 'http://localhost:3000/login', afterLogin = 'http://localhost:3000/hub', navOff = false, listCounts = [1], uids = null } = {}) {
  const ids = uids ?? [aScope.expected_identity.A_user_id, aScope.expected_identity.B_user_id]
  let logins = 0
  const rec = { fills: 0, creds: 0, clicks: [], listReads: 0 }
  let url = 'about:blank', routeFn = null
  const loc = (name) => ({
    first: () => loc(name), waitFor: async () => {}, getByRole: (r, o) => loc(name + '>' + r + ':' + (o?.name ?? '')), click: async () => { rec.clicks.push(name) },
    count: async () => (name.includes('listitem') ? listCounts[Math.min(rec.listReads++, listCounts.length - 1)] : 0),
    evaluateAll: async () => [], allInnerTexts: async () => [],
  })
  const page = {
    goto: async (p) => {
      const target = new URL(p, 'http://localhost:3000').href
      if (navOff && routeFn) await routeFn({ request: () => ({ url: () => 'http://evil.example/', method: () => 'GET', isNavigationRequest: () => true }), abort: () => {}, continue: () => {} })
      url = p === '/login' ? loginLandsAt : target
    },
    waitForResponse: async () => { const id = ids[logins++]; return id === undefined ? null : { ok: () => true, json: async () => ({ access_token: 'secret', user: id ? { id } : {} }) } },
    url: () => url, fill: async () => { rec.fills++ }, click: async () => {}, waitForURL: async () => { url = afterLogin },
    locator: loc, getByRole: (r, o) => loc(r + ':' + (o?.name ?? '')), reload: async () => {},
  }
  const pw = { chromium: { launch: async () => ({ newContext: async () => ({ route: async (_p, fn) => { routeFn = fn }, newPage: async () => page }), close: async () => {} }) } }
  return { pw, rec, loadCreds: () => { rec.creds++; return { email: 'e', password: 'p' } } }
}
const noWait = (read, ok) => R.waitFor(read, ok, { timeoutMs: 1000, stepMs: 250, sleep: async () => {} })
const run = (f, expectedIdentity = aScope.expected_identity) => R.journey({ pw: f.pw, baseURL: 'http://localhost:3000', loadCreds: f.loadCreds, expectedIdentity, articleId: ART, log: () => {}, wait: noWait })
const confirms = (f) => f.rec.clicks.filter((c) => c.endsWith('button:저장')).length

test('F01: login page redirected off-origin or off-path stops before credential read/fill', async () => {
  for (const loginLandsAt of ['http://evil.example/login', 'http://localhost:3000/elsewhere']) {
    const f = fakePw({ loginLandsAt })
    const r = await run(f)
    assert.equal(r.stop, 'STOP_SCOPE_MISMATCH'); assert.deepEqual(r.problems, ['login_redirected_before_fill']); assert.equal(f.rec.creds, 0); assert.equal(f.rec.fills, 0)
  }
  const f = fakePw({ navOff: true })
  assert.equal((await run(f)).stop, 'STOP_SCOPE_MISMATCH'); assert.equal(f.rec.creds, 0)
})
test('F01: post-login landing off-origin stops before any goal click', async () => {
  const f = fakePw({ afterLogin: 'http://evil.example/hub' })
  const r = await run(f)
  assert.deepEqual(r.problems, ['post_login_off_origin']); assert.equal(f.rec.clicks.length, 0)
})

test('F02: preflight missing/stale/foreign/mismatched stops before credentials and one-use claim', () => {
  const s0 = snap()
  const cases = [
    [null, 'BLOCKED_MISSING_FIXTURE'],
    [snap({ scope_sha256: 'x' }), 'STOP_SCOPE_MISMATCH'],
    [snap({ source_commit: 'x' }), 'STOP_SCOPE_MISMATCH'],
    [snap({ taken_at: '2026-11-02T10:00:00Z' }), 'STOP_SCOPE_MISMATCH'],
    [snap({ taken_at: '2026-11-02T13:00:00Z' }), 'STOP_SCOPE_MISMATCH'],
    [snap({ taken_at: 'garbage' }), 'STOP_SCOPE_MISMATCH'],
    [{ ...s0, accounts: { ...s0.accounts, A: { ...s0.accounts.A, user_id: aScope.expected_identity.B_user_id } } }, 'STOP_IDENTITY_MISMATCH'],
    [{ ...s0, accounts: { ...s0.accounts, B: { ...s0.accounts.B, profile_status: 'deleted' } } }, 'BLOCKED_MISSING_FIXTURE'],
    [{ ...s0, accounts: { ...s0.accounts, A: { ...s0.accounts.A, goal_rows: 1 } } }, 'STOP_GOAL_MISMATCH'],
    [snap({ material: { ...s0.material, article_id: R.ELIGIBLE_ARTICLES[1] } }), 'STOP_MATERIAL_MISMATCH'],
    [snap({ material: { ...s0.material, A_own_copies: 2 } }), 'STOP_MATERIAL_MISMATCH'],
    [snap({ before: { A: { attempts: 0 }, B: counts({}).B } }), 'STOP_BUDGET_UNKNOWN'],
    [snap({ before: counts({ goal_rows: 1 }) }), 'STOP_GOAL_MISMATCH'],
  ]
  for (const [preflight, stop] of cases) { const fs = memFs(); assert.equal(pre({ preflight, fs }).stop, stop); assert.equal(fs.files.size, 0) }
  assert.equal(pre({ articleId: 'x' }).stop, 'STOP_MATERIAL_MISMATCH')
})
test('F02: one-use — second execute with the same approval stops', () => {
  const fs = memFs()
  assert.equal(pre({ fs }).stop, null); assert.equal(fs.files.size, 1)
  assert.deepEqual(pre({ fs }).problems, ['approval_already_used'])
})
test('F02: a run result is never a full PASS; missing after rows are reported unverified', () => {
  const ok = { stop: null, problems: [] }
  const r0 = R.finalize(ok, null)
  assert.equal(r0.pass, false); assert.ok(r0.unverified.includes('after_row_counts')); assert.equal(r0.level, 'UI_OBSERVED_AFTER_COUNTS_MISSING')
  const r1 = R.finalize(ok, { stop: null, problems: [] })
  assert.equal(r1.pass, false); assert.ok(r1.unverified.includes('server_goal_echo_same_attempt_row'))
  assert.equal(R.finalize(ok, { stop: 'STOP_BUDGET_EXCEEDED', problems: ['x'] }).stop, 'STOP_BUDGET_EXCEEDED')
})

test('F03: list empty right after Confirm then 1 → proceeds; exactly one Confirm click', async () => {
  const f = fakePw({ listCounts: [0, 0, 1] })
  const r = await run(f)
  assert.equal(confirms(f), 1)
  assert.deepEqual(r.problems, ['goal_options:0']) // passed the list wait; the fake picker is empty
})
test('F03: never confirmed within the bound → STOP_AMBIGUOUS_SUBMIT, no resend; two goals → goal mismatch', async () => {
  const f = fakePw({ listCounts: [0] })
  const r = await run(f)
  assert.equal(r.stop, 'STOP_AMBIGUOUS_SUBMIT'); assert.equal(confirms(f), 1)
  assert.equal((await run(fakePw({ listCounts: [2] }))).stop, 'STOP_GOAL_MISMATCH')
})

// ── T-0514 R3: F02 signed-in identity from the normal login response, checked before the first mutation ──
const C_UID = '99999999-8888-7777-6666-555555555555'
const mutations = (f) => f.rec.clicks.filter((c) => c.endsWith('button:저장') || c.endsWith('button:이 목표 저장하기') || c.endsWith('button:제출')).length
const idCase = async (uids, problem) => {
  const f = fakePw({ uids })
  const r = await run(f)
  assert.equal(r.stop, 'STOP_IDENTITY_MISMATCH'); assert.deepEqual(r.problems, [problem]); assert.equal(mutations(f), 0)
  assert.ok(!JSON.stringify(r).includes('secret'))
}
test('R3: swapped A/B credentials stop before any goal Confirm or submit', async () => {
  await idCase([aScope.expected_identity.B_user_id, aScope.expected_identity.A_user_id], 'A_login_user_swapped')
  await idCase([aScope.expected_identity.A_user_id, aScope.expected_identity.A_user_id], 'B_login_user_swapped')
})
test('R3: unknown third user C stops before any mutation (A slot and B slot)', async () => {
  await idCase([C_UID, aScope.expected_identity.B_user_id], 'A_login_user_unexpected')
  await idCase([aScope.expected_identity.A_user_id, C_UID], 'B_login_user_unexpected')
})
test('R3: missing response / missing user id / missing expected identity stop before any mutation', async () => {
  await idCase([], 'A_login_user_unknown')
  await idCase([''], 'A_login_user_unknown')
  const f = fakePw()
  const r = await run(f, null)
  assert.equal(r.stop, 'STOP_IDENTITY_MISMATCH'); assert.equal(f.rec.creds, 0); assert.equal(mutations(f), 0)
})
test('R3: correct A then B identity proceeds to the goal step', async () => {
  const f = fakePw()
  const r = await run(f)
  assert.notEqual(r.stop, 'STOP_IDENTITY_MISMATCH'); assert.equal(f.rec.clicks.filter((c) => c.endsWith('button:저장')).length, 1)
})

// ── T-0517: baseline main c6f080d4 (T-0513 merged); accepted Auth budget; one material, separate proofs ──
const LOGIN = 'apps/web/src/app/(auth)/login/page.tsx'
test('T-0517: all pins are main 6d95d7dfe bytes; login page is the merged T-0513 version', () => {
  assert.equal(pins.commit, '6d95d7dfe0ba9378a251fbcb1ee0ff81d01fdad1')
  assert.deepEqual(pins.final_execution_pin, { status: 'PINNED_MAIN', commit: pins.commit })
  assert.equal(pins.app[LOGIN], show(LOGIN)); assert.equal(pins.app[LOGIN], '87b4f722d0842f37cd6cb1a0737d9c1291a61b57c3a82d16300d7ce3dae0abe1')
  assert.equal(pins.candidate, undefined); assert.equal(pins.pending_source_changes, undefined); assert.equal(scope.pending_source_changes, undefined)
  assert.equal(scope.source_baseline.commit, pins.commit); assert.equal(scope.binds.app_source_commit, pins.commit)
  assert.ok(scope.binds.superseded_scopes_not_reusable.join(' ').includes('644a6dea')); assert.ok(scope.binds.superseded_scopes_not_reusable.join(' ').includes('d8102a33'))
})
test('T-0517: a later source change breaks pins → STOP_SOURCE_MISMATCH; unbound final pin → BLOCKED_SOURCE', () => {
  const a = actual(); a.app[LOGIN] = '7e678416af16c3ab4e932b3d457df12c70f9aec674dbe66f2ac55a471afbfdca' // e.g. the pre-T-0513 page
  assert.equal(R.gate({ execute: true, scopeBytes: approved, approvedSha: R.sha256(approved), pins, actualPins: a }).stop, 'STOP_SOURCE_MISMATCH')
  assert.equal(R.gate({ execute: true, scopeBytes: approved, approvedSha: R.sha256(approved), pins: { ...pins, final_execution_pin: { status: 'PINNED_MAIN', commit: 'x' } }, actualPins: actual() }).stop, 'BLOCKED_SOURCE')
  assert.equal(R.gate({ execute: true, scopeBytes: approved, approvedSha: R.sha256(approved), pins: { ...pins, final_execution_pin: undefined }, actualPins: actual() }).stop, 'BLOCKED_SOURCE')
})
test('T-0517: pinned login source has the paths the budget assumes (setSession success, scope:local attempt cleanup)', () => {
  const src = execFileSync('git', ['show', pins.commit + ':' + LOGIN], { cwd: ROOT }).toString()
  assert.ok(src.includes('.auth.setSession(')); assert.ok(src.includes("signOut({ scope: 'local' })")); assert.ok(src.includes('signInWithPassword('))
  assert.ok(src.includes('persistSession: false'))
})
test('T-0517: authCallKey classifies by method + path/grant only', () => {
  assert.equal(R.authCallKey('POST', 'https://x.supabase.co/auth/v1/token?grant_type=password'), 'POST token?grant_type=password')
  assert.equal(R.authCallKey('GET', 'https://x.supabase.co/auth/v1/user'), 'GET user')
  assert.equal(R.authCallKey('POST', 'https://x.supabase.co/auth/v1/logout?scope=local'), 'POST logout?scope=local')
  assert.equal(R.authCallKey('GET', 'https://x.supabase.co/rest/v1/user_profiles'), null)
})
test('T-0517 R5: mutating Auth exact (one password login, logout only on failure, no refresh grant); GET user observed', () => {
  const B = scope.auth_http_budget
  assert.equal(B.success['POST token?grant_type=password'], 1); assert.equal(B.success['POST token?grant_type=refresh_token'], 0)
  assert.equal(B.failure['POST logout?scope=local'], 1); assert.ok(!('GET user' in B.success) && !('GET user' in B.failure))
  const ok = { 'POST token?grant_type=password': 1, 'GET user': 1 }
  assert.equal(R.checkAuthHttp(B, B.expected_outcome, { A: ok, B: ok }).stop, null)
  assert.equal(R.checkAuthHttp(B, B.expected_outcome, { A: { 'POST token?grant_type=password': 2 }, B: ok }).stop, 'STOP_BUDGET_EXCEEDED') // second login
  assert.equal(R.checkAuthHttp(B, B.expected_outcome, { A: { ...ok, 'POST token?grant_type=refresh_token': 1 }, B: ok }).stop, 'STOP_BUDGET_EXCEEDED') // refresh not granted
  assert.equal(R.checkAuthHttp(B, B.expected_outcome, { A: { ...ok, 'POST logout?scope=local': 1 }, B: ok }).stop, 'STOP_BUDGET_EXCEEDED') // logout on success
  assert.equal(R.checkAuthHttp(B, { A: 'failure', B: 'success' }, { A: { 'POST token?grant_type=password': 1, 'POST logout?scope=local': 1 }, B: ok }).stop, null)
  assert.equal(R.checkAuthHttp(B, { A: 'failure', B: 'success' }, { A: { 'POST token?grant_type=password': 1 }, B: ok }).stop, 'STOP_BUDGET_EXCEEDED') // +0 cleanup
  assert.equal(R.checkAuthHttp(B, { A: 'failure', B: 'success' }, { A: { 'POST token?grant_type=password': 1, 'POST logout?scope=global': 1 }, B: ok }).stop, 'STOP_BUDGET_EXCEEDED') // global
  assert.equal(R.checkAuthHttp(B, { A: 'x' }, {}).stop, 'STOP_BUDGET_UNKNOWN')
})
test('T-0517 R5 counterexample: extra read-only GET user from /library/scripts is reported, not a stop and not capped at 1', () => {
  // source: /library/scripts renders ScriptsBrowser -> useUserVLevelRead -> hooks/useUserVLevel.ts browser auth.getUser()
  const page = execFileSync('git', ['show', pins.commit + ':apps/web/src/app/(main)/library/scripts/page.tsx'], { cwd: ROOT }).toString()
  const browser = execFileSync('git', ['show', pins.commit + ':apps/web/src/components/library/browse/ScriptsBrowser.tsx'], { cwd: ROOT }).toString()
  const hook = execFileSync('git', ['show', pins.commit + ':apps/web/src/hooks/useUserVLevel.ts'], { cwd: ROOT }).toString()
  assert.ok(page.includes('ScriptsBrowser')); assert.ok(browser.includes('useUserVLevelRead')); assert.ok(hook.split('\n')[39].includes('supabase.auth.getUser()'))
  const B = scope.auth_http_budget
  const seen = { 'POST token?grant_type=password': 1, 'GET user': 3 }
  const r = R.checkAuthHttp(B, B.expected_outcome, { A: seen, B: { 'POST token?grant_type=password': 1, 'GET user': 2 } })
  assert.equal(r.stop, null); assert.deepEqual(r.readOnly, { A: { 'GET user': 3 }, B: { 'GET user': 2 } })
  assert.match(B.$comment, /not been measured/); assert.match(scope.limitations.join(' '), /GET \/auth\/v1\/user is unmeasured/)
})
test('T-0517: one material with separate metadata / rights / passage-key sections', () => {
  const m = scope.material
  assert.equal(m.chosen_article, '267ef969-2a3a-4dc9-b6b7-a85246df543f'); assert.deepEqual(Object.keys(m.items), ['title', 'topic'])
  assert.deepEqual(Object.keys(m).filter((k) => /metadata|proof/.test(k)), ['current_metadata', 'rights_proof', 'passage_key_proof'])
  assert.equal(m.current_metadata.status, 'published'); assert.equal(m.current_metadata.copyright_safe_in_kr, true); assert.equal(m.current_metadata.adapted_from_id, null)
  assert.match(m.rights_proof.scope, /TEXT/); assert.match(m.rights_proof.scope, /NOT cleared/)
  assert.match(m.rights_proof.primary_source, /7990415/)
  // body is compared to the raw full-article sha only; the item passage digest is never used as a body digest
  assert.equal(m.current_metadata.raw_full_article_sha256, 'f6fce3159b15c2c0cb8c6795d5e6e51f02240eb3725d14f40601b119c195f1df')
  assert.ok(m.passage_key_proof.body.includes(m.current_metadata.raw_full_article_sha256))
  assert.ok(!m.passage_key_proof.body.includes('780700b2')); assert.ok(!m.current_metadata.raw_full_article_sha256.startsWith('20d24745'))
  const mig = readFileSync(resolve(ROOT, 'supabase/migrations/20261027201035_r0_article_practice_items_lincoln.sql'), 'utf8')
  for (const k of ['title', 'topic']) {
    const it = m.passage_key_proof[k]
    assert.ok(mig.includes("('" + it.item + "'::uuid, '" + k + "', '" + it.payload_sha256 + "', '" + it.answer_key_sha256 + "')"), k)
  }
  assert.ok(mig.includes(m.current_metadata.raw_full_article_sha256)); assert.ok(mig.includes('copyright_safe_in_kr IS TRUE'))
  assert.match(m.passage_key_proof.observation, /NOT a rights approval/)
  assert.ok(m.gaps.length >= 2 && m.gaps.every((g) => g.startsWith('GAP ')))
  const fs = memFs()
  assert.deepEqual(pre({ articleId: m.alternative_not_selected, fs, preflight: snap({ material: { ...snap().material, article_id: m.alternative_not_selected } }) }).problems, ['not_the_one_scoped_material']); assert.equal(fs.files.size, 0)
  assert.equal(R.sha256(readFileSync(resolve(ROOT, 'scripts/qa/r0-goal-receipt-live/fixtures.observed.json'))).slice(0, 8), 'ee442173')
})

// ── T-0517 R4: read-only queries (text only), /practice history re-entry, minimal budget, limitations, meaning evidence ──
test('R4: preflight/after queries are SELECT-only text, sha-bound in scope, and never executed by the packet', () => {
  for (const k of ['preflight', 'after']) {
    const q = scope.queries[k]
    const bytes = readFileSync(resolve(HERE, q.file))
    assert.equal(R.sha256(bytes), q.sha256, k); assert.equal(q.executed, false)
    const sql = bytes.toString('utf8').split('\n').filter((l) => !l.trim().startsWith('--')).join('\n').toLowerCase()
    assert.ok(!/\b(insert|update|delete|truncate|drop|alter|create|grant|revoke|copy|call|do)\b/.test(sql), k + ' has a write keyword')
    assert.ok(!/\b(reading_goal_append|submit_article_practice\w*|grade_dcp_item|article_practice_receipt_capture|get_article_practice_receipt|prescribe_today)\s*\(/.test(sql), k + ' calls a function with side effects')
  }
  const runSrc = readFileSync(resolve(HERE, 'run.mjs'), 'utf8') + readFileSync(resolve(HERE, 'lib/runner.mjs'), 'utf8')
  assert.ok(!runSrc.includes('preflight.sql') && !runSrc.includes('after.sql'), 'runner must not load or run the queries')
})
test('R4: preflight query copies the existing gates (item digests, body sha, rights flag, A copy) and covers every snapshot field', () => {
  const sql = readFileSync(resolve(HERE, 'queries/preflight.sql'), 'utf8')
  const m = scope.material
  for (const k of ['title', 'topic']) { assert.ok(sql.includes(m.passage_key_proof[k].payload_sha256)); assert.ok(sql.includes(m.passage_key_proof[k].answer_key_sha256)); assert.ok(sql.includes(m.items[k])) }
  assert.ok(sql.includes(m.current_metadata.raw_full_article_sha256)); assert.ok(sql.includes('copyright_safe_in_kr is true')); assert.ok(sql.includes('csat_source_is_gradeable'))
  assert.ok(!sql.includes('780700b2'), 'item passage digest must not be used as a body digest')
  for (const f of ['profile_status', 'goal_rows', 'attempts', 'bound_attempts', 'receipts', 'article_texts', 'funnel_events', 'published', 'body_hash_ok', 'payload_hash_ok', 'key_hash_ok', 'gradeable', 'a_own_copies', 'a_copy_body_matches']) assert.ok(sql.includes(f), f)
  const after = readFileSync(resolve(HERE, 'queries/after.sql'), 'utf8')
  assert.ok(after.includes(":'attempt_id'::uuid")); assert.ok(!/order by[^;]*limit 1/i.test(after), 'after must not guess the latest attempt')
})
function historyPage({ state = 'ok', links = 1, landAt = null } = {}) {
  const rec = { goto: [], clicks: 0 }
  let url = 'about:blank'
  const page = {
    goto: async (p) => { rec.goto.push(p); url = new URL(p, 'http://localhost:3000').href },
    url: () => url,
    locator: (sel) => ({
      waitFor: async () => {},
      getAttribute: async (a) => (a === 'data-state' ? state : null),
      count: async () => (sel.startsWith(R.SEL.historyOpen) ? links : 0),
      click: async () => { rec.clicks++; const m = /href="([^"]+)"/.exec(sel); url = landAt ?? new URL(m[1], 'http://localhost:3000').href },
    }),
  }
  return { page, rec }
}
const AID = '11111111-2222-3333-4444-555555555555'
test('R4: /practice -> own history -> same receipt (read-only, one click, exact href)', async () => {
  const h = historyPage()
  assert.deepEqual(await R.reenterFromHistory(h.page, AID, 'http://localhost:3000'), { stop: null, problems: [] })
  assert.deepEqual(h.rec.goto, ['/practice']); assert.equal(h.rec.clicks, 1)
})
test('R4: history not ok / link missing or duplicated / landing elsewhere stops without retry', async () => {
  for (const [o, p] of [[{ state: 'unavailable' }, 'history_state:unavailable'], [{ state: 'signed_out' }, 'history_state:signed_out'], [{ links: 0 }, 'history_link_timeout'], [{ links: 2 }, 'history_links_to_attempt:2'], [{ landAt: 'http://localhost:3000/practice/receipt/99999999-2222-3333-4444-555555555555' }, 'history_reentry_other_receipt'], [{ landAt: 'http://evil.example/practice/receipt/' + AID }, 'history_reentry_other_receipt']]) {
    const h = historyPage(o)
    const r = await R.reenterFromHistory(h.page, AID, 'http://localhost:3000', fastWait)
    assert.equal(r.stop, 'STOP_JOURNEY_FAIL'); assert.deepEqual(r.problems, [p]); assert.ok(h.rec.clicks <= 1); assert.equal(h.rec.goto.length, 1)
  }
})
test('R4: history selectors and states exist verbatim in pinned source; re-entry is in the scoped flow', () => {
  const src = execFileSync('git', ['show', pins.commit + ':apps/web/src/app/(main)/practice/PracticeAttemptHistory.tsx'], { cwd: ROOT }).toString()
  assert.ok(src.includes('data-testid="practice-history"')); assert.ok(src.includes('data-testid="practice-history-open"')); assert.ok(src.includes('href={' + String.fromCharCode(96) + '/practice/receipt/' + String.fromCharCode(36) + '{r.id}' + String.fromCharCode(96) + '}')); assert.ok(src.includes('data-state={history.state}'))
  const srv = execFileSync('git', ['show', pins.commit + ':apps/web/src/lib/learner/practice-attempt-history.server.ts'], { cwd: ROOT }).toString()
  assert.ok(srv.includes("state: 'ok'")); assert.ok(!/\.(insert|upsert|update|delete)\(/.test(srv))
  assert.ok(scope.flow.some((f) => f.includes('/practice -> own history')))
})
test('R4: minimal unused budget is exact and limitations deny a full PASS', () => {
  const b = scope.qa_budget_minimal
  assert.deepEqual(b.db_rows.A, { 'reading_goal_revision INSERT': 1, 'csat_item_attempts INSERT': 1, 'csat_item_attempts UPDATE goal_id/goal_revision (same row)': 1, 'article_practice_receipt INSERT': 1, 'any other app table': 0 })
  assert.deepEqual(b.db_rows.B, { 'any app table': 0 }); assert.equal(b.db_rows.funnel_events, 0); assert.equal(b.db_rows.deletes, 0)
  for (const w of ['A', 'B']) assert.deepEqual(b.auth_mutating_exact_per_account[w], { 'POST token?grant_type=password': 1 })
  assert.equal(b.auth_mutating_exact_per_account.refresh_token, 0); assert.match(b.auth_read_only_observed, /no cap/)
  assert.deepEqual(R.bounds(scope), { A: { attempts: 1, bound_attempts: 1, receipts: 1, goal_rows: 1, article_texts: 0, funnel_events: 0 }, B: { attempts: 0, bound_attempts: 0, receipts: 0, goal_rows: 0, article_texts: 0, funnel_events: 0 } })
  const L = scope.limitations.join(' ')
  assert.match(L, /submitted RPC args/); assert.match(L, /total UPDATE count is NOT observable/); assert.match(L, /never a full QA PASS/)
  assert.equal(R.finalize({ stop: null, problems: [] }, { stop: null, problems: [] }).pass, false)
  assert.equal(scope.status, 'EXTERNAL_DECISION')
})
test('R5: meaning evidence reuses the located Lincoln review (input hashes), records the USGS citation mismatch; text-only rights', () => {
  const e = scope.material.meaning_review_evidence
  assert.match(e.located, /R0-REVIEWED-EVIDENCE-LINCOLN-20261031/)
  assert.deepEqual(Object.values(e.inputs), ['38a0517453e7d1131abdf5359c475357ccbdb8b1efe7bb1ccc5d7a36ec204611', '3cb35d3de6d33959ad939c38cb894a21011c69b23db1e5d33d26381a0c0613d8'])
  assert.match(e.citation_mismatch, /USGS/); assert.match(e.citation_mismatch, /NOT used as Lincoln evidence/)
  assert.match(e.not_claimed, /not legal or semantic proof/)
  assert.match(scope.material.rights_proof.scope, /No new rights, publication or media approval/); assert.match(scope.material.rights_proof.scope, /C06, Drone and media stay on HOLD/)
  assert.ok(!JSON.stringify(scope.material).match(/"(approved|meaning_approved)"\s*:\s*true/))
  const usgs = execFileSync('git', ['show', '07eecb82e:scripts/db/r0-article-practice/apply.proposal.sql'], { cwd: ROOT }).toString()
  assert.ok(usgs.includes('CODEX_REVIEW.md') && usgs.includes('035b1c37') && !usgs.includes('267ef969'))
})

// ── T-0517 R6: mutating Auth enforced before dispatch inside the existing route (fake route) ──
function routeHarness() {
  let fn = null
  const pw = { chromium: { launch: async () => ({ newContext: async () => ({ route: async (_p, f) => { fn = f }, newPage: async () => ({}) }), close: async () => {} }) } }
  const fire = async (method, url, nav = false) => { let out = 'none'; await fn({ request: () => ({ url: () => url, method: () => method, isNavigationRequest: () => nav }), abort: () => { out = 'abort' }, continue: () => { out = 'continue' } }); return out }
  return { pw, fire: (...a) => fire(...a), ready: () => !!fn }
}
const SB = 'https://x.supabase.co/auth/v1/'
test('R6 gate: first login and extra GET user continue; refresh and second password are aborted before dispatch', () => {
  const g = R.createAuthGate()
  assert.equal(g.decide('A', 'POST', 'POST token?grant_type=password'), 'continue')
  assert.equal(g.decide('A', 'GET', 'GET user'), 'continue'); assert.equal(g.decide('A', 'GET', 'GET user'), 'continue')
  assert.equal(g.decide('A', 'POST', 'POST token?grant_type=refresh_token'), 'abort')
  assert.equal(g.state().stopped.stop, 'STOP_BUDGET_EXCEEDED')
  const g2 = R.createAuthGate()
  g2.decide('B', 'POST', 'POST token?grant_type=password')
  assert.equal(g2.decide('B', 'POST', 'POST token?grant_type=password'), 'abort')
  assert.deepEqual(g2.state().stopped.problems, ['auth_blocked_before_dispatch:B:second_password_login'])
})
test('R6 gate: STOP latch blocks every later mutation (even an otherwise allowed first login); reads still continue', () => {
  const g = R.createAuthGate()
  g.decide('A', 'POST', 'POST token?grant_type=password'); g.decide('A', 'POST', 'POST token?grant_type=refresh_token')
  assert.equal(g.decide('B', 'POST', 'POST token?grant_type=password'), 'abort')
  assert.equal(g.decide('A', 'POST', 'POST logout?scope=local'), 'abort')
  assert.equal(g.decide('A', 'GET', 'GET user'), 'continue')
})
test('R6 gate: only attempt-local logout after own login passes; global, pre-login or second logout aborts', () => {
  const g = R.createAuthGate()
  assert.equal(g.decide('A', 'POST', 'POST logout?scope=local'), 'abort') // before A's own login
  const h = R.createAuthGate()
  h.decide('A', 'POST', 'POST token?grant_type=password')
  assert.equal(h.decide('A', 'POST', 'POST logout?scope=local'), 'continue')
  assert.equal(h.decide('A', 'POST', 'POST logout?scope=local'), 'abort')
  const k = R.createAuthGate(); k.decide('A', 'POST', 'POST token?grant_type=password')
  assert.equal(k.decide('A', 'POST', 'POST logout?scope=global'), 'abort')
  const u = R.createAuthGate(); assert.equal(u.decide('A', 'PUT', 'PUT user'), 'abort')
})
test('R6 route: the journey context route aborts refresh / second password before continue; first login + extra GET continue', async () => {
  const h = routeHarness()
  const p = R.journey({ pw: h.pw, baseURL: 'http://localhost:3000', loadCreds: () => ({}), expectedIdentity: aScope.expected_identity, articleId: ART, log: () => {} }).catch(() => null)
  for (let i = 0; i < 50 && !h.ready(); i++) await new Promise((r) => setTimeout(r, 1))
  assert.ok(h.ready())
  assert.equal(await h.fire('POST', SB + 'token?grant_type=password'), 'continue')
  assert.equal(await h.fire('GET', SB + 'user'), 'continue'); assert.equal(await h.fire('GET', SB + 'user'), 'continue')
  assert.equal(await h.fire('POST', SB + 'token?grant_type=refresh_token'), 'abort')
  assert.equal(await h.fire('POST', SB + 'token?grant_type=password'), 'abort') // latched
  assert.equal(await h.fire('GET', SB + 'user'), 'continue')
  await p
})

// ── T-0517 R3 review: STOP latch at route level also blocks later application mutations ──
test('R3-route: refresh denied, then a localhost app POST (goal confirm / submit) is aborted before continue; reads continue', async () => {
  const h = routeHarness()
  const p = R.journey({ pw: h.pw, baseURL: 'http://localhost:3000', loadCreds: () => ({}), expectedIdentity: aScope.expected_identity, articleId: ART, log: () => {} }).catch(() => null)
  for (let i = 0; i < 50 && !h.ready(); i++) await new Promise((r) => setTimeout(r, 1))
  assert.equal(await h.fire('POST', 'http://localhost:3000/library/scripts'), 'continue') // before any stop: app POST allowed
  assert.equal(await h.fire('POST', SB + 'token?grant_type=password'), 'continue')
  assert.equal(await h.fire('POST', SB + 'token?grant_type=refresh_token'), 'abort')
  assert.equal(await h.fire('POST', 'http://localhost:3000/library/scripts'), 'abort') // goal confirm server action
  assert.equal(await h.fire('POST', 'http://localhost:3000/practice/article/' + ART), 'abort') // submit server action
  assert.equal(await h.fire('PUT', 'http://localhost:3000/api/x'), 'abort')
  assert.equal(await h.fire('GET', 'http://localhost:3000/practice'), 'continue')
  assert.equal(await h.fire('GET', SB + 'user'), 'continue')
  await p
})
test('R3-approval: prospective APPROVED bytes differ only in status, are disclosed by hash, gate-valid, and not activated', () => {
  const prop = readFileSync(resolve(HERE, 'scope.proposed.json'))
  const appr = readFileSync(resolve(HERE, 'scope.approved.prospective.json'))
  const d = JSON.parse(readFileSync(resolve(HERE, 'approval-disclosure.json'), 'utf8'))
  assert.equal(R.sha256(prop), d.proposed.sha256); assert.equal(R.sha256(appr), d.prospective_approved.sha256); assert.equal(d.prospective_approved.activated, false)
  assert.equal(JSON.parse(prop.toString('utf8')).status, 'EXTERNAL_DECISION')
  assert.equal(appr.toString('utf8'), prop.toString('utf8').replace('"status": "EXTERNAL_DECISION"', '"status": "APPROVED"'))
  assert.equal(R.gate({ execute: true, scopeBytes: appr, approvedSha: d.prospective_approved.sha256, pins, actualPins: actual() }), null)
  assert.equal(R.gate({ execute: true, scopeBytes: prop, approvedSha: d.proposed.sha256, pins, actualPins: actual() }).stop, 'EXTERNAL_DECISION')
  const src = readFileSync(resolve(HERE, 'run.mjs'), 'utf8') + readFileSync(resolve(HERE, 'lib/runner.mjs'), 'utf8')
  assert.ok(!src.includes('scope.approved.prospective.json'))
})

// ── T-0517 dependency preflight: Playwright resolved from apps/web before the one-use claim ──
test('DEP: missing @playwright/test → STOP_DEPENDENCY_MISSING and no marker (pre never called)', async () => {
  const fs = memFs(); let preCalled = 0
  const missing = () => R.loadPlaywright({ appPackageJson: '/x/apps/web/package.json', createRequireFn: () => ({ resolve: () => { const e = new Error('nf'); e.code = 'MODULE_NOT_FOUND'; throw e } }), importFn: async () => ({}) })
  const r = await R.prepareExecute({ loadDep: missing, pre: () => { preCalled++; return pre({ fs }) } })
  assert.equal(r.stop, 'STOP_DEPENDENCY_MISSING'); assert.deepEqual(r.problems, ['playwright_unresolvable_from_apps_web']); assert.equal(preCalled, 0); assert.equal(fs.files.size, 0)
  const badImport = () => R.loadPlaywright({ appPackageJson: '/x', createRequireFn: () => ({ resolve: () => '/x/pw.js' }), importFn: async () => { throw new Error('boom') } })
  const r2 = await R.prepareExecute({ loadDep: badImport, pre: () => { preCalled++; return pre({ fs }) } })
  assert.deepEqual(r2.problems, ['playwright_import_failed']); assert.equal(preCalled, 0); assert.equal(fs.files.size, 0)
})
test('DEP: dependency present → order is resolve, import, then claim; pw handed to the run', async () => {
  const order = [], fs = memFs(), PW = { chromium: { launch: () => {} } }
  const dep = () => R.loadPlaywright({ appPackageJson: '/x/apps/web/package.json', createRequireFn: (p) => { order.push('createRequire:' + p); return { resolve: (m) => { order.push('resolve:' + m); return '/x/pw.js' } } }, importFn: async (p) => { order.push('import:' + p); return PW } })
  const r = await R.prepareExecute({ loadDep: dep, pre: () => { order.push('claim'); return pre({ fs }) } })
  assert.equal(r.stop, null); assert.equal(r.pw, PW); assert.equal(fs.files.size, 1)
  assert.deepEqual(order, ['createRequire:/x/apps/web/package.json', 'resolve:@playwright/test', 'import:/x/pw.js', 'claim'])
  const src = readFileSync(resolve(HERE, 'run.mjs'), 'utf8')
  assert.ok(src.indexOf('loadPlaywright({') < src.indexOf('pre: () => preExecute(')); assert.ok(!src.includes("await import('@playwright/test')"))
  assert.ok(src.includes("resolve(ROOT, 'apps/web/package.json')"))
})

// ── T-0517 DEP-2: namespace vs default normalization, chromium.launch validated before the claim ──
test('DEP-2 smoke: the declared main-serving @playwright/test resolves and exposes chromium.launch (no launch, no app, no Auth)', async () => {
  const { createRequire } = await import('node:module')
  const { pathToFileURL } = await import('node:url')
  const r = await R.loadPlaywright({ appPackageJson: 'D:/workspace/Vocaflow-main-serving/apps/web/package.json', createRequireFn: createRequire, importFn: (p) => import(pathToFileURL(p).href) })
  assert.equal(r.stop, null, JSON.stringify(r.problems)); assert.equal(typeof r.pw.chromium.launch, 'function')
})
test('DEP-2: CJS-style namespace (exports on default) is normalized; malformed namespaces stop with no pre() and no marker', async () => {
  const launch = () => {}
  assert.equal(R.normalizePlaywright({ default: { chromium: { launch } } }).chromium.launch, launch)
  assert.equal(R.normalizePlaywright({ chromium: { launch } }).chromium.launch, launch)
  for (const ns of [{}, { default: {} }, { chromium: {} }, { default: { chromium: { launch: 'x' } } }, null]) {
    const fs = memFs(); let preCalled = 0
    const dep = () => R.loadPlaywright({ appPackageJson: '/x', createRequireFn: () => ({ resolve: () => '/x/index.js' }), importFn: async () => ns })
    const r = await R.prepareExecute({ loadDep: dep, pre: () => { preCalled++; return pre({ fs }) } })
    assert.equal(r.stop, 'STOP_DEPENDENCY_MISSING'); assert.deepEqual(r.problems, ['playwright_chromium_launch_unusable']); assert.equal(preCalled, 0); assert.equal(fs.files.size, 0)
  }
})

// ── T-0517 69af correction: history links appear only after ReceiptViewerGate resolves ──
function gatedHistoryPage({ checkingReads = 3, final = 'same', links = 1 } = {}) {
  const rec = { goto: [], clicks: 0, reads: 0 }
  let url = 'about:blank'
  const resolved = () => rec.reads > checkingReads
  const page = {
    goto: async (p) => { rec.goto.push(p); url = new URL(p, 'http://localhost:3000').href },
    url: () => url,
    locator: (sel) => ({
      waitFor: async () => {},
      getAttribute: async (a) => (a === 'data-state' ? 'ok' : null),
      count: async () => {
        if (sel.startsWith(R.SEL.historyOpen)) { rec.reads++; return resolved() && final === 'same' ? links : 0 }
        if (sel.includes('data-viewer="changed"')) return resolved() && final === 'changed' ? 1 : 0
        return 0
      },
      click: async () => { rec.clicks++; const m = /href="([^"]+)"/.exec(sel); url = new URL(m[1], 'http://localhost:3000').href },
    }),
  }
  return { page, rec }
}
const fastWait = { wait: (read, ok) => R.waitFor(read, ok, { timeoutMs: 2000, stepMs: 250, sleep: async () => {} }) }
test('HIST-GATE: links hidden while the gate is checking, then shown → same receipt (one click)', async () => {
  const h = gatedHistoryPage()
  assert.deepEqual(await R.reenterFromHistory(h.page, AID, 'http://localhost:3000', fastWait), { stop: null, problems: [] })
  assert.equal(h.rec.clicks, 1); assert.deepEqual(h.rec.goto, ['/practice'])
})
test('HIST-GATE: gate never resolves → timeout STOP; changed identity → STOP_IDENTITY_MISMATCH; duplicates → STOP; no click', async () => {
  const t = gatedHistoryPage({ checkingReads: 1e9 })
  const rt = await R.reenterFromHistory(t.page, AID, 'http://localhost:3000', fastWait)
  assert.equal(rt.stop, 'STOP_JOURNEY_FAIL'); assert.deepEqual(rt.problems, ['history_link_timeout']); assert.equal(t.rec.clicks, 0)
  const c = gatedHistoryPage({ final: 'changed' })
  const rc = await R.reenterFromHistory(c.page, AID, 'http://localhost:3000', fastWait)
  assert.equal(rc.stop, 'STOP_IDENTITY_MISMATCH'); assert.deepEqual(rc.problems, ['history_viewer_changed']); assert.equal(c.rec.clicks, 0)
  const d = gatedHistoryPage({ links: 2 })
  const rd = await R.reenterFromHistory(d.page, AID, 'http://localhost:3000', fastWait)
  assert.equal(rd.stop, 'STOP_JOURNEY_FAIL'); assert.deepEqual(rd.problems, ['history_links_to_attempt:2']); assert.equal(d.rec.clicks, 0)
})
test('HIST-GATE: early stops keep the authHttp metadata that was already collected', async () => {
  const f = fakePw({ uids: [aScope.expected_identity.B_user_id, aScope.expected_identity.A_user_id] })
  const r = await run(f)
  assert.equal(r.stop, 'STOP_IDENTITY_MISMATCH'); assert.ok(r.authHttp && typeof r.authHttp.A === 'object' && typeof r.authHttp.B === 'object')
})
