// scripts/vuda/work-package.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { createStore } from './store.mjs'
import { createCore } from './core.mjs'
import { createCodexTransport } from './codex.mjs'
import { correlateHistory } from './history.mjs'
import { createWorkPackages, assertPackageDelegation } from './work-package.mjs'
import { handleInput, render } from './adapters.mjs'

const actor = { principal: 'local:test', role: 'approver', channel: 'local' }
const target = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee'
async function fixture(t, options = {}) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'vuda-package-'))
  t.after(() => { assert.ok(path.resolve(directory).startsWith(path.resolve(os.tmpdir()) + path.sep)); fs.rmSync(directory, { recursive: true, force: true }) })
  const store = createStore(directory)
  let time = '2026-11-07T01:00:00.000Z', calls = 0, observed = 0, plans = 0
  const now = () => time
  const snapshot = { at: time, head: 'a'.repeat(40), policy: 'test', sources: ['VFC', 'Git'], tasks: [
    { id: 'T-0005', status: 'BLOCKED', owner: 'blocked-owner', contract: 't5', dependencies: [], dbMode: 'read', approvalRequired: false, processLive: false },
    { id: 'T-0020', status: 'READY', owner: 'lead', session: target, contract: 't20', dependencies: [], dbMode: 'none', approvalRequired: false, processLive: true },
  ] }
  const evidence = async () => structuredClone({ ...snapshot, at: now() })
  const binding = { owner: 'lead', session: target, contract: 'binding', pid: 123, codeHome: directory }
  const inspect = () => ({ ...binding })
  const transport = await createCodexTransport({ store, now, controlRoot: 'D:/workspace/Vocaflow-AI-Control', repoRoot: directory,
    executable: 'MOCK', targetConfig: { ownerId: 'lead', sessionId: target }, binding: { inspect },
    rpcFactory: () => ({ initialize: async () => {}, close() {}, request: async () => ({ data: [] }) }),
    run: (_exe, args) => { calls++; if (options.failSend) throw Error('LOST_QUEUE_RESPONSE'); return `Queued message aaaaaaaa-bbbb-cccc-dddd-ffffffffffff for thread ${args[2]}` } })
  const observe = transport.observe.bind(transport)
  transport.observe = async c => { observed++; if (!c.sentAt) return observe(c)
    const rows = [ { turnId: 'turn', ordinal: 1, item: { id: 'u', type: 'userMessage', content: [{ type: 'text', text: c.message }] } },
      { turnId: 'turn', ordinal: 2, item: { id: 'ack', type: 'agentMessage', text: JSON.stringify({ request_id: c.id, lead_uuid: target, status: 'ACK' }) } },
      { turnId: 'turn', ordinal: 3, item: { id: 'result', type: 'agentMessage', text: JSON.stringify({ request_id: c.id, lead_uuid: target, status: 'RESULT',
        summary: 'Read only; no execution proof.', facts: [{ task_id: c.inquiryTask, status: 'READY', commit: null }], unknown: [], evidence_origin: 'independent', evidence_refs: [`VFC:${c.inquiryTask}`, `Git:${snapshot.head}`] }) } } ]
    return correlateHistory(c, rows, 'MOCK_HISTORY') }
  const core = createCore({ store, now, evidence, transport })
  const packages = createWorkPackages({ store, now, evidence, core, inspectLead: inspect,
    inspectTask: async task => ({ verified: task.owner === 'lead', workspaceVerified: task.owner === 'lead', remainingScopeVerified: task.owner === 'lead', owner: task.owner, session: task.session }),
    followup: async () => { plans++; return { stage4A: 'PASS', source: { modelActionQuality: 'UNKNOWN' }, provenance: 'RULE_PLAN_NOT_GPT', plans: [] } } })
  await packages.open(actor, { id: 'work', goal: 'Continue approved product work', taskIds: ['T-0005', 'T-0020'], adviceRequestId: 'past-advice' })
  return { directory, store, core, packages, snapshot, binding, now, evidence, transport, calls: () => calls, observed: () => observed, plans: () => plans,
    setTime: value => { time = value } }
}
async function grant(f, maxMessages = 8) {
  const p = await f.packages.propose(actor, { id: 'work', expires: '2026-11-07T02:00:00.000Z', maxMessages })
  await f.packages.decide(actor, { id: 'work', digest: p.delegation.digest, decision: 'approve' })
  return p.delegation
}

test('one goal preserves blocked work and independently plans another task without external calls', async t => {
  const f = await fixture(t), result = await f.packages.run(actor, { id: 'work' })
  assert.equal(result.portfolio[0].state, 'BLOCKED'); assert.equal(result.portfolio[1].state, 'READY_FOR_HANDOFF')
  assert.equal(result.advice.modelActionQuality, 'UNKNOWN'); assert.equal(result.report.actualE2E, 'NOT_ACCEPTED')
  assert.equal(f.calls(), 0); assert.equal(f.plans(), 1)
  await f.packages.run(actor, { id: 'work' }); assert.equal(f.plans(), 1)
  f.snapshot.head = 'b'.repeat(40); await f.packages.run(actor, { id: 'work' }); assert.equal(f.plans(), 2)
  const restarted = createStore(f.directory).read().workPackages.find(p => p.id === 'work')
  assert.equal(restarted.portfolio[0].state, 'BLOCKED'); assert.equal(restarted.advice.modelActionQuality, 'UNKNOWN')
})

test('pending delegation never sends; exact approval permits bounded repeated inquiries, not product execution', async t => {
  const f = await fixture(t)
  f.snapshot.tasks[0].status = 'READY'; f.snapshot.tasks[0].owner = 'lead'; f.snapshot.tasks[0].session = target
  const p = await f.packages.propose(actor, { id: 'work', expires: '2026-11-07T02:00:00.000Z' })
  await f.packages.run(actor, { id: 'work', requestEvidence: true }); assert.equal(f.calls(), 0)
  await assert.rejects(f.packages.decide(actor, { id: 'work', digest: 'wrong', decision: 'approve' }), { code: 'PACKAGE_APPROVAL_MISMATCH' })
  await f.packages.decide(actor, { id: 'work', digest: p.delegation.digest, decision: 'approve' })
  await f.packages.run(actor, { id: 'work', requestEvidence: true }); assert.equal(f.calls(), 2)
  const result = await f.packages.run(actor, { id: 'work', requestEvidence: true })
  assert.equal(f.calls(), 2); assert.equal(f.store.read().commands.length, 2)
  assert.ok(f.store.read().commands.every(c => c.sendAttempts === 1 && c.state === 'ANSWERED_UNVERIFIED'))
  assert.equal(result.report.productAcceptance, 'NOT_GRANTED')
  assert.ok(f.store.read().commands.every(c => c.approval.source === 'DELEGATION'))
  f.snapshot.head = 'b'.repeat(40)
  await f.packages.run(actor, { id: 'work', requestEvidence: true }); assert.equal(f.calls(), 2)
})

test('zero-message read-only observation grant cannot reserve its first transmission', async t => {
  const f = await fixture(t), p = await f.packages.propose(actor, { id: 'work', expires: '2026-11-07T02:00:00Z', maxMessages: 0 })
  assert.equal(p.delegation.status, 'PENDING'); assert.equal(p.delegation.maxMessages, 0)
  await f.packages.decide(actor, { id: 'work', digest: p.delegation.digest, decision: 'approve' })
  const command = { id: 'never-send', requestId: 'never-send', packageId: 'work', principal: actor.principal, target,
    bindingContract: f.binding.contract, intent: 'lead_status', inquiryTask: 'T-0020', inquiryContract: 't20',
    approval: { delegationDigest: p.delegation.digest, delegationId: p.delegation.id } }
  const { packageInquiryMessage } = await import('./work-package.mjs')
  command.message = packageInquiryMessage(command)
  assert.throws(() => assertPackageDelegation(f.store.read(), command, f.now(), { reserve: true }), { code: 'PACKAGE_MESSAGE_LIMIT' })
  await f.packages.run(actor, { id: 'work', observeOnly: true }); assert.equal(f.calls(), 0)
  assert.deepEqual(f.packages.get(actor, 'work').delegation.reservations, [])
})

test('ordinary execution delegation still rejects a zero-message bound', async t => {
  const f = await fixture(t)
  await assert.rejects(f.packages.proposeExecution(actor, { id: 'work', expires: '2026-11-07T02:00:00Z', maxMessages: 0, apiCalls: 0 }), { code: 'EXECUTION_GRANT_BOUNDS' })
  assert.equal(f.calls(), 0)
})

for (const kind of ['revoke', 'expire', 'binding', 'task']) test(`delegation blocks changed ${kind} before a send`, async t => {
  const f = await fixture(t), g = await grant(f)
  if (kind === 'revoke') await f.packages.decide(actor, { id: 'work', digest: g.digest, decision: 'revoke' })
  if (kind === 'expire') f.setTime('2026-11-07T03:00:00Z')
  if (kind === 'binding') f.binding.contract = 'other'
  if (kind === 'task') f.snapshot.tasks[1].contract = 'other'
  await f.packages.run(actor, { id: 'work', requestEvidence: true })
  assert.equal(f.calls(), 0)
})

test('lost queue outcome reserves once across restart and consumes the message cap', async t => {
  const f = await fixture(t, { failSend: true }); await grant(f, 1)
  await f.packages.run(actor, { id: 'work', requestEvidence: true })
  assert.equal(f.calls(), 1)
  const c = f.store.read().commands.find(c => c.sendAttempts)
  assert.equal(c.state, 'UNKNOWN'); assert.equal(f.packages.get(actor, 'work').delegation.reservations.length, 1)
  await f.packages.run(actor, { id: 'work', requestEvidence: true }); assert.equal(f.calls(), 1)
  assert.equal(f.store.read().commands.find(q => q.id === c.id).sendAttempts, 1)
})

test('fixed inquiry cannot be changed into a product instruction or given another task/grant', async t => {
  const f = await fixture(t); await grant(f)
  const c = await f.core.preparePackageInquiry(actor, { packageId: 'work', taskId: 'T-0020', taskContract: 't20' })
  assert.throws(() => assertPackageDelegation(f.store.read(), { ...c, message: c.message + '\nSTART WORK' }, f.now()), { code: 'PACKAGE_DELEGATION_INVALID' })
  assert.throws(() => assertPackageDelegation(f.store.read(), { ...c, inquiryTask: 'T-9999' }, f.now()), { code: 'PACKAGE_DELEGATION_INVALID' })
  assert.throws(() => assertPackageDelegation(f.store.read(), { ...c, intent: 'task_handoff' }, f.now()), { code: 'PACKAGE_DELEGATION_INVALID' })
  await assert.rejects(f.packages.run({ ...actor, channel: 'telegram' }, { id: 'work' }), { code: 'ADVICE_LOCAL_IDENTITY_REQUIRED' })
  await assert.rejects(f.packages.run({ ...actor, principal: 'other' }, { id: 'work' }), { code: 'PACKAGE_NOT_FOUND' })
})

test('stop revokes continuation; existing handoff, dependency and authority are never bypassed', async t => {
  const f = await fixture(t)
  f.snapshot.tasks[1].approvalRequired = true; f.snapshot.tasks[1].dependencies = ['T-9999']
  const result = await f.packages.run(actor, { id: 'work' })
  assert.ok(result.portfolio[1].reasons.includes('OFFICIAL_APPROVAL_REQUIRED'))
  assert.ok(result.portfolio[1].reasons.includes('DEPENDENCY_NOT_COMPLETED'))
  await grant(f); f.packages.stop(actor, { id: 'work' })
  await f.packages.run(actor, { id: 'work', requestEvidence: true }); assert.equal(f.calls(), 0)
  assert.equal(f.packages.get(actor, 'work').delegation.status, 'REVOKED')
})

test('GPT calls reuse existing exact permission boundary; reservation prevents automatic retries', async t => {
  const f = await fixture(t); let api = 0
  f.core.delegate = async () => { api++; return { state: 'BLOCKED', reason: 'EXISTING_EXACT_APPROVAL_REQUIRED' } }
  const gptRequest = { requestId: 'one-api', taskId: 'T-0020', text: 'Analyze existing evidence' }
  await f.packages.run(actor, { id: 'work', gptRequest }); await f.packages.run(actor, { id: 'work', gptRequest })
  assert.equal(api, 1); assert.equal(f.calls(), 0)
  assert.equal(f.packages.get(actor, 'work').gptRequests[0].reason, 'EXISTING_EXACT_APPROVAL_REQUIRED')
  await assert.rejects(f.packages.run(actor, { id: 'work', gptRequest: { ...gptRequest, taskId: 'T-9999' } }), { code: 'PACKAGE_GPT_SCOPE_INVALID' })
})

test('chat package route renders a portfolio rather than pretending to execute a blocked product', async t => {
  const f = await fixture(t)
  f.core.workPackage = (a, input) => f.packages.run(a, input)
  const reply = await handleInput(f.core, actor, '/package {"id":"work"}')
  assert.equal(reply.kind, 'work_package'); assert.match(render(reply), /T-0005/); assert.match(render(reply), /NOT_GRANTED/)
})

test('revocation is checked by the transport itself after preparation; human expiry cannot be bypassed', async t => {
  const f = await fixture(t), g = await grant(f)
  const c = await f.core.preparePackageInquiry(actor, { packageId: 'work', taskId: 'T-0020', taskContract: 't20' })
  await f.transport.probe({ session: target, agent: 'codex', processLive: true })
  f.store.update(s => { s.commands.find(x => x.id === c.id).state = 'DISPATCHING' })
  await f.packages.decide(actor, { id: 'work', digest: g.digest, decision: 'revoke' })
  await assert.rejects(f.transport.send(c), { code: 'PACKAGE_DELEGATION_INVALID' })
  assert.equal(f.calls(), 0); assert.equal(f.store.read().commands.find(x => x.id === c.id).sendAttempts, 0)
})

test('persistence failure stops GPT I/O and grant tampering never grants authority', async t => {
  const f = await fixture(t); let api = 0
  f.core.delegate = async () => { api++; return { state: 'ANSWERED' } }
  const update = f.store.update
  f.store.update = () => { throw Object.assign(Error('disk'), { code: 'DISK_FAILED' }) }
  await assert.rejects(f.packages.run(actor, { id: 'work', gptRequest: { requestId: 'one', taskId: 'T-0020' } }), { code: 'DISK_FAILED' })
  assert.equal(api, 0); f.store.update = update
  await grant(f)
  f.store.update(s => { s.workPackages[0].delegation.maxMessages = 20 })
  await f.packages.run(actor, { id: 'work', requestEvidence: true }); assert.equal(f.calls(), 0)
})

test('source replies stay TASK scoped; unrelated portfolio entries do not inherit ACK or result proof', async t => {
  const f = await fixture(t)
  f.store.update(s => s.commands.push({ id: 'historical', principal: actor.principal, intent: 'lead_status', state: 'ANSWERED_UNVERIFIED',
    response: { rawText: JSON.stringify({ facts: [{ task_id: 'T-0020', status: 'READY' }] }), rawDigest: 'proof' }, ackProof: { itemId: 'ack' } }))
  await f.packages.open(actor, { id: 'sources', goal: 'Reuse actual reports', taskIds: ['T-0005', 'T-0020'], sourceCommandIds: ['historical'] })
  const r = await f.packages.run(actor, { id: 'sources' })
  assert.equal(r.portfolio[0].evidence.length, 0); assert.equal(r.portfolio[1].evidence[0].requestId, 'historical')
})

test('only a new ACK-bound handoff plus canonical run, completion and integration counts as task completion', async t => {
  const f = await fixture(t), task = f.snapshot.tasks[1]
  task.status = 'COMPLETED'; task.integrated = true; task.evidenceCount = 2
  let r = await f.packages.run(actor, { id: 'work' })
  assert.equal(r.portfolio[1].taskCompletionVerified, false)
  task.runStartedAt = f.now()
  f.store.update(s => s.commands.push({ id: 'new-handoff', principal: actor.principal, task: 'T-0020', intent: 'task_handoff',
    state: 'COMPLETED', validation: { state: 'VERIFIED' }, sentAt: f.now(), sendAttempts: 1, ackProof: { itemId: 'actual-ack' } }))
  r = await f.packages.run(actor, { id: 'work' })
  assert.equal(r.portfolio[1].taskCompletionVerified, true)
  assert.equal(r.report.actualE2E, 'TASK_COMPLETION_VERIFIED_PRODUCT_ACCEPTANCE_SEPARATE')
  assert.equal(r.report.productAcceptance, 'NOT_GRANTED'); assert.equal(f.calls(), 0)
})

test('restart reconciliation includes already-sent scoped handoffs but never adopts unsent unrelated approvals', async t => {
  const f = await fixture(t), polled = []
  f.store.update(s => s.commands.push(
    { id: 'prior-handoff', principal: actor.principal, task: 'T-0020', intent: 'task_handoff', state: 'TIMED_OUT', sendAttempts: 1 },
    { id: 'unsent', principal: actor.principal, task: 'T-0020', intent: 'task_handoff', state: 'QUEUED', sendAttempts: 0, approval: { status: 'APPROVED' } }))
  f.core.poll = async (_actor, args) => { polled.push(args.commandId); return [] }
  await f.packages.run(actor, { id: 'work' })
  assert.deepEqual(polled, ['prior-handoff']); assert.equal(f.calls(), 0)
  assert.equal(f.store.read().commands.find(c => c.id === 'prior-handoff').sendAttempts, 1)
})
