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
import { uiProposal, assertUiCoordination, UI_PROFILE } from './t0051-ui.mjs'
import { ROOT_THREAD, REQUEST_ID, DIGEST, APPROVED_AT, EXPIRES, SCOPE, STATE_KEY, PIN_FILES, commandFor, verifyT0051UiPolicy } from '../../agents/scripts/vuda-t0051-ui-policy.mjs'

async function fixture(t, uncertain = false) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vuda-ui-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const store = createStore(dir), old = { status: 'REVOKED', digest: 'closed-original', revokedAt: '2026-11-07T06:30:00Z' }
  store.update(s => { s.dl0294 = old; s.workPackages = [{ delegation: { status: 'ACTIVE', digest: 'V1' }, executionDelegation: { status: 'PENDING', digest: 'V2' } }] })
  const proposal = uiProposal(fs.readFileSync(new URL('../../docs/VUDA.md', import.meta.url), 'utf8'))
  const authority = { ...proposal, decisionHash: 'DL0294-and-HOLD0295', taskContracts: { 'T-0051': 'existing-contract' }, tasks: [] }
  const binding = { session: ROOT_THREAD, contract: 'exact-existing-IDE-root', codeHome: 'D:/cx' }
  let at = '2026-11-07T07:20:00Z', sends = 0
  const now = () => at
  const transport = await createCodexTransport({ controlRoot: 'D:/workspace/Vocaflow-AI-Control', repoRoot: dir, executable: 'MOCK', store, now,
    binding: { inspect: () => binding }, targetConfig: { sessionId: ROOT_THREAD }, rootApprovalScope: SCOPE,
    authorizeRoot: (s, c, time, opts) => assertUiCoordination(s, c, time, authority, binding, opts),
    rpcFactory: () => ({ initialize: async () => {}, close() {}, request: async () => ({ data: [] }) }),
    run: (_exe, args) => { sends++; assert.deepEqual(args, ['queue', '--thread', ROOT_THREAD, '--message', proposal.message]); if (uncertain) throw Error('MOCK timeout'); return `Queued message aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee for thread ${ROOT_THREAD}` } })
  transport.observe = async c => correlateHistory(c, c.sentAt ? [
    { turnId: 'turn', ordinal: 1, item: { id: 'u', type: 'userMessage', content: [{ type: 'text', text: c.message }] } },
    { turnId: 'turn', ordinal: 2, item: { id: 'a', type: 'agentMessage', text: JSON.stringify({ request_id: REQUEST_ID, lead_uuid: ROOT_THREAD, status: 'ACK' }) } },
    { turnId: 'turn', ordinal: 3, item: { id: 'r', type: 'agentMessage', text: JSON.stringify({ request_id: REQUEST_ID, lead_uuid: ROOT_THREAD, status: 'RESULT', summary: 'MOCK UI remains NOT_RUN; Auth unavailable', facts: [{ task_id: 'T-0051', status: 'REVIEW' }], unknown: ['No actual UI acceptance'] }, null, 2) } },
  ] : [], 'MOCK')
  const create = () => createRootContinuation({ store, transport, now, authority: () => authority, profile: UI_PROFILE })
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
function policyFixture() {
  const manifest = { enabled: true, root: ROOT_THREAD, digest: DIGEST, approvedAt: APPROVED_AT, expires: EXPIRES,
    independentReview: { passed: true }, securityRegression: { passed: true }, files: PIN_FILES.map(file => ({ file, sha256: messageDigest('reviewed') })) }
  const io = { existsSync: () => true, realpathSync: f => f, lstatSync: () => ({ isSymbolicLink: () => false }), readFileSync: () => Buffer.from('reviewed') }
  return { manifest, io, env: {}, at: '2026-11-07T07:20:00Z' }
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
