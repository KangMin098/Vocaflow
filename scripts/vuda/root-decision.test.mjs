// scripts/vuda/root-decision.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createStore } from './store.mjs'
import { createCodexTransport } from './codex.mjs'
import { createRootContinuation } from './dl0294.mjs'
import { correlateHistory, messageDigest } from './history.mjs'
import { rootDecisionProposal, assertRootDecision, assertRootDecisionReceipt, decisionStore, verifyReconnectedIdeIdentity } from './root-decision.mjs'
import { ROOT_DECISION as P, ROOT_RESUME, ROOT_RECONNECT, ROOT_THREAD, commandFor, verifyRootDecisionPolicy } from '../../agents/scripts/vuda-root-decision-policy.mjs'
const binding = { contract: 'ee68e27ef785b1439cb1ce8001f8b6ea5e1edd1eb173d7197fa5f5ebb5252804', session: ROOT_THREAD, codeHome: 'D:/cx' }
const proposal = (profile = P) => rootDecisionProposal(fs.readFileSync(new URL('../../docs/VUDA.md', import.meta.url), 'utf8'), profile)
async function fixture(t, uncertain = false, profile = P) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'root-decision-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const base = createStore(dir)
  base.update(s => { s.dl0294 = { status: 'REVOKED' }; s.t0051UiRecheck = { status: 'REVOKED' }; s.usage = [{ reserved: 1 }]; s.workPackages = [{ delegation: { status: 'ACTIVE' }, executionDelegation: { status: 'PENDING' } }] })
  const store = decisionStore(base, () => {}, profile), authority = { ...proposal(profile), decisionHash: 'mock-canon', taskContracts: { 'T-0001': 'fixed' }, tasks: [] }
  const b = structuredClone(binding)
  if (profile.bindingContract) b.contract = profile.bindingContract
  let at = profile === ROOT_RECONNECT ? '2026-11-07T16:00:00Z' : profile === ROOT_RESUME ? '2026-11-07T15:00:00Z' : '2026-11-07T09:00:00Z', sends = 0
  const now = () => at
  const transport = await createCodexTransport({ controlRoot: 'D:/workspace/Vocaflow-AI-Control', repoRoot: dir, executable: 'MOCK', store, now,
    binding: { inspect: () => b }, targetConfig: { sessionId: ROOT_THREAD }, rootApprovalScope: profile.scope,
    authorizeRoot: (s, c, time, opts) => assertRootDecision(s, c, time, authority, b, opts, profile),
    rpcFactory: () => ({ initialize: async () => {}, close() {}, request: async () => ({ data: [] }) }),
    run: (_exe, args) => { sends++; assert.deepEqual(args, ['queue', '--thread', ROOT_THREAD, '--message', authority.message]); if (uncertain) throw Error('MOCK timeout'); return `Queued message aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee for thread ${ROOT_THREAD}` } })
  transport.observe = async c => correlateHistory(c, c.sentAt ? [
    { turnId: 'turn', ordinal: 1, item: { id: 'u', type: 'userMessage', content: [{ type: 'text', text: c.message }] } },
    { turnId: 'turn', ordinal: 2, item: { id: 'ack', type: 'agentMessage', text: JSON.stringify({ request_id: c.id, lead_uuid: ROOT_THREAD, status: 'ACK' }) } },
    { turnId: 'turn', ordinal: 3, item: { id: 'result', type: 'agentMessage', text: JSON.stringify({ request_id: c.id, lead_uuid: ROOT_THREAD, status: 'RESULT', summary: 'MOCK NONE', facts: [], unknown: ['Product execution not authorized'] }) } },
  ] : [])
  const create = (extra = {}) => createRootContinuation({ store, transport, now, authority: () => authority, ...extra,
    profile: { ...profile, approvalScope: profile.scope, authorize: (s, c, time, a, b, opts) => assertRootDecision(s, c, time, a, b, opts, profile) } })
  return { store, base, authority, binding: b, create, sends: () => sends, setTime: value => { at = value } }
}
test('fixed approved proposal remains exact without depending on future live VFC state', () => {
  assert.equal(proposal().terms.limits.rootMessages, 1)
  assert.equal(proposal().terms.requestId, P.requestId)
  assert.throws(() => rootDecisionProposal(fs.readFileSync(new URL('../../docs/VUDA.md', import.meta.url), 'utf8').replace('This is one decision request', 'Start product execution')), { code: 'ROOT_DECISION_PROPOSAL_CHANGED' })
})
test('MOCK one exact Root decision survives restart and collects ACK/RESULT without product acceptance', async t => {
  const f = await fixture(t); const old = JSON.stringify(f.base.read())
  await f.create().activate(); await f.create().send()
  const r = await f.create().collect()
  assert.equal(r.received, true); assert.equal(r.ack, true); assert.equal(r.state, 'ANSWERED_UNVERIFIED'); assert.equal(r.messagesUsed, 1)
  assert.equal(r.verification.productAcceptance, 'UNVERIFIED'); assert.equal(f.sends(), 1)
  await assert.rejects(f.create().send(), { code: 'DUPLICATE_SEND_BLOCKED' })
  await f.create().revoke(); await assert.rejects(f.create().collect())
  const s = f.base.read(); delete s[P.stateKey]; s.commands = []
  assert.equal(JSON.stringify(s), old)
})
test('MOCK uncertain send cannot repeat after restart and consumes the one-message reservation', async t => {
  const f = await fixture(t, true); await f.create().activate()
  assert.equal((await f.create().send()).state, 'UNKNOWN'); assert.equal(f.sends(), 1)
  await assert.rejects(f.create().send(), { code: 'DUPLICATE_SEND_BLOCKED' })
  assert.equal((await f.create().collect()).messagesUsed, 1)
})

test('MOCK no-work Root RESULT automatically continues local preparation after preserving the response', async t => {
  const f = await fixture(t, false, ROOT_RESUME)
  await f.create().activate(); await f.create().send()
  let prepared = 0
  const r = await f.create({ nextActionPlanner: async ({ sourceCommand }) => {
    prepared++
    assert.equal(sourceCommand.state, 'ANSWERED_UNVERIFIED')
    assert.equal(f.base.read().commands[0].observation.result.value.summary, 'MOCK NONE')
    return { state: 'SAFE_IDLE', readOnly: true, candidate: { goalId: 'R0-CORE-JOURNEY' }, sentMessages: 0 }
  } }).collect()
  assert.equal(prepared, 1); assert.equal(r.nextAction.candidate.goalId, 'R0-CORE-JOURNEY')
  assert.equal(r.state, 'ANSWERED_UNVERIFIED'); assert.equal(f.sends(), 1)
  assert.equal(f.base.read().commands[0].nextAction, undefined)
})
for (const kind of ['expiry', 'beforeApproval', 'revoked', 'binding', 'contract', 'canon', 'legacy', 'secondReservation'])
  test('MOCK scope mismatch prevents real queue invocation: ' + kind, async t => {
    const f = await fixture(t); await f.create().activate()
    if (kind === 'expiry') f.setTime(P.expires)
    if (kind === 'beforeApproval') f.setTime('2026-11-07T08:00:00Z')
    if (kind === 'revoked') await f.create().revoke()
    if (kind === 'binding') f.binding.contract = 'changed'
    if (kind === 'contract') f.authority.taskContracts['T-0001'] = 'changed'
    if (kind === 'canon') f.authority.decisionHash = 'changed'
    if (kind === 'legacy') f.base.update(s => { s.dl0294.status = 'ACTIVE' })
    if (kind === 'secondReservation') f.base.update(s => { s[P.stateKey].reservations.push({}) })
    await assert.rejects(f.create().send()); assert.equal(f.sends(), 0)
  })
test('request-only transaction rejects unrelated approval/budget changes and leaves original state intact', async t => {
  const f = await fixture(t), old = JSON.stringify(f.base.read())
  assert.throws(() => f.store.update(s => { s.usage = []; s[P.stateKey] = { status: 'ACTIVE' } }), { code: 'ROOT_DECISION_UNRELATED_WRITE' })
  assert.equal(JSON.stringify(f.base.read()), old)
  const guarded = decisionStore(f.base, () => { throw Error('MOCK revoked code policy') })
  assert.throws(() => guarded.read()); assert.throws(() => guarded.update(() => {}))
})
test('MOCK receipt rejects changed binding, grant, command or TASK contract before observation; task progress itself is permitted', async t => {
  const f = await fixture(t); await f.create().activate(); await f.create().send()
  const s = f.base.read(), command = s.commands[0], at = '2026-11-07T09:01:00Z'
  assertRootDecisionReceipt(s, command, at, f.binding, f.authority.taskContracts)
  for (const kind of ['binding', 'grantBinding', 'commandBinding', 'taskContract', 'message', 'target', 'expiry', 'revoked']) {
    const state = structuredClone(s), c = state.commands[0], b = structuredClone(f.binding), contracts = structuredClone(f.authority.taskContracts)
    if (kind === 'binding') b.contract = 'changed'
    if (kind === 'grantBinding') state[P.stateKey].bindingContract = 'changed'
    if (kind === 'commandBinding') c.bindingContract = 'changed'
    if (kind === 'taskContract') contracts['T-0001'] = 'changed'
    if (kind === 'message') c.message = 'start product work'
    if (kind === 'target') c.target = 'another-session'
    if (kind === 'revoked') state[P.stateKey].status = 'REVOKED'
    assert.throws(() => assertRootDecisionReceipt(state, c, kind === 'expiry' ? P.expires : at, b, contracts))
  }
})
function policyFixture(profile = P) {
  const manifest = { enabled: true, root: ROOT_THREAD, requestId: profile.requestId, digest: profile.digest, scope: profile.scope,
    approvedAt: profile.approvedAt, expires: profile.expires, independentReview: { passed: true }, securityRegression: { passed: true },
    files: profile.pinFiles.map(file => ({ file, sha256: messageDigest('MOCK audited') })) }
  const io = { existsSync: () => true, realpathSync: f => f, lstatSync: () => ({ isSymbolicLink: () => false }), readFileSync: () => Buffer.from('MOCK audited') }
  return { manifest, io, env: {}, at: new Date(Date.parse(profile.approvedAt) + 60000).toISOString(), profile }
}

test('approved reconnected IDE identity requires exact host lineage, VFC history and both persisted thread identities', () => {
  const args = { ownerId: 'independent-review', sessionId: ROOT_THREAD, codeHome: 'D:/cx',
    process: { pid: 16980, parentPid: 4232, createdAt: '/Date(1794062855045)/', codex: true,
      executable: 'C:/Users/kille/.vscode/extensions/openai.chatgpt-26.1007.21434-win32-x64/bin/windows-x86_64/codex.exe', args: ['app-server'] },
    session: { pid: 16980, session_id: ROOT_THREAD, bound_at: '2026-11-07T15:40:31.428Z' },
    record: { session_history: [{ pid: 2376, session_id: ROOT_THREAD, unbound_at: '2026-11-07T15:40:31.428Z' }] } }
  const metadata = id => ({ id, cwd: 'D:/workspace/Vocaflow-main-serving', cli_version: '0.162.0-alpha.17.2', history_mode: 'paginated', archived: 0,
    source: id === ROOT_THREAD ? 'vscode' : JSON.stringify({ subagent: { thread_spawn: { parent_thread_id: ROOT_THREAD, depth: 1 } } }) })
  assert.equal(verifyReconnectedIdeIdentity(args, metadata).profile, 'APPROVED_RECONNECTED_IDE_ROOT_20261108')
  for (const change of [a => { a.process.pid = 2376 }, a => { a.process.parentPid = 999 }, a => { a.process.createdAt = 'reused' },
    a => { a.session.bound_at = 'changed' }, a => { a.session.session_id = 'wrong' }, a => { a.record.session_history = [] },
    a => { a.codeHome = 'C:/elsewhere' }, a => { a.process.args.push('proxy') }, a => { a.ownerId = 'learning-map' }]) {
    const a = structuredClone(args); change(a); assert.throws(() => verifyReconnectedIdeIdentity(a, metadata), { code: 'IDE_IDENTITY_MISMATCH' })
  }
  for (const key of ['cwd', 'cli_version', 'history_mode', 'source']) assert.throws(() => verifyReconnectedIdeIdentity(args, id => ({ ...metadata(id), [key]: 'wrong' })))
})

test('MOCK fresh reconnect grant is isolated, one-shot and cannot reuse revoked grants or legacy binding', async t => {
  const f = await fixture(t, false, ROOT_RECONNECT)
  assert.equal(proposal(ROOT_RECONNECT).terms.messageSha256, ROOT_RECONNECT.messageHash)
  await f.create().activate(); await f.create().send(); const result = await f.create().collect()
  assert.equal(result.messagesUsed, 1); assert.equal(result.ack, true); assert.equal(result.state, 'ANSWERED_UNVERIFIED')
  await assert.rejects(f.create().send(), { code: 'DUPLICATE_SEND_BLOCKED' })
  const s = f.base.read(); const c = s.commands[0]
  assert.throws(() => assertRootDecisionReceipt(s, c, '2026-11-07T16:00:00Z', binding, f.authority.taskContracts, ROOT_RECONNECT), { code: 'ROOT_DECISION_BINDING_CHANGED' })
  await f.create().revoke(); await assert.rejects(f.create().collect()); assert.equal(f.sends(), 1)
  const p = policyFixture(ROOT_RECONNECT)
  for (const action of ['activate', 'dispatch', 'collect', 'close']) assert.equal(verifyRootDecisionPolicy(commandFor(action, ROOT_RECONNECT), p.manifest, p), true)
  assert.equal(verifyRootDecisionPolicy(commandFor('dispatch', ROOT_RECONNECT), policyFixture(ROOT_RESUME).manifest, p), false)
  assert.equal(verifyRootDecisionPolicy(commandFor('dispatch', ROOT_RECONNECT) + '; echo changed', p.manifest, p), false)
  for (const name of ['NODE_OPTIONS', 'NODE_PATH', 'NODE_V8_COVERAGE']) assert.equal(verifyRootDecisionPolicy(commandFor('dispatch', ROOT_RECONNECT), p.manifest, { ...p, env: { [name]: 'unsafe' } }), false)
})

test('MOCK approved resume uses only its fresh grant, collects once and leaves legacy scope unchanged', async t => {
  const f = await fixture(t, false, ROOT_RESUME), before = JSON.stringify(f.base.read())
  assert.equal(proposal(ROOT_RESUME).terms.messageSha256, ROOT_RESUME.messageHash)
  await f.create().activate(); await f.create().send()
  const result = await f.create().collect()
  assert.equal(result.requestId, ROOT_RESUME.requestId); assert.equal(result.ack, true)
  assert.equal(result.state, 'ANSWERED_UNVERIFIED'); assert.equal(result.messagesUsed, 1)
  await assert.rejects(f.create().send(), { code: 'DUPLICATE_SEND_BLOCKED' })
  assert.throws(() => f.store.update(s => { s.dl0294.status = 'ACTIVE' }), { code: 'ROOT_DECISION_UNRELATED_WRITE' })
  f.setTime(ROOT_RESUME.expires); await assert.rejects(f.create().collect())
  await f.create().revoke()
  const state = f.base.read(); delete state[ROOT_RESUME.stateKey]; state.commands = []
  assert.equal(JSON.stringify(state), before); assert.equal(f.sends(), 1)
})

test('resume policy cannot reuse legacy manifest, extra shell, widened profile or inherited Node writes', () => {
  const f = policyFixture(ROOT_RESUME)
  for (const action of ['activate', 'dispatch', 'collect', 'close']) assert.equal(verifyRootDecisionPolicy(commandFor(action, ROOT_RESUME), f.manifest, f), true)
  assert.equal(verifyRootDecisionPolicy(commandFor('dispatch', ROOT_RESUME), policyFixture().manifest, f), false)
  assert.equal(verifyRootDecisionPolicy(commandFor('dispatch', ROOT_RESUME) + '; echo changed', f.manifest, f), false)
  assert.equal(verifyRootDecisionPolicy(commandFor('dispatch', ROOT_RESUME), f.manifest, { ...f, profile: { ...ROOT_RESUME } }), false)
  for (const key of ['NODE_OPTIONS', 'NODE_PATH', 'NODE_V8_COVERAGE', 'NODE_REDIRECT_WARNINGS', 'NODE_COMPILE_CACHE']) {
    assert.equal(verifyRootDecisionPolicy(commandFor('dispatch', ROOT_RESUME), f.manifest, { ...f, env: { [key]: 'untrusted' } }), false)
  }
  assert.equal(verifyRootDecisionPolicy(commandFor('dispatch', ROOT_RESUME), f.manifest, { ...f, at: ROOT_RESUME.expires }), false)
})
test('exact single-request policy accepts four operations and rejects added args, commands and other paths', () => {
  const f = policyFixture()
  for (const a of ['activate', 'dispatch', 'collect', 'close']) assert.equal(verifyRootDecisionPolicy(commandFor(a), f.manifest, f), true)
  for (const command of [commandFor('dispatch') + '; echo x', commandFor('dispatch') + ' extra', commandFor('dispatch').replace('root-decision', 'dl0294'),
    commandFor('dispatch').replace('state.json', 'other.json'), commandFor('dispatch').replace('--disable-warning', '--import=x --disable-warning')])
    assert.equal(verifyRootDecisionPolicy(command, f.manifest, f), false)
})
test('new policy fails closed on expiry, review/hash/path/junction/environment changes and cannot use old grants', () => {
  for (const change of [f => { f.at = P.expires }, f => { f.manifest.enabled = false }, f => { f.manifest.requestId = 'old' },
    f => { f.manifest.independentReview.passed = false }, f => { f.manifest.securityRegression.passed = false },
    f => { f.manifest.files.pop() }, f => { f.manifest.files[0].sha256 = '0'.repeat(64) },
    f => { f.io.realpathSync = () => 'D:/alias' }, f => { f.io.lstatSync = () => ({ isSymbolicLink: () => true }) }]) {
    const f = policyFixture(); change(f); assert.equal(verifyRootDecisionPolicy(commandFor('dispatch'), f.manifest, f), false)
  }
  for (const name of ['NODE_OPTIONS', 'NODE_PATH', 'VUDA_STATE_DIR', 'VF_DB_APPROVAL_DIR', 'GIT_DIR']) {
    const f = policyFixture(); f.env[name] = 'untrusted'; assert.equal(verifyRootDecisionPolicy(commandFor('dispatch'), f.manifest, f), false)
  }
})
