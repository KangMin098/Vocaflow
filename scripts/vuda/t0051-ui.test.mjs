// scripts/vuda/t0051-ui.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createStore } from './store.mjs'
import { createCodexTransport } from './codex.mjs'
import { createRootContinuation } from './dl0294.mjs'
import { correlateHistory, messageDigest } from './history.mjs'
import { uiProposal, assertUiCoordination, UI_PROFILE, profileReadContract, assertProfileRead, readUiProfile, withUiWriter, inspectUiPreparation, officialWriterContract, assessUiEligibility, readUiAccountEvidence } from './t0051-ui.mjs'
import { ROOT_THREAD, REQUEST_ID, DIGEST, APPROVED_AT, EXPIRES, SCOPE, STATE_KEY, PIN_FILES, commandFor, verifyT0051UiPolicy, UI_SCOPE, UI_RECHECK, UI_RECHECK_FOLLOWUP } from '../../agents/scripts/vuda-t0051-ui-policy.mjs'

async function fixture(t, uncertain = false, scope = UI_SCOPE) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vuda-ui-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const store = createStore(dir), old = { status: 'REVOKED', digest: 'closed-original', revokedAt: '2026-11-07T06:30:00Z' }
  store.update(s => { s.dl0294 = old; s.workPackages = [{ delegation: { status: 'ACTIVE', digest: 'V1' }, executionDelegation: { status: 'PENDING', digest: 'V2' } }] })
  if (scope === UI_RECHECK) store.update(s => { s[STATE_KEY] = { status: 'REVOKED', digest: DIGEST } })
  const proposal = uiProposal(fs.readFileSync(new URL('../../docs/VUDA.md', import.meta.url), 'utf8'), scope)
  const authority = { ...proposal, decisionHash: 'DL0294-and-HOLD0295', taskContracts: { 'T-0051': 'existing-contract' }, tasks: [] }
  const binding = { session: ROOT_THREAD, contract: 'exact-existing-IDE-root', codeHome: 'D:/cx' }
  let at = new Date(Date.parse(scope.approvedAt) + 600000).toISOString(), sends = 0
  const now = () => at
  const transport = await createCodexTransport({ controlRoot: 'D:/workspace/Vocaflow-AI-Control', repoRoot: dir, executable: 'MOCK', store, now,
    binding: { inspect: () => binding }, targetConfig: { sessionId: ROOT_THREAD }, rootApprovalScope: scope.scope,
    authorizeRoot: (s, c, time, opts) => assertUiCoordination(s, c, time, authority, binding, opts, scope),
    rpcFactory: () => ({ initialize: async () => {}, close() {}, request: async () => ({ data: [] }) }),
    run: (_exe, args) => { sends++; assert.deepEqual(args, ['queue', '--thread', ROOT_THREAD, '--message', proposal.message]); if (uncertain) throw Error('MOCK timeout'); return `Queued message aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee for thread ${ROOT_THREAD}` } })
  transport.observe = async c => correlateHistory(c, c.sentAt ? [
    { turnId: 'turn', ordinal: 1, item: { id: 'u', type: 'userMessage', content: [{ type: 'text', text: c.message }] } },
    { turnId: 'turn', ordinal: 2, item: { id: 'a', type: 'agentMessage', text: JSON.stringify({ request_id: scope.requestId, lead_uuid: ROOT_THREAD, status: 'ACK' }) } },
    { turnId: 'turn', ordinal: 3, item: { id: 'r', type: 'agentMessage', text: JSON.stringify({ request_id: scope.requestId, lead_uuid: ROOT_THREAD, status: 'RESULT', summary: 'MOCK UI remains NOT_RUN; Auth unavailable', facts: [{ task_id: 'T-0051', status: 'REVIEW' }], unknown: ['No actual UI acceptance'] }, null, 2) } },
  ] : [], 'MOCK')
  const profile = scope === UI_SCOPE ? UI_PROFILE : { requestId: scope.requestId, digest: scope.digest, messageHash: scope.messageHash,
    approvedAt: scope.approvedAt, expires: scope.expires, stateKey: scope.stateKey, approvalScope: scope.scope,
    authorize: (s, c, time, a, b, opts) => assertUiCoordination(s, c, time, a, b, opts, scope) }
  const create = () => createRootContinuation({ store, transport, now, authority: () => authority, profile })
  return { store, create, authority, binding, old, dir, now, sends: () => sends, setTime: value => { at = value } }
}
test('fresh UI grant sends exact approved request once and cannot reactivate/change closed DL0294 or V1/V2', async t => {
  const f = await fixture(t), packages = JSON.stringify(f.store.read().workPackages)
  await f.create().activate(); await f.create().send(); const r = await f.create().collect()
  assert.equal(f.sends(), 1); assert.equal(r.ack, true); assert.equal(r.state, 'ANSWERED_UNVERIFIED')
  assert.equal(r.verification.responseFormat, 'PASS'); assert.equal(r.verification.productAcceptance, 'UNVERIFIED')
  assert.deepEqual(f.store.read().dl0294, f.old); assert.equal(JSON.stringify(f.store.read().workPackages), packages)
  assert.equal(createStore(f.dir).read()[STATE_KEY].reservations.length, 1)
  await assert.rejects(f.create().send(), { code: 'DUPLICATE_SEND_BLOCKED' }); assert.equal(f.sends(), 1)
})
test('uncertain queue remains reserved and restart only collects, never repeats Auth/UI or messages', async t => {
  const f = await fixture(t, true); await f.create().activate(); assert.equal((await f.create().send()).state, 'UNKNOWN')
  await assert.rejects(f.create().send(), { code: 'DUPLICATE_SEND_BLOCKED' }); await f.create().collect(); assert.equal(f.sends(), 1)
})
for (const kind of ['expired', 'beforeApproval', 'revoked', 'changedTask', 'changedBinding', 'changedDecision', 'legacyActive', 'messageLimit']) test('UI dispatch fails closed: ' + kind, async t => {
  const f = await fixture(t); await f.create().activate()
  if (kind === 'expired') f.setTime(EXPIRES)
  if (kind === 'beforeApproval') f.setTime('2026-11-07T07:00:00Z')
  if (kind === 'revoked') await f.create().revoke()
  if (kind === 'changedTask') f.authority.taskContracts['T-0051'] = 'drift'
  if (kind === 'changedBinding') f.binding.contract = 'drift'
  if (kind === 'changedDecision') f.authority.decisionHash = 'drift'
  if (kind === 'legacyActive') f.store.update(s => { s.dl0294.status = 'ACTIVE' })
  if (kind === 'messageLimit') f.store.update(s => { s[STATE_KEY].reservations = [{}, {}] })
  await assert.rejects(f.create().send()); assert.equal(f.sends(), 0)
})
test('UI missing authorization or failed persistence cannot queue; collecting prior results cannot complete a task', async t => {
  const f = await fixture(t); await assert.rejects(f.create().send()); await f.create().activate()
  const update = f.store.update; f.store.update = () => { throw Error('MOCK disk full') }
  await assert.rejects(f.create().send()); assert.equal(f.sends(), 0); f.store.update = update
  await f.create().send(); const r = await f.create().collect(); assert.equal(r.verification.productAcceptance, 'UNVERIFIED')
  await f.create().revoke(); await assert.rejects(f.create().collect()); assert.deepEqual(f.store.read().dl0294, f.old)
})
function policyFixture(profile = UI_SCOPE) {
  const manifest = { enabled: true, root: ROOT_THREAD, digest: profile.digest, approvedAt: profile.approvedAt, expires: profile.expires,
    requestId: profile.requestId, scope: profile.scope,
    independentReview: { passed: true }, securityRegression: { passed: true }, files: PIN_FILES.map(file => ({ file, sha256: messageDigest('reviewed') })) }
  const io = { existsSync: () => true, realpathSync: f => f, lstatSync: () => ({ isSymbolicLink: () => false }), readFileSync: () => Buffer.from('reviewed') }
  return { manifest, io, env: {}, at: new Date(Date.parse(profile.approvedAt) + 600000).toISOString(), profile }
}
test('new exact UI policy accepts only its four commands, rejecting old scope/extra args/chains/preloads/tickets', () => {
  const f = policyFixture()
  for (const a of ['activate', 'dispatch', 'collect', 'close']) assert.equal(verifyT0051UiPolicy(commandFor(a), f.manifest, f), true)
  for (const cmd of [commandFor('dispatch') + '; echo x', commandFor('dispatch') + ' extra', commandFor('dispatch').replace('t0051-ui', 'dl0294'),
    commandFor('dispatch').replace('state.json', 'db-approvals/ticket.json'), commandFor('dispatch').replace('--disable-warning', '--import=x --disable-warning')]) assert.equal(verifyT0051UiPolicy(cmd, f.manifest, f), false)
})
test('UI audit policy rejects expired/revoked/missing review/tampered binaries/aliases and environment redirects', () => {
  for (const alter of [f => { f.at = EXPIRES }, f => { f.manifest.enabled = false }, f => { f.manifest.independentReview.passed = false },
    f => { f.manifest.files.pop() }, f => { f.manifest.files[0].sha256 = '0'.repeat(64) },
    f => { f.io.realpathSync = () => 'D:/other' }, f => { f.io.lstatSync = () => ({ isSymbolicLink: () => true }) }]) {
    const f = policyFixture(); alter(f); assert.equal(verifyT0051UiPolicy(commandFor('dispatch'), f.manifest, f), false)
  }
  for (const key of ['NODE_OPTIONS', 'NODE_PATH', 'VUDA_STATE_DIR', 'GIT_DIR', 'VF_DB_APPROVAL_DIR']) {
    const f = policyFixture(); f.env[key] = 'untrusted'; assert.equal(verifyT0051UiPolicy(commandFor('dispatch'), f.manifest, f), false)
  }
})

const mockSubject = '11111111-2222-4333-8444-555555555555'
const readQuery = () => ({ table: 'user_profiles', select: 'role,status', filter: 'user_id', method: 'GET', cardinality: 'maybeSingle', subject: mockSubject })
test('profile read contract agrees with SQL, generated Row and actual product guard (LF/CRLF)', () => {
  const root = path.resolve(import.meta.dirname, '../..')
  const contract = profileReadContract(root)
  assert.equal(contract.deployedSchema, 'UNKNOWN')
  assert.equal(contract.sources.length, 4)
  assertProfileRead(readQuery(), contract)
  assert.deepEqual(profileReadContract(root, p => fs.readFileSync(p, 'utf8').replaceAll('\r\n', '\n').replaceAll('\n', '\r\n')), contract)
  assert.throws(() => profileReadContract(root, p => fs.readFileSync(p, 'utf8').replace(".eq('user_id', user.id)", ".eq('id', user.id)")), { code: 'UI_PROFILE_SOURCE_MISMATCH' })
  assert.throws(() => profileReadContract(root, p => fs.readFileSync(p, 'utf8').replaceAll('user_id UUID PRIMARY KEY', 'id UUID PRIMARY KEY')), { code: 'UI_PROFILE_SOURCE_MISMATCH' })
})
test('wrong profile field/extra scope is blocked BEFORE contacting Supabase or consuming Auth', async () => {
  let requests = 0
  const client = { from() { requests++; throw Error('must not contact DB') } }
  const contract = profileReadContract()
  for (const alter of [q => { q.filter = 'id' }, q => { q.select = '*' }, q => { q.method = 'POST' },
    q => { q.table = 'auth.users' }, q => { q.or = 'user_id.neq.other' }, q => { q.subject = 'invalid' }]) {
    const query = readQuery(); alter(query)
    await assert.rejects(readUiProfile({ client, subject: mockSubject, query, contract, authorize: () => true }), { code: 'UI_PROFILE_QUERY_INVALID' })
  }
  await assert.rejects(readUiProfile({ client, subject: mockSubject, contract }), { code: 'UI_READ_NOT_AUTHORIZED' })
  assert.equal(requests, 0)
})
function profileClient(response, calls) {
  return { from(t) { calls.push(['from', t]); return { select(s) { calls.push(['select', s]); return { eq(k, v) {
    calls.push(['eq', k, v]); return { async maybeSingle() { calls.push(['maybeSingle']); return response } }
  } } } } } }
}
test('profile read uses product query, keeps role/status only, and captures safe HTTP/schema error diagnostics', async () => {
  const calls = [], contract = profileReadContract(), authorize = () => true
  const r = await readUiProfile({ client: profileClient({ status: 200, data: { role: 'admin', status: 'active', email: 'must-not-persist' } }, calls), subject: mockSubject, contract, authorize })
  assert.deepEqual(calls, [['from', 'user_profiles'], ['select', 'role,status'], ['eq', 'user_id', mockSubject], ['maybeSingle']])
  assert.deepEqual(r.profile, { role: 'admin', status: 'active' })
  const error = await readUiProfile({ client: profileClient({ status: 400, error: { code: '42703', message: 'private server text', details: mockSubject } }, []), subject: mockSubject, contract, authorize })
  assert.deepEqual(error, { stage: 'PROFILE_READ', httpStatus: 400, errorCode: '42703', result: 'BLOCKED', profile: null })
  assert.equal(JSON.stringify([r, error]).includes(mockSubject), false)
  assert.equal(JSON.stringify([r, error]).includes('private'), false)
})
for (const response of [{ status: 200, data: null }, { status: 200, data: { role: 'admin' } }, { status: 401, error: { code: 'unsafe code with sensitive data' } }, null])
  test('missing/error profile stays BLOCKED without synthetic success or retries: ' + JSON.stringify(response), async () => {
    const calls = []
    const r = await readUiProfile({ client: profileClient(response, calls), subject: mockSubject, contract: profileReadContract(), authorize: () => true })
    assert.equal(r.result, 'BLOCKED'); assert.equal(r.profile, null); assert.equal(calls.length, 4)
    assert.equal(r.errorCode, null)
  })
const gateNow = '2026-11-07T09:00:00Z'
function mockPreparation(sourceHead) {
  // Inspection fixtures only: these do not attest a real account, installed RPC or a live UI run.
  return { taskId: 'T-0051', sourceHead, observedAt: '2026-11-07T08:59:00Z', validUntil: '2026-11-07T09:10:00Z',
    account: { role: 'admin', status: 'active', evidenceSha256: 'a'.repeat(64), subjectSha256: 'b'.repeat(64) },
    prerequisites: Object.fromEntries(['accountDesignation', 'sessionIdentity', 'serverPermissions', 'existingFixtures', 'readonlyDependencies',
      'appBrowserRuntime', 'executorConnection', 'workspaceWriter', 'uiAcceptance', 'approvedReadScope', 'recoveryReview']
      .map(id => [id, { result: 'PASS', evidenceSha256: 'c'.repeat(64), taskId: 'T-0051', sourceHead, subjectSha256: 'b'.repeat(64) }])) }
}
function writerFixture() {
  const terms = uiProposal(fs.readFileSync(new URL('../../docs/VUDA.md', import.meta.url), 'utf8')).terms
  const s = { task: { task_id: 'T-0051', status: 'IN_PROGRESS', owner_id: terms.owner, run: { agent: 'codex', session_id: terms.actor, pid: 123, start_head: terms.sourceHead } }, head: terms.sourceHead,
    actor: terms.actor, worktree: terms.worktree, branch: 'feat/admin-restructure-20261019', pid: 123, processAlive: true, lockHeld: true,
    lock: { pid: 123, agent: 'codex', branch: 'feat/admin-restructure-20261019' }, lockPath: terms.worktree + '/.agent-lock',
    trackedClean: true, gitBusy: false, productInputsMatch: true }
  let operations = 0, starts = 0
  return { s, options: { terms, prepare: () => mockPreparation(terms.sourceHead), now: () => gateNow,
    authorize: () => true, startTask: async () => { starts++; return { ok: true, code: 0 } },
    inspect: () => s, operation: async guard => { await guard(); operations++; return 'MOCK_READY' } }, operations: () => operations, starts: () => starts }
}
test('failed official task/lock start cannot execute ANY preparation callback (PowerShell continuation regression)', async () => {
  const f = writerFixture()
  f.options.startTask = () => ({ ok: false, code: 64 })
  await assert.rejects(withUiWriter(f.options), { code: 'UI_TASK_START_FAILED' })
  assert.equal(f.operations(), 0)
  f.options.startTask = () => { throw Error('lock failed') }
  await assert.rejects(withUiWriter(f.options)); assert.equal(f.operations(), 0)
})
test('valid official owner/run lock reaches preparation once; revoked authority never starts', async () => {
  const f = writerFixture(); assert.equal(await withUiWriter(f.options), 'MOCK_READY'); assert.equal(f.operations(), 1)
  const r = writerFixture(); r.options.authorize = () => false
  await assert.rejects(withUiWriter(r.options), { code: 'UI_WRITER_NOT_AUTHORIZED' }); assert.equal(r.starts(), 0)
})
for (const key of ['lockHeld', 'pid', 'actor', 'head', 'trackedClean', 'gitBusy', 'productInputsMatch', 'lockPath', 'run'])
  test('unconfirmed worktree writer blocks callback: ' + key, async () => {
    const f = writerFixture()
    if (key === 'pid') f.s.lock.pid++
    else if (key === 'run') f.s.task.run.session_id = 'other'
    else if (key === 'gitBusy') f.s[key] = true
    else if (['actor', 'head', 'lockPath'].includes(key)) f.s[key] = 'other'
    else f.s[key] = false
    await assert.rejects(withUiWriter(f.options), { code: 'UI_WRITER_UNCONFIRMED' }); assert.equal(f.operations(), 0)
  })
test('lease loss during preparation blocks next mutation and does not release someone else\'s lock', async () => {
  const f = writerFixture(); let mutations = 0
  f.options.operation = async guard => { f.s.lockHeld = false; await guard(); mutations++ }
  await assert.rejects(withUiWriter(f.options), { code: 'UI_WRITER_UNCONFIRMED' }); assert.equal(mutations, 0)
})
test('same owner cannot silently replace the started run during a preparation callback', async () => {
  const f = writerFixture(); let mutations = 0
  f.options.operation = async guard => { f.s.task.run.run_seq = 99; await guard(); mutations++ }
  await assert.rejects(withUiWriter(f.options), { code: 'UI_WRITER_CHANGED' }); assert.equal(mutations, 0)
})

test('offline preparation reuses official ten checks; tooling presence cannot become live/UI acceptance', async () => {
  const r = await inspectUiPreparation()
  assert.equal(r.mode, 'OFFLINE_ONLY'); assert.equal(r.externalRequests, 0); assert.equal(r.stateWrites, 0)
  assert.equal(r.checks.length, 10); assert.ok(r.checks.every(c => c.result === 'NOT_RUN'))
  assert.equal(r.actualUi, 'NOT_RUN'); assert.equal(r.authority, 'PREPARED_NOT_AUTHORIZED')
  assert.equal(r.livePrerequisites.deployedProfileSchema, 'UNKNOWN')
  assert.equal(r.eligibility.status, 'BLOCKED'); assert.equal(r.eligibility.executionAuthorized, false)
  assert.ok(r.eligibility.blockers.includes('sessionIdentity'))
})

test('accepted historical user role blocks before task start, authorization callback or Auth consumption', async () => {
  const f = writerFixture(); let authorizationCalls = 0
  f.options.prepare = () => ({ ...mockPreparation(f.options.terms.sourceHead), account: readUiAccountEvidence() })
  f.options.authorize = () => { authorizationCalls++; return true }
  await assert.rejects(withUiWriter(f.options), { code: 'UI_PREREQUISITES_UNCONFIRMED' })
  assert.equal(f.starts(), 0); assert.equal(f.operations(), 0); assert.equal(authorizationCalls, 0)
})

test('accepted account evidence is hash-bound and missing/modified evidence cannot invent an admin', () => {
  const account = readUiAccountEvidence()
  assert.equal(account.role, 'user'); assert.equal(account.status, 'active'); assert.equal(account.currentSession, 'UNKNOWN')
  for (const read of [() => { throw Error('absent') }, () => Buffer.from('{"profile":{"profile":{"role":"admin"}}}')]) {
    assert.equal(readUiAccountEvidence(read).role, null)
  }
  assert.equal(JSON.stringify(account).includes(mockSubject), false)
})

test('configured admin and historical role alone do not establish designation, session, data or RPC eligibility', () => {
  const sourceHead = 'd'.repeat(40), r = mockPreparation(sourceHead)
  r.account = { role: 'admin', status: 'active' }; r.prerequisites = {}
  const g = assessUiEligibility(r, { sourceHead, now: gateNow })
  assert.equal(g.status, 'BLOCKED'); assert.ok(g.blockers.includes('accountEvidence'))
  assert.ok(g.blockers.includes('accountDesignation')); assert.ok(g.blockers.includes('existingFixtures'))
  assert.ok(g.blockers.includes('readonlyDependencies')); assert.ok(g.blockers.includes('serverPermissions'))
})

for (const kind of ['expired', 'future', 'timeMissing', 'sourceChanged', 'otherTask', 'unknownRole', 'suspended', 'subjectMissing', 'missingProof', 'rpcUnknown', 'fixtureFail', 'otherSubject', 'otherProofTask', 'oldProofSource'])
  test('MOCK integrated eligibility fails closed: ' + kind, () => {
    const sourceHead = 'd'.repeat(40), r = mockPreparation(sourceHead)
    if (kind === 'expired') r.validUntil = gateNow
    if (kind === 'future') r.observedAt = '2026-11-07T09:01:00Z'
    if (kind === 'timeMissing') r.validUntil = null
    if (kind === 'sourceChanged') r.sourceHead = 'e'.repeat(40)
    if (kind === 'otherTask') r.taskId = 'T-0020'
    if (kind === 'unknownRole') delete r.account.role
    if (kind === 'suspended') r.account.status = 'suspended'
    if (kind === 'subjectMissing') delete r.account.subjectSha256
    if (kind === 'missingProof') delete r.prerequisites.accountDesignation.evidenceSha256
    if (kind === 'rpcUnknown') r.prerequisites.readonlyDependencies.result = 'UNKNOWN'
    if (kind === 'fixtureFail') r.prerequisites.existingFixtures.result = 'FAIL'
    if (kind === 'otherSubject') r.prerequisites.sessionIdentity.subjectSha256 = 'f'.repeat(64)
    if (kind === 'otherProofTask') r.prerequisites.existingFixtures.taskId = 'T-0005'
    if (kind === 'oldProofSource') r.prerequisites.readonlyDependencies.sourceHead = 'f'.repeat(40)
    const g = assessUiEligibility(r, { sourceHead, now: gateNow })
    assert.equal(g.readyForApproval, false); assert.equal(g.executionAuthorized, false)
  })

test('MOCK complete eligibility cannot replace fresh authorization; dependency loss stops the next callback mutation', async () => {
  const f = writerFixture(), prep = mockPreparation(f.options.terms.sourceHead)
  const g = assessUiEligibility(prep, { sourceHead: f.options.terms.sourceHead, now: gateNow })
  assert.equal(g.readyForApproval, true); assert.equal(g.executionAuthorized, false)
  f.options.prepare = () => prep
  let mutations = 0
  f.options.operation = async guard => { prep.prerequisites.sessionIdentity.result = 'UNKNOWN'; await guard(); mutations++ }
  await assert.rejects(withUiWriter(f.options), { code: 'UI_PREREQUISITES_UNCONFIRMED' }); assert.equal(mutations, 0)
})

test('eligibility diagnostics survive existing atomic-store restart without identity or credentials', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ui-gate-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const diagnostic = assessUiEligibility({ account: readUiAccountEvidence() })
  createStore(dir).update(s => { s.uiEligibility = diagnostic })
  assert.deepEqual(createStore(dir).read().uiEligibility, diagnostic)
  assert.equal(JSON.stringify(diagnostic).includes('subjectSha256'), false)
})

test('sanitized profile error survives the existing atomic store restart without account/server secrets', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ui-diagnostic-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const r = await readUiProfile({ client: profileClient({ status: 400, error: { code: '42703', details: mockSubject } }, []),
    subject: mockSubject, authorize: () => true })
  createStore(dir).update(s => { s.uiReadDiagnostic = r })
  assert.deepEqual(createStore(dir).read().uiReadDiagnostic, r)
  assert.equal(fs.readFileSync(path.join(dir, 'state.json'), 'utf8').includes(mockSubject), false)
})

test('fresh recheck grant dispatches once, collects after restart and leaves both closed scopes unchanged', async t => {
  const f = await fixture(t, false, UI_RECHECK)
  const old = JSON.stringify({ dl0294: f.store.read().dl0294, ui: f.store.read()[STATE_KEY] })
  await f.create().activate(); await f.create().send(); const r = await f.create().collect()
  assert.equal(r.requestId, UI_RECHECK.requestId); assert.equal(r.ack, true); assert.equal(f.sends(), 1)
  assert.equal(r.verification.productAcceptance, 'UNVERIFIED')
  await assert.rejects(f.create().send(), { code: 'DUPLICATE_SEND_BLOCKED' })
  assert.equal(JSON.stringify({ dl0294: f.store.read().dl0294, ui: f.store.read()[STATE_KEY] }), old)
  await f.create().revoke(); await assert.rejects(f.create().collect())
})
test('fresh recheck cannot reuse an active previous UI grant, changed contract or completed task', async t => {
  for (const kind of ['oldActive', 'contract', 'completed']) {
    const f = await fixture(t, false, UI_RECHECK); await f.create().activate()
    if (kind === 'oldActive') f.store.update(s => { s[STATE_KEY].status = 'ACTIVE' })
    if (kind === 'contract') f.authority.decisionHash = 'changed'
    if (kind === 'completed') f.authority.tasks = [{ id: 'T-0051', state: 'COMPLETED' }]
    await assert.rejects(f.create().send()); assert.equal(f.sends(), 0)
  }
})
test('fresh recheck policy is exact, separately expired/revocable and cannot authorize the old command', () => {
  const f = policyFixture(UI_RECHECK)
  for (const a of ['activate', 'dispatch', 'collect', 'close']) assert.equal(verifyT0051UiPolicy(commandFor(a, UI_RECHECK), f.manifest, f), true)
  assert.equal(verifyT0051UiPolicy(commandFor('dispatch'), f.manifest, f), false)
  f.at = UI_RECHECK.expires; assert.equal(verifyT0051UiPolicy(commandFor('dispatch', UI_RECHECK), f.manifest, f), false)
  f.at = UI_RECHECK.approvedAt; f.manifest.enabled = false
  assert.equal(verifyT0051UiPolicy(commandFor('dispatch', UI_RECHECK), f.manifest, f), false)
})

test('writer contract agrees with real VFC start transition; display RUNNING cannot replace IN_PROGRESS', async () => {
  const official = officialWriterContract()
  assert.equal(official.activeState, 'IN_PROGRESS')
  assert.throws(() => officialWriterContract(p => fs.readFileSync(p, 'utf8').replace("history(t, 'READY', 'IN_PROGRESS', owner_id, session?.label)", "history(t, 'READY', 'RUNNING', owner_id, session?.label)")), { code: 'UI_OFFICIAL_WRITER_CONTRACT_CHANGED' })
  const f = writerFixture(); f.s.task.status = 'RUNNING'
  await assert.rejects(withUiWriter(f.options), { code: 'UI_WRITER_UNCONFIRMED' }); assert.equal(f.operations(), 0)
})
function seedFirstResult(f, { refresh = 0 } = {}) {
  f.store.update(s => {
    s[UI_RECHECK.stateKey].reservations.push({ requestId: UI_RECHECK.requestId })
    s.commands.push({ id: UI_RECHECK.requestId, sendAttempts: 1, verification: { responseFormat: 'PASS' }, observation: { result: { value: {
      request_id: UI_RECHECK.requestId, lead_uuid: ROOT_THREAD, status: 'RESULT', facts: [{ task_id: 'T-0051', run_seq: 3 }],
      auth_counts_this_request: { refresh, db_reads: 0, auth_or_profile_reads: 0 } } } } })
  })
}
test('MOCK second fixed message shares the original grant/deadline/cap and preserves the first result', async t => {
  const f = await fixture(t, false, UI_RECHECK_FOLLOWUP); await f.create().activate(); seedFirstResult(f)
  const first = JSON.stringify(f.store.read().commands[0])
  await f.create().send(); const r = await f.create().collect()
  assert.equal(r.messagesUsed, 2); assert.equal(r.expires, UI_RECHECK.expires); assert.equal(r.requestId, UI_RECHECK_FOLLOWUP.requestId)
  assert.equal(JSON.stringify(f.store.read().commands[0]), first)
  await assert.rejects(f.create().send(), { code: 'DUPLICATE_SEND_BLOCKED' }); assert.equal(f.sends(), 1)
})
test('MOCK continuation never sends without a confirmed unused Auth/DB result or after original expiry', async t => {
  for (const kind of ['missing', 'usedAuth', 'expired', 'newRun']) {
    const f = await fixture(t, false, UI_RECHECK_FOLLOWUP); await f.create().activate()
    if (kind !== 'missing') seedFirstResult(f, { refresh: kind === 'usedAuth' ? 1 : 0 })
    if (kind === 'expired') f.setTime(UI_RECHECK.expires)
    if (kind === 'newRun') f.authority.tasks = [{ id: 'T-0051', state: 'REVIEW', run: { run_seq: 4 } }]
    await assert.rejects(f.create().send()); assert.equal(f.sends(), 0)
  }
})
test('continue policy requires the exact reviewed followup identity and hash, never a general send permission', () => {
  const f = policyFixture(UI_RECHECK)
  assert.equal(verifyT0051UiPolicy(commandFor('continue', UI_RECHECK), f.manifest, f), false)
  f.manifest.followup = { requestId: UI_RECHECK_FOLLOWUP.requestId, messageHash: UI_RECHECK_FOLLOWUP.messageHash }
  assert.equal(verifyT0051UiPolicy(commandFor('continue', UI_RECHECK), f.manifest, f), true)
  f.manifest.followup.messageHash = '0'.repeat(64)
  assert.equal(verifyT0051UiPolicy(commandFor('continue', UI_RECHECK), f.manifest, f), false)
})
