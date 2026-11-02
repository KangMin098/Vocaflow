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
  assert.match(out, /STOP_SOURCE_MISMATCH|EXTERNAL_DECISION/)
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
test('T-0517: all pins are main c6f080d4 bytes; login page is the merged T-0513 version', () => {
  assert.equal(pins.commit, 'c6f080d4fd7b88f4932eccc4cb97607194356668')
  assert.deepEqual(pins.final_execution_pin, { status: 'PINNED_MAIN', commit: pins.commit })
  assert.equal(pins.app[LOGIN], show(LOGIN)); assert.equal(pins.app[LOGIN], '87b4f722d0842f37cd6cb1a0737d9c1291a61b57c3a82d16300d7ce3dae0abe1')
  assert.equal(pins.candidate, undefined); assert.equal(pins.pending_source_changes, undefined); assert.equal(scope.pending_source_changes, undefined)
  assert.equal(scope.source_baseline.commit, pins.commit); assert.equal(scope.binds.app_source_commit, pins.commit)
  assert.ok(scope.binds.superseded_scopes_not_reusable.join(' ').includes('644a6dea'))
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
test('T-0517: accepted Auth budget — success +1 GET user, failure +1 logout?scope=local only (no +0, no global)', () => {
  const B = scope.auth_http_budget
  assert.deepEqual(B.success, { 'POST token?grant_type=password': 1, 'GET user': 1 })
  assert.deepEqual(B.failure, { 'POST token?grant_type=password': 1, 'POST logout?scope=local': 1 })
  const ok = B.success
  assert.equal(R.checkAuthHttp(B, B.expected_outcome, { A: ok, B: ok }).stop, null)
  assert.equal(R.checkAuthHttp(B, B.expected_outcome, { A: { 'POST token?grant_type=password': 1 }, B: ok }).stop, 'STOP_BUDGET_EXCEEDED')
  assert.equal(R.checkAuthHttp(B, B.expected_outcome, { A: { ...ok, 'GET user': 2 }, B: ok }).stop, 'STOP_BUDGET_EXCEEDED')
  assert.equal(R.checkAuthHttp(B, { A: 'failure', B: 'success' }, { A: B.failure, B: ok }).stop, null)
  assert.equal(R.checkAuthHttp(B, { A: 'failure', B: 'success' }, { A: { 'POST token?grant_type=password': 1 }, B: ok }).stop, 'STOP_BUDGET_EXCEEDED') // +0 cleanup
  assert.equal(R.checkAuthHttp(B, { A: 'failure', B: 'success' }, { A: { 'POST token?grant_type=password': 1, 'POST logout?scope=global': 1 }, B: ok }).stop, 'STOP_BUDGET_EXCEEDED') // global
  const r = R.checkAuthHttp(B, B.expected_outcome, { A: { ...ok, 'POST token?grant_type=refresh_token': 2 }, B: ok })
  assert.equal(r.stop, null); assert.equal(r.refresh.A, 2)
  assert.equal(R.checkAuthHttp(B, { A: 'x' }, {}).stop, 'STOP_BUDGET_UNKNOWN')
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
