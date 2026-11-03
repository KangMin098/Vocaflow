// scripts/qa/r0-goal-receipt-live-runner/reread.test.mjs — offline + isolated actual-browser synthetic gates. No app, no Auth, no DB.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import * as R from './lib/runner.mjs'
import * as RR from './lib/reread.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const scopeBytes = readFileSync(resolve(HERE, 'reread/scope.proposed.json'))
const scope = JSON.parse(scopeBytes.toString('utf8'))
const pins = JSON.parse(readFileSync(resolve(HERE, 'source-pins.json'), 'utf8'))
const AID = '11111111-2222-3333-4444-555555555555'
const NOW = Date.parse('2026-11-03T12:00:00Z')
const counts = (o = {}) => ({ attempts: 5, bound_attempts: 1, receipts: 1, goal_rows: 1, article_texts: 2, funnel_events: 126, ...o })
const zeroB = (o = {}) => ({ attempts: 0, bound_attempts: 0, receipts: 0, goal_rows: 0, article_texts: 0, funnel_events: 100, ...o })
const snap = (o = {}) => ({
  scope_sha256: R.sha256(scopeBytes), source_commit: pins.commit, taken_at: '2026-11-03T11:50:00Z',
  accounts: { A: { user_id: scope.expected_identity.A_user_id, profile_status: 'active' }, B: { user_id: scope.expected_identity.B_user_id, profile_status: 'active' } },
  receipt: { attempt_id: AID, goal_bound_attempts_for_A: 1, receipt_exists: true, same_attempt: true, owner_a: true, bound_to_goal_rev1: true, same_article: true, scoped_item: true },
  material: { article_id: scope.material.chosen_article, published: true, copyright_safe_in_kr: true, body_hash_ok: true, payload_hash_ok: true, key_hash_ok: true, gradeable: true },
  before: { A: counts(), B: zeroB() }, ...o,
})
const chk = (s) => RR.checkRereadPreflight(scope, R.sha256(scopeBytes), s, { now: NOW, sourceCommit: pins.commit })
const fastWait = (read, ok) => R.waitFor(read, ok, { timeoutMs: 1000, stepMs: 250, sleep: async () => {} })

test('RR offline: default plan runs nothing (exit 0); execute refuses (exit 2, no marker)', () => {
  const j = JSON.parse(execFileSync(process.execPath, [resolve(HERE, 'reread.mjs')]).toString())
  assert.equal(j.status, 'EXTERNAL_DECISION'); assert.equal(j.gate.stop, 'NOT_EXECUTED_DEFAULT'); assert.equal(j.scope_sha256, R.sha256(scopeBytes))
  let code = 0, out = ''
  try { execFileSync(process.execPath, [resolve(HERE, 'reread.mjs'), 'execute', '--approved-scope-sha', R.sha256(scopeBytes)]) } catch (e) { code = e.status; out = String(e.stdout) }
  assert.equal(code, 2); assert.match(out, /STOP_DEPENDENCY_MISSING|STOP_SOURCE_MISMATCH|EXTERNAL_DECISION/)
})
test('RR offline: the read-only entry cannot run the write journey', () => {
  const entry = readFileSync(resolve(HERE, 'reread.mjs'), 'utf8'), lib = readFileSync(resolve(HERE, 'lib/reread.mjs'), 'utf8')
  const code = entry.split('\n').filter((l) => !l.trim().startsWith('//')).join('\n')
  assert.ok(!/\bjourney\s*\(/.test(code.replace(/rereadJourney\s*\(/g, '')), 'entry must not call the write journey')
  assert.ok(!/from '\.\/run\.mjs'/.test(entry)); assert.ok(!/import\s*\{[^}]*\bjourney\b[^}]*\}\s*from '\.\/runner\.mjs'/.test(lib))
  for (const w of ['goalDraft', 'goalConfirm', 'pickerStart', 'SEL.submit', 'choiceGroup', 'scope.proposed.json\'']) assert.ok(!lib.includes(w), w)
  assert.ok(entry.includes("'reread/scope.proposed.json'")); assert.ok(entry.includes("'consumed-reread-'")); assert.ok(entry.includes("scope.mode !== 'reread_readonly'"))
  assert.ok(entry.indexOf('loadPlaywright({') < entry.indexOf('claimOneUse('))
})
test('RR offline: fresh preflight must show exactly the one existing goal-bound receipt; zero-goal or other states stop', () => {
  const r = chk(snap()); assert.equal(r.stop, null); assert.equal(r.attemptId, AID)
  const cases = [
    [null, 'BLOCKED_MISSING_FIXTURE'], [snap({ taken_at: '2026-11-03T11:00:00Z' }), 'STOP_SCOPE_MISMATCH'], [snap({ scope_sha256: 'x' }), 'STOP_SCOPE_MISMATCH'],
    [snap({ before: { A: counts({ goal_rows: 0, bound_attempts: 0, receipts: 0 }), B: zeroB() } }), 'STOP_GOAL_MISMATCH'], // old zero-goal state
    [snap({ before: { A: counts({ goal_rows: 2 }), B: zeroB() } }), 'STOP_GOAL_MISMATCH'],
    [snap({ receipt: { ...snap().receipt, goal_bound_attempts_for_A: 2 } }), 'STOP_GOAL_MISMATCH'],
    [snap({ receipt: { ...snap().receipt, attempt_id: 'latest' } }), 'BLOCKED_MISSING_FIXTURE'],
    [snap({ receipt: { ...snap().receipt, same_attempt: false } }), 'STOP_MATERIAL_MISMATCH'],
    [snap({ material: { ...snap().material, copyright_safe_in_kr: false } }), 'STOP_MATERIAL_MISMATCH'],
    [snap({ before: { A: counts(), B: zeroB({ receipts: 1 }) } }), 'STOP_IDENTITY_MISMATCH'],
    [snap({ accounts: { A: snap().accounts.B, B: snap().accounts.A } }), 'STOP_IDENTITY_MISMATCH'],
    [snap({ before: { A: { attempts: 5 }, B: zeroB() } }), 'STOP_BUDGET_UNKNOWN'],
  ]
  for (const [s, stop] of cases) assert.equal(chk(s).stop, stop, JSON.stringify(s)?.slice(0, 90))
})
test('RR offline: after counts must show 0 delta for A and B', () => {
  const b = { A: counts(), B: zeroB() }
  assert.equal(RR.checkRereadAfter(b, { A: counts(), B: zeroB() }).stop, null)
  for (const a of [{ A: counts({ attempts: 6 }), B: zeroB() }, { A: counts({ funnel_events: 127 }), B: zeroB() }, { A: counts(), B: zeroB({ receipts: 1 }) }, { A: counts({ goal_rows: 2 }), B: zeroB() }]) assert.equal(RR.checkRereadAfter(b, a).stop, 'STOP_BUDGET_EXCEEDED')
  assert.equal(RR.checkRereadAfter(b, { A: {}, B: {} }).stop, 'STOP_BUDGET_UNKNOWN')
})
test('RR offline: B verdict — explicit not_found passes; ready → identity stop; no verdict → timeout', async () => {
  const fake = (nf, ready) => ({ goto: async () => {}, locator: (s) => ({ count: async () => (s === R.SEL.receiptNotFound ? nf : s === R.SEL.receiptReady ? ready : 0) }) })
  assert.equal((await RR.bDenied(fake(1, 0), AID, { wait: fastWait })).stop, null)
  assert.deepEqual((await RR.bDenied(fake(0, 1), AID, { wait: fastWait })).problems, ['B_can_see_A_receipt'])
  assert.deepEqual((await RR.bDenied(fake(0, 0), AID, { wait: fastWait })).problems, ['b_verdict_timeout'])
  assert.deepEqual((await RR.bDenied(fake(1, 1), AID, { wait: fastWait })).problems, ['B_can_see_A_receipt'])
})
test('RR offline: route aborts every non-read app request from the first request; first login and reads continue', async () => {
  let fn = null
  const pw = { chromium: { launch: async () => ({ newContext: async () => ({ route: async (_p, f) => { fn = f }, newPage: async () => ({}) }), close: async () => {} }) } }
  const p = RR.rereadJourney({ pw, baseURL: 'http://localhost:3000', loadCreds: () => ({}), expectedIdentity: scope.expected_identity, attemptId: AID, log: () => {} }).catch(() => null)
  for (let i = 0; i < 50 && !fn; i++) await new Promise((r) => setTimeout(r, 1))
  const fire = async (method, url) => { let o = 'none'; await fn({ request: () => ({ url: () => url, method: () => method, isNavigationRequest: () => false }), abort: () => { o = 'abort' }, continue: () => { o = 'continue' } }); return o }
  assert.equal(await fire('POST', 'http://localhost:3000/practice'), 'abort') // no stop needed: read-only mode blocks app writes outright
  assert.equal(await fire('POST', 'https://x.supabase.co/auth/v1/token?grant_type=password'), 'continue')
  assert.equal(await fire('POST', 'https://x.supabase.co/auth/v1/token?grant_type=refresh_token'), 'abort')
  assert.equal(await fire('GET', 'http://localhost:3000/practice'), 'continue'); assert.equal(await fire('GET', 'https://x.supabase.co/auth/v1/user'), 'continue')
  assert.equal(await fire('POST', 'http://localhost:3000/api/analytics/event'), 'abort')
  await p
  assert.equal((await RR.rereadJourney({ pw, attemptId: 'latest' })).stop, 'BLOCKED_MISSING_FIXTURE')
})
test('RR offline: prospective APPROVED bytes differ only in status and pass the gate; proposed bytes stop', () => {
  const appr = readFileSync(resolve(HERE, 'reread/scope.approved.prospective.json'))
  const d = JSON.parse(readFileSync(resolve(HERE, 'reread/approval-disclosure.json'), 'utf8'))
  assert.equal(R.sha256(scopeBytes), d.proposed.sha256); assert.equal(R.sha256(appr), d.prospective_approved.sha256); assert.equal(d.prospective_approved.activated, false)
  assert.equal(appr.toString('utf8'), scopeBytes.toString('utf8').replace('"status": "EXTERNAL_DECISION"', '"status": "APPROVED"'))
  const root = resolve(HERE, '../../..'), show = (p) => R.sha256(execFileSync('git', ['show', `${pins.commit}:${p}`], { cwd: root }))
  const actual = { app: {}, reused_offline: {}, functions: { ...pins.live_function_def_md5_2026_11_02 } }
  for (const g of ['app', 'reused_offline']) for (const p of Object.keys(pins[g])) actual[g][p] = show(p)
  assert.equal(R.gate({ execute: true, scopeBytes: appr, approvedSha: d.prospective_approved.sha256, pins, actualPins: actual }), null)
  assert.equal(R.gate({ execute: true, scopeBytes, approvedSha: d.proposed.sha256, pins, actualPins: actual }).stop, 'EXTERNAL_DECISION')
  for (const [k, h] of Object.entries(scope.runner_files)) assert.equal(R.sha256(readFileSync(resolve(HERE, k))), h, k)
  for (const q of ['preflight', 'after']) assert.equal(R.sha256(readFileSync(resolve(HERE, scope.queries[q].file))), scope.queries[q].sha256)
  for (const q of ['preflight', 'after']) {
    const sql = readFileSync(resolve(HERE, scope.queries[q].file), 'utf8').split('\n').filter((l) => !l.trim().startsWith('--')).join('\n').toLowerCase()
    assert.ok(!/\b(insert|update|delete|truncate|drop|alter|create|grant|revoke|call|do)\b/.test(sql), q)
  }
})

// ── isolated actual-browser synthetic gates: local fixture HTTP server + real Chromium. No app, no Auth, no DB. ──
const FIXTURE = {
  '/practice': (q) => `<!doctype html><section data-testid="practice-history" data-state="ok"><div id="g" data-testid="receipt-viewer-hidden" data-viewer="checking">checking</div></section>
<script>setTimeout(()=>{const g=document.getElementById('g');${q.get('mode') === 'changed' ? "g.dataset.viewer='changed'" : q.get('mode') === 'never' ? '' : "g.outerHTML='" + (q.get('mode') === 'dup' ? '<a data-testid=practice-history-open href=/practice/receipt/' + AID + '>x</a>' : '') + "<a data-testid=practice-history-open href=/practice/receipt/" + AID + ">open</a>'"}},${Number(q.get('delay') ?? 600)})</script>`,
  ['/practice/receipt/' + AID]: () => '<!doctype html><article data-testid="receipt-ready">ready</article>',
  '/b/receipt': () => '<!doctype html><div data-testid="receipt-not-found">not found</div>',
}
async function withBrowser(fn) {
  const dep = await R.loadPlaywright({ appPackageJson: 'D:/workspace/Vocaflow-main-serving/apps/web/package.json', createRequireFn: createRequire, importFn: (p) => import(pathToFileURL(p).href) })
  assert.equal(dep.stop, null, JSON.stringify(dep.problems))
  let mode = ''
  const server = createServer((req, res) => {
    const u = new URL(req.url, 'http://x')
    if (u.pathname === '/practice') mode = u.search
    const path = u.pathname === '/practice/receipt/' + AID && mode.includes('b=1') ? '/b/receipt' : u.pathname
    const h = FIXTURE[path]
    res.writeHead(h ? 200 : 404, { 'content-type': 'text/html' }); res.end(h ? h(u.searchParams) : 'nf')
  })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  const base = 'http://127.0.0.1:' + server.address().port
  const browser = await dep.pw.chromium.launch()
  try { const page = await (await browser.newContext({ baseURL: base })).newPage(); return await fn(page, base) } finally { await browser.close(); server.close() }
}
const patchGoto = (page, qs) => { const g = page.goto.bind(page); page.goto = (p, o) => g(p === '/practice' ? '/practice' + qs : p, o) }
test('RR browser: delayed identity gate → waits, exactly one visible link, one click, same receipt ready', async () => {
  await withBrowser(async (page, base) => {
    patchGoto(page, '?delay=700')
    assert.deepEqual(await R.reenterFromHistory(page, AID, base, { wait: (r, ok) => R.waitFor(r, ok, { timeoutMs: 5000, stepMs: 100 }) }), { stop: null, problems: [] })
    assert.equal(new URL(page.url()).pathname, '/practice/receipt/' + AID)
  })
})
test('RR browser: changed viewer → STOP_IDENTITY_MISMATCH; never resolves → timeout; duplicate links → STOP (no click)', async () => {
  for (const [qs, stop, problem] of [['?mode=changed&delay=300', 'STOP_IDENTITY_MISMATCH', 'history_viewer_changed'], ['?mode=never', 'STOP_JOURNEY_FAIL', 'history_link_timeout'], ['?mode=dup&delay=200', 'STOP_JOURNEY_FAIL', 'history_links_to_attempt:2']]) {
    await withBrowser(async (page, base) => {
      patchGoto(page, qs)
      const r = await R.reenterFromHistory(page, AID, base, { wait: (rd, ok) => R.waitFor(rd, ok, { timeoutMs: 1500, stepMs: 100 }) })
      assert.equal(r.stop, stop, qs); assert.deepEqual(r.problems, [problem]); assert.equal(new URL(page.url()).pathname, '/practice')
    })
  }
})
test('RR browser: B verdict on a real page — explicit not_found passes; a ready page is an identity stop', async () => {
  await withBrowser(async (page) => {
    await page.goto('/practice?b=1')
    assert.equal((await RR.bDenied(page, AID, { wait: (r, ok) => R.waitFor(r, ok, { timeoutMs: 3000, stepMs: 100 }) })).stop, null)
  })
  await withBrowser(async (page) => {
    assert.deepEqual((await RR.bDenied(page, AID, { wait: (r, ok) => R.waitFor(r, ok, { timeoutMs: 3000, stepMs: 100 }) })).problems, ['B_can_see_A_receipt'])
  })
})
