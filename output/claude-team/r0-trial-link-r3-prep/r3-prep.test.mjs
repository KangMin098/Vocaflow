// output/claude-team/r0-trial-link-r3-prep/r3-prep.test.mjs
//
// T-0383 합성 시험 — 순수 픽스처만. 실제 Auth · DB · dev 네트워크 · 비밀 설정 · 앱 체험 이동 없음.
//   node --test output/claude-team/r0-trial-link-r3-prep/r3-prep.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

import { createPolicy } from './packet/collector.pilot.mjs'
import { gatedStart } from './packet/preflight-stages.mjs'
import { snapshot } from './packet/pilot-tsconfig-owned.mjs'
import { FLOW, PREARM_CODES, SERVER_ERROR_CODES, UNKNOWN, finalizeTerminal, observeHttp, prearmChecks, sanitizeCounts } from './packet/terminal-evidence.mjs'
import { verifyCore } from './packet/verify-core.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const WT = path.resolve(HERE, '../../..')
const PKT = path.join(HERE, 'packet')
const R2 = path.join(WT, 'output/claude-team/r0-trial-link-pilot-r2-prep/packet')
const scope = JSON.parse(fs.readFileSync(path.join(PKT, 'scope.pilot.json'), 'utf8'))
const PILOT = 'http://127.0.0.1:3311'
const BACKEND = 'https://example-dev.invalid'
const sha = (b) => createHash('sha256').update(b).digest('hex')

/** Playwright Response 모양의 가짜 */
const resp = (status, text) => ({ status: () => status, text: () => (text instanceof Error ? Promise.reject(text) : Promise.resolve(text)) })

/** R2 와 같은 모양: 사전 점검 통과 → 표식 → 무장 → /fit 이벤트 2 → RECORD POST 403 → 멈춤 */
async function r2ShapedRun({ recordResponse, cleanup = async () => {}, now }) {
  const policy = createPolicy({ pilotOrigin: PILOT, backendOrigin: BACKEND, d2Applied: true })
  const proof = { request_id: scope.request_id, status: 'PREFLIGHT', preflight: [], steps: [], counts: null, stop: null, http: [] }
  const order = []
  const started = await gatedStart({
    preflights: Array.from({ length: 12 }, () => async () => ({ ok: true })),
    writeMarker: () => { order.push('marker'); proof.started_at = '2026-11-02T00:00:00.000Z' },
    arm: () => { order.push('arm'); policy.arm() },
    firstWrite: () => { order.push('first_write'); proof.status = 'IN_PROGRESS' },
  })
  assert.equal(started.started, true)
  // /fit 진입 · 체험 열기 이벤트, 그리고 RECORD POST — 수집기를 실제로 통과시킨다
  assert.equal(policy.decide({ origin: PILOT, pathname: '/api/analytics/event', method: 'POST', eventBody: { name: 'fit_viewed', props: {} }, actor: 'anon' }).action, 'continue')
  assert.equal(policy.decide({ origin: PILOT, pathname: '/api/analytics/event', method: 'POST', eventBody: { name: 'fit_trial_opened', props: {} }, actor: 'anon' }).action, 'continue')
  assert.equal(policy.decide({ origin: PILOT, pathname: '/api/fit/trial', method: 'POST', trialOp: 'record', actor: 'anon' }).action, 'continue')
  proof.http.push(await observeHttp('RECORD', recordResponse))
  proof.steps.push({ name: 'RECORD_FAILED_NO_RETRY', pass: false })
  proof.status = 'STOPPED_EVIDENCE_REQUIRED_NO_RETRY'
  proof.stop = { phase: 'RECORD', code: 'RECORD_FAILED_NO_RETRY' }
  await finalizeTerminal(proof, { cleanup: async () => { order.push('cleanup'); await cleanup() }, counts: () => policy.counts, now })
  order.push('finalized')
  return { proof, order, policy }
}

test('R2 모양: 사전 점검 통과 뒤 첫 POST 403 — 상태 · 코드 · finished_at · 계수 · NOT_RUN 이 남는다', async () => {
  const { proof, order, policy } = await r2ShapedRun({ recordResponse: resp(403, '{"ok":false,"code":"bad_origin"}') })
  assert.deepEqual(order, ['marker', 'arm', 'first_write', 'cleanup', 'finalized'])
  assert.deepEqual(proof.http, [{ phase: 'RECORD', http_status: 403, code: 'bad_origin', code_source: 'body' }])
  assert.equal(typeof proof.finished_at, 'string')
  assert.equal(proof.cleanup_status, 'done')
  assert.deepEqual(proof.counts, {
    events: { fit_viewed: 1, fit_trial_opened: 1 },
    events_total: 2,
    trial_api: { 'POST record anon': 1 },
    auth_password_grants: { A: 0, B: 0 },
    blocked: {},
  })
  assert.deepEqual(proof.flow, { stopped_at: 'RECORD', not_run: FLOW.slice(1) })
  assert.equal(policy.armed, true) // 멈춘 뒤 다시 무장 · 재시도하지 않는다(상태 그대로, 추가 결정 없음)
  assert.equal(policy.counts.trial_api['POST record anon'], 1)
})

test('본문이 없거나 읽을 수 없거나 허용 밖이면 UNKNOWN — 코드를 추정하지 않고 원문도 남기지 않는다', async () => {
  const secret = '{"ok":false,"code":"x<script>","userId":"11111111-1111-4111-8111-111111111111","token":"eyJhbGciOi","url":"https://jajen.supabase.co/x"}'
  const cases = [
    [resp(403, ''), UNKNOWN.BODY_MISSING],
    [resp(403, new Error('body gone C:\\path token=abc')), UNKNOWN.BODY_UNREADABLE],
    [resp(403, '<html>forbidden</html>'), UNKNOWN.BODY_UNREADABLE],
    [resp(403, '{"ok":false}'), UNKNOWN.NO_CODE],
    [resp(403, secret), UNKNOWN.NOT_ALLOWED],
  ]
  for (const [r, code] of cases) {
    const { proof } = await r2ShapedRun({ recordResponse: r })
    assert.deepEqual(proof.http[0], { phase: 'RECORD', http_status: 403, code, code_source: 'unknown' })
    const json = JSON.stringify(proof)
    for (const leak of ['userId', '1111-4111', 'eyJ', 'supabase.co', 'token', '<script>', 'forbidden', 'C:\\\\path']) assert.ok(!json.includes(leak), leak)
    assert.equal(typeof proof.finished_at, 'string')
    assert.deepEqual(proof.counts.auth_password_grants, { A: 0, B: 0 })
  }
  // 상태 코드가 정수가 아니면 null(지어내지 않는다)
  assert.equal((await observeHttp('RECORD', { status: () => 'x', text: async () => '' })).http_status, null)
  // 허용 목록은 계약의 TrialLinkErrorCode 18개
  assert.equal(SERVER_ERROR_CODES.length, 18)
})

test('정리가 기한 초과 · 실패여도 finished_at · 계수는 남고, 정리가 먼저 끝난 뒤 시각을 찍는다', async () => {
  let cleanedAt = null
  const ok = await r2ShapedRun({ recordResponse: resp(403, ''), cleanup: async () => { await new Promise((r) => setTimeout(r, 30)); cleanedAt = Date.now() } })
  assert.ok(Date.parse(ok.proof.finished_at) >= Math.floor(cleanedAt / 1000) * 1000 - 1)
  const p1 = { status: 'STOPPED_EVIDENCE_REQUIRED_NO_RETRY', stop: { phase: 'LOGIN_A' } }
  await finalizeTerminal(p1, { cleanup: () => new Promise(() => {}), counts: () => null, cleanupTimeoutMs: 50 })
  assert.equal(p1.cleanup_status, 'timeout')
  assert.equal(typeof p1.finished_at, 'string')
  assert.deepEqual(p1.counts, sanitizeCounts(null))
  assert.deepEqual(p1.flow.not_run, FLOW.slice(FLOW.indexOf('LOGIN_A') + 1))
  const p2 = { status: 'STOPPED_EVIDENCE_REQUIRED_NO_RETRY', stop: { phase: 'PREFLIGHT' } }
  await finalizeTerminal(p2, { cleanup: async () => { throw new Error('C:\\secret close failed') }, counts: () => ({ events: { x: 'raw' }, events_total: 0 }) })
  assert.equal(p2.cleanup_status, 'error')
  assert.deepEqual(p2.counts.events, {}) // 숫자가 아닌 값은 버린다
  assert.deepEqual(p2.flow.not_run, FLOW) // 무장 전 멈춤 → 흐름 전체 NOT_RUN
  assert.ok(!JSON.stringify(p2).includes('secret'))
})

test('기한 · 정리 경로가 소스 바이트를 바꾸지 않는다(소유 정리만)', async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'vf-r3-'))
  try {
    for (const f of ['tsconfig.json', 'next.config.mjs']) fs.writeFileSync(path.join(d, f), `fixture ${f}\n`)
    const before = snapshot(d)
    const p = { status: 'STOPPED_EVIDENCE_REQUIRED_NO_RETRY', stop: { phase: 'RECORD' } }
    await finalizeTerminal(p, { cleanup: () => new Promise(() => {}), counts: () => null, cleanupTimeoutMs: 30 })
    assert.deepEqual(snapshot(d), before)
  } finally {
    fs.rmSync(d, { recursive: true, force: true })
  }
})

test('전체 흐름 성공 경로도 finished_at · 계수를 남기고 NOT_RUN 은 비어 있다', async () => {
  const p = { status: 'BROWSER_FLOW_PASS_AWAIT_DB_VERIFY', stop: null }
  await finalizeTerminal(p, { cleanup: async () => {}, counts: () => ({ events: { fit_viewed: 1 }, events_total: 7, trial_api: {}, auth_password_grants: { A: 1, B: 1 }, blocked: {} }) })
  assert.deepEqual(p.flow, { stopped_at: null, not_run: [] })
  assert.deepEqual(p.counts.auth_password_grants, { A: 1, B: 1 })
})

// ── verify-core ──
const stats = (o) => o
const baseBefore = () => ({
  taken_at: '2026-11-01T23:59:00.000Z', d2_link_events_allowed: true,
  stats: stats({ fit_trial_chains: { ins: 0, upd: 0, del: 0 }, fit_trial_tokens: { ins: 0, upd: 0, del: 0 }, fit_trial_records: { ins: 0, upd: 0, del: 0 }, fit_trial_pending: { ins: 0, upd: 0, del: 0 }, fit_trial_claims: { ins: 0, upd: 0, del: 0 }, funnel_events: { ins: 100, upd: 0, del: 0 }, learning_records: { ins: 50, upd: 5, del: 0 } }),
  fit_trial_rows: { chains: 0, records: 0, records_owned: 0, claims: 0, claims_withdrawn: 0 },
})
const r2Run = (over = {}) => ({ status: 'STOPPED_EVIDENCE_REQUIRED_NO_RETRY', stop: { phase: 'RECORD' }, started_at: '2026-11-02T00:00:00.000Z', finished_at: '2026-11-02T00:00:10.000Z', counts: { events: { fit_viewed: 1, fit_trial_opened: 1 }, events_total: 2, trial_api: { 'POST record anon': 1 }, auth_password_grants: { A: 0, B: 0 }, blocked: {} }, flow: { stopped_at: 'RECORD', not_run: FLOW.slice(1) }, http: [{ phase: 'RECORD', http_status: 403, code: UNKNOWN.BODY_MISSING, code_source: 'unknown' }], ...over })
const afterOf = (b, mut = {}) => {
  const a = JSON.parse(JSON.stringify(b))
  a.taken_at = '2026-11-02T00:00:20.000Z'
  a.stats.funnel_events.ins += 2
  for (const [k, v] of Object.entries(mut)) a.stats[k] = { ...a.stats[k], ...v }
  return a
}

test('verify: R2 모양 중간 멈춤 → 부분 경계 보고, 절대 PASS 아님', () => {
  const before = baseBefore()
  const v = verifyCore({ scope, before, after: afterOf(before), run: r2Run() })
  assert.equal(v.verdict, 'PARTIAL_STOP_BOUNDS_HELD_FLOW_NOT_COMPLETED')
  assert.equal(v.full_flow, false)
  assert.equal(v.stopped_at, 'RECORD')
  assert.deepEqual(v.not_run, FLOW.slice(1))
  assert.ok(v.checks.every((c) => c.pass))
  assert.ok(v.checks.some((c) => c.kind === 'partial_bound'))
  assert.ok(!v.checks.some((c) => c.kind === 'exact'))
})

test('verify: 부분 멈춤에서도 깨진 · 관측 못 한 불변식은 느슨해지지 않는다', () => {
  const before = baseBefore()
  const viol = (run, after) => verifyCore({ scope, before, after: after ?? afterOf(before), run: run ?? r2Run() }).verdict
  assert.equal(viol(r2Run({ finished_at: undefined })), 'PARTIAL_STOP_BOUND_VIOLATION') // 종료 시각 없음
  assert.equal(viol(r2Run({ counts: null })), 'PARTIAL_STOP_BOUND_VIOLATION') // 계수 없음(R2 의 실제 상태)
  assert.equal(viol(r2Run({ finished_at: '2026-11-02T00:00:17.000Z' })), 'PARTIAL_STOP_BOUND_VIOLATION') // after < finished_at + 5s
  assert.equal(viol(r2Run(), afterOf(before, { funnel_events: { ins: 103 } })), 'PARTIAL_STOP_BOUND_VIOLATION') // 수집기가 허용한 2 보다 많은 이벤트
  assert.equal(viol(r2Run(), afterOf(before, { fit_trial_records: { del: 1 } })), 'PARTIAL_STOP_BOUND_VIOLATION') // 삭제
  assert.equal(viol(r2Run(), afterOf(before, { fit_trial_chains: { ins: 2 } })), 'PARTIAL_STOP_BOUND_VIOLATION') // 상한 초과
  assert.equal(viol(r2Run({ counts: { ...r2Run().counts, auth_password_grants: { A: 1, B: 0 } } })), 'PARTIAL_STOP_BOUND_VIOLATION') // 실행 안 된 로그인
  assert.equal(viol(r2Run(), afterOf(before, { learning_records: { ins: 51 } })), 'PARTIAL_STOP_INCONCLUSIVE_SHARED_DB_ACTIVITY')
})

test('verify: 전체 흐름은 R2 와 같은 정확 경계로만 PASS', () => {
  const before = baseBefore()
  const exact = { fit_trial_chains: { ins: 1, upd: 2 }, fit_trial_tokens: { ins: 1, upd: 1 }, fit_trial_records: { ins: 1, upd: 2 }, fit_trial_pending: { ins: 1, upd: 1 }, fit_trial_claims: { ins: 1, upd: 2 } }
  const after = afterOf(before, exact)
  after.fit_trial_rows = { chains: 1, records: 1, records_owned: 0, claims: 1, claims_withdrawn: 1 }
  const run = { ...r2Run(), status: 'BROWSER_FLOW_PASS_AWAIT_DB_VERIFY', stop: null, flow: { stopped_at: null, not_run: [] }, counts: { events: {}, events_total: 7, trial_api: {}, auth_password_grants: { A: 1, B: 1 }, blocked: {} } }
  assert.equal(verifyCore({ scope, before, after, run }).verdict, 'PASS_BOUNDED_LOOPBACK_PILOT')
  const short = afterOf(before, { ...exact, fit_trial_claims: { ins: 1, upd: 1 } })
  short.fit_trial_rows = after.fit_trial_rows
  assert.equal(verifyCore({ scope, before, after: short, run }).verdict, 'FAIL_BOUND_VIOLATION')
})

// ── 패킷 결속 ──
test('패킷 핀 = eb74a88f 의 정확한 Git 바이트(LF 정규화) · 재사용 파일은 R2 와 바이트 동일', () => {
  assert.equal(scope.source_head, 'eb74a88f50891b17057e944077805d3d1bafd12d')
  assert.equal(scope.request_id, 'R0-TRIAL-LINK-LOOPBACK-PILOT-R3-EB74A88F')
  for (const [rel, h] of Object.entries(scope.source_sha256_lf)) {
    const b = execFileSync('git', ['show', `${scope.source_head}:${rel}`], { cwd: WT, maxBuffer: 1 << 26 })
    assert.equal(sha(Buffer.from(b.toString('utf8').replace(/\r\n/g, '\n'), 'utf8')), h, rel)
  }
  for (const f of ['collector.pilot.mjs', 'db-snapshot.pilot.sql', 'preflight-stages.mjs', 'pilot-tsconfig-owned.mjs']) {
    assert.equal(sha(fs.readFileSync(path.join(PKT, f))), sha(fs.readFileSync(path.join(R2, f))), f)
  }
  assert.deepEqual(scope.db_bounds_new_tables_only.total, { ins: 5, upd: 8, del: 0 })
})

test('R2 의 모든 양성 사전 점검이 R3 러너에도 그대로 필요하고, 무장은 한 번 · 첫 쓰기 전에만', () => {
  const names = (src) => [...new Set([...src.matchAll(/pre\('([A-Z_]+)'/g)].map((m) => m[1]))]
  const r2 = fs.readFileSync(path.join(R2, 'run.pilot.mjs'), 'utf8')
  const r3 = fs.readFileSync(path.join(PKT, 'run.pilot.mjs'), 'utf8')
  const missing = names(r2).filter((n) => !names(r3).includes(n))
  assert.deepEqual(missing, [])
  assert.equal(r3.split('policy.arm()').length - 1, 1)
  const iMarker = r3.indexOf("'execution-used.pilot.json'")
  const iArm = r3.indexOf('policy.arm()')
  const iFirst = r3.indexOf('goto(`${PILOT_ORIGIN}/fit`')
  assert.ok(iMarker > 0 && iMarker < iArm && iArm < iFirst)
  // 시도만으로 승인 소진 — 표식보다 앞, 사전 점검보다 앞
  const iAttempt = r3.indexOf("'attempt-consumed.pilot.json'")
  assert.ok(iAttempt > 0 && iAttempt < r3.indexOf("phase = 'PREFLIGHT'"))
  // finally 는 정리 → 종료 증거, 재시도 루프 없음
  assert.ok(/finally \{[\s\S]*finalizeTerminal\(proof/.test(r3))
  assert.ok(!/retry\s*\(|for \(let attempt/.test(r3))
  assert.ok(!r3.includes("proof.finished_at = new Date()"))
})

// ── Root R1 리뷰 F01 · F02 ──
const goodBefore = () => ({
  tables_present: { a: true, b: true, c: true, d: true, e: true },
  fit_trial_functions: { total: 10, service_role_exec: 8, anon_or_authenticated_exec: 0, rpcs_service_role: Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((i) => ['r' + i, true])), internal_not_service_role: { f: true, s: true } },
  fit_trial_rows: { records: 0 }, cohort_learners_present: 2, d2_link_events_allowed: true,
  funnel_check_sha256: '2f8653c2d7a55beb0172139b0232c4124ab6f9c1b9a1ec9c0868dbcde5a0530b',
})

test('F01 나쁜 before.json: 닫힌 코드로 멈추고, 그래도 finished_at · 계수 · NOT_RUN 이 남는다', async () => {
  const approval = { d2_link_events_allowed: true }
  assert.doesNotThrow(() => prearmChecks(JSON.stringify(goodBefore()), approval))
  const bad = [
    ['{not json', 'BEFORE_SNAPSHOT_UNREADABLE'], ['null', 'BEFORE_SNAPSHOT_UNREADABLE'], ['{}', 'NOT_READY_TABLES_ABSENT'],
    [JSON.stringify({ ...goodBefore(), fit_trial_functions: { total: 9 } }), 'NOT_READY_FUNCTIONS_UNEXPECTED'],
    [JSON.stringify({ ...goodBefore(), cohort_learners_present: 1 }), 'COHORT_NOT_PRESENT'],
    [JSON.stringify({ ...goodBefore(), funnel_check_sha256: 'x' }), 'D2_DEFINITION_CHANGED'],
  ]
  for (const [text, code] of bad) {
    assert.throws(() => prearmChecks(text, approval), (e) => e.message === code && PREARM_CODES.includes(e.message), code)
    // 러너의 종료 경계와 같은 경로: 무장 전 멈춤
    const proof = { status: 'STOPPED_EVIDENCE_REQUIRED_NO_RETRY', stop: { phase: 'PREARM', code }, preflight: [], steps: [], http: [] }
    let cleaned = 0
    await finalizeTerminal(proof, { cleanup: async () => { cleaned++ }, counts: () => null })
    assert.equal(cleaned, 1)
    assert.equal(typeof proof.finished_at, 'string')
    assert.deepEqual(proof.counts, sanitizeCounts(null))
    assert.equal(proof.preflight_status, 'NOT_RUN')
    assert.deepEqual(proof.flow.not_run, FLOW)
    assert.ok(!JSON.stringify(proof).includes('not json'))
  }
})

test('F01 러너 구조: 소진 표식 뒤의 모든 초기화(before.json · Chromium)가 try/finally 안 — 무장 · 재시도 없음', () => {
  const r3 = fs.readFileSync(path.join(PKT, 'run.pilot.mjs'), 'utf8')
  const iMarker = r3.indexOf("'attempt-consumed.pilot.json'")
  const iTry = r3.indexOf('\ntry {\n', iMarker)
  const between = r3.slice(r3.indexOf('\n', iMarker) + 1, iTry)
  assert.equal(between.trim(), '') // 표식과 try 사이에 아무 문장도 없다
  assert.ok(r3.indexOf('const proof =') < iMarker && r3.indexOf("process.on('unhandledRejection'") < iMarker)
  assert.ok(r3.indexOf("'before.json'") > iTry)
  assert.ok(r3.indexOf("req('@playwright/test')") > iTry)
  assert.ok(r3.indexOf("phase = 'PREARM'") > iTry && r3.indexOf("phase = 'PREARM'") < r3.indexOf("phase = 'PREFLIGHT'"))
  assert.ok(r3.indexOf("phase = 'PREARM'") < r3.indexOf('policy.arm()'))
})

const partialAfter = (before, owned, mut = {}) => {
  const a = afterOf(before, mut)
  a.fit_trial_rows = { ...before.fit_trial_rows, records_owned: before.fit_trial_rows.records_owned + owned }
  return a
}
const stopAt = (phase) => r2Run({ stop: { phase }, flow: { stopped_at: phase, not_run: FLOW.slice(FLOW.indexOf(phase) + 1) }, counts: { ...r2Run().counts, auth_password_grants: { A: FLOW.indexOf(phase) > FLOW.indexOf('LOGIN_A') ? 1 : 0, B: FLOW.indexOf(phase) > FLOW.indexOf('B') ? 1 : 0 } } })

test('F02 부분 멈춤(claim 전): 소유 기록 증가는 0 만', () => {
  const before = baseBefore()
  for (const phase of ['RECORD', 'LOGIN_A', 'PREPARE']) {
    assert.equal(verifyCore({ scope, before, after: partialAfter(before, 0), run: stopAt(phase) }).verdict, 'PARTIAL_STOP_BOUNDS_HELD_FLOW_NOT_COMPLETED', phase)
    assert.equal(verifyCore({ scope, before, after: partialAfter(before, 1), run: stopAt(phase) }).verdict, 'PARTIAL_STOP_BOUND_VIOLATION', phase)
  }
})

test('F02 부분 멈춤(claim 뒤 · 해제 확인 전): 소유 기록 +1 까지 허용, 해제 확인 뒤는 다시 0', () => {
  const before = baseBefore()
  for (const phase of ['CLAIM', 'B', 'WITHDRAW_A']) {
    for (const owned of [0, 1]) assert.equal(verifyCore({ scope, before, after: partialAfter(before, owned), run: stopAt(phase) }).verdict, 'PARTIAL_STOP_BOUNDS_HELD_FLOW_NOT_COMPLETED', `${phase} +${owned}`)
  }
  assert.equal(verifyCore({ scope, before, after: partialAfter(before, 1), run: stopAt('RESULT_A') }).verdict, 'PARTIAL_STOP_BOUND_VIOLATION')
  assert.equal(verifyCore({ scope, before, after: partialAfter(before, 1), run: r2Run({ stop: null }) }).verdict, 'PARTIAL_STOP_BOUND_VIOLATION') // 단계 미상은 엄격(0)
})

test('F02 넘침: 소유 +2 · 음수 · 상한 초과 · 삭제는 단계와 무관하게 위반', () => {
  const before = baseBefore()
  for (const phase of ['CLAIM', 'B', 'WITHDRAW_A']) {
    assert.equal(verifyCore({ scope, before, after: partialAfter(before, 2), run: stopAt(phase) }).verdict, 'PARTIAL_STOP_BOUND_VIOLATION', phase + ' +2')
    assert.equal(verifyCore({ scope, before: { ...before, fit_trial_rows: { ...before.fit_trial_rows, records_owned: 1 } }, after: partialAfter({ ...before, fit_trial_rows: { ...before.fit_trial_rows, records_owned: 1 } }, -1), run: stopAt(phase) }).verdict, 'PARTIAL_STOP_BOUND_VIOLATION', phase + ' -1')
    assert.equal(verifyCore({ scope, before, after: partialAfter(before, 1, { fit_trial_claims: { ins: 2 } }), run: stopAt(phase) }).verdict, 'PARTIAL_STOP_BOUND_VIOLATION', phase + ' claims ins 2')
    assert.equal(verifyCore({ scope, before, after: partialAfter(before, 1, { fit_trial_records: { del: 1 } }), run: stopAt(phase) }).verdict, 'PARTIAL_STOP_BOUND_VIOLATION', phase + ' del')
  }
})

test('B 로그인 단계: 러너의 실제 단계 값(LOGIN_${actor} 정규화)이 흐름 B 로 인식되고 NOT_RUN 은 실제로 안 된 단계만', async () => {
  const { canonicalPhase } = await import('./packet/terminal-evidence.mjs')
  const r3 = fs.readFileSync(path.join(PKT, 'run.pilot.mjs'), 'utf8')
  // 러너가 로그인 단계를 정규화해서 설정한다(정규화 전 원시 값도 같은 결과)
  assert.ok(r3.includes('phase = canonicalPhase(`LOGIN_${actor}`)'))
  const runnerB = canonicalPhase(`LOGIN_${'B'}`)
  assert.equal(runnerB, 'B')
  assert.equal(canonicalPhase('LOGIN_A'), 'LOGIN_A')
  for (const raw of [runnerB, 'LOGIN_B']) {
    const proof = { status: 'STOPPED_EVIDENCE_REQUIRED_NO_RETRY', stop: { phase: raw }, preflight: [{ name: 'x', pass: true }] }
    await finalizeTerminal(proof, { cleanup: async () => {}, counts: () => null })
    assert.deepEqual(proof.flow, { stopped_at: 'B', not_run: ['WITHDRAW_A', 'RESULT_A', 'BUDGET'] })
    const before = baseBefore()
    const run = r2Run({ stop: { phase: raw }, flow: proof.flow, counts: { ...r2Run().counts, auth_password_grants: { A: 1, B: 1 } } })
    const v = verifyCore({ scope, before, after: partialAfter(before, 1), run })
    assert.equal(v.verdict, 'PARTIAL_STOP_BOUNDS_HELD_FLOW_NOT_COMPLETED', raw)
    assert.equal(v.stopped_at, 'B')
    assert.equal(verifyCore({ scope, before, after: partialAfter(before, 2), run }).verdict, 'PARTIAL_STOP_BOUND_VIOLATION')
  }
})
