// scripts/vuda/operational.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { DatabaseSync } from 'node:sqlite'
import { createStore } from './store.mjs'
import { createCore, leadStatusInstruction, judgeLeadAnswer, reconcileLeadAnswer, leadResponseIssues } from './core.mjs'
import { createCodexTransport } from './codex.mjs'
import { createBinding } from './binding.mjs'
import { correlateHistory, createLocalHistory, messageDigest, readOfficialHistory } from './history.mjs'
import { readReceipt, assertNotTicketLocation } from './receipt.mjs'
import { deployApprovals } from '../../agents/scripts/guard.mjs'

const actor = { principal: 'test-user', channel: 'local', role: 'approver' }
const target = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee'
const scope = { ownerId: 'lead', sessionId: target }

test('reply wire contract diagnoses length and concatenated SHAs separately without repairing input', () => {
  const reply = { summary: 'x'.repeat(2091), facts: [{ task_id: 'T-0006', status: 'COMPLETED', commit: 'cfc1833b9; 6165b7160' }], unknown: [] }
  const original = JSON.stringify(reply)
  assert.deepEqual(leadResponseIssues(reply).map(i => i.code), ['SUMMARY_LIMIT_EXCEEDED', 'SINGLE_COMMIT_REQUIRED'])
  assert.equal(JSON.stringify(reply), original)
  const compatible = { summary: 'Within the existing contract; no semantic acceptance.', facts: [
    { task_id: 'T-0006', status: 'COMPLETED', commit: 'cfc1833b9' },
    { task_id: 'T-0006', status: 'COMPLETED', commit: '6165b7160' }], unknown: [] }
  assert.deepEqual(leadResponseIssues(compatible), [])
  assert.equal(judgeLeadAnswer({ ...compatible, evidence_origin: 'checkpoint' }, true, { at: '2026-11-07T00:00:00Z', head: 'a'.repeat(40), tasks: [], sources: ['VFC', 'Git'] }).state, 'ANSWERED_UNVERIFIED')
  assert.ok(leadResponseIssues(null).length)
})

test('invalid reply persists exact raw text, both failure reasons and nonacceptance across restart', async t => {
  const f = fixture(t), op = await operational(f)
  const { command } = await op.core.prepareLeadStatus(actor, 'invalid-wire')
  await approve(op.core, command); await op.core.dispatch(actor, command.id)
  let original
  op.transport.observe = async c => {
    const r = rows(c, { result: true }), response = JSON.parse(r[2].item.text)
    response.summary = 'x'.repeat(2091); response.facts[0].commit = 'cfc1833b9; 6165b7160'
    original = JSON.stringify(response); r[2].item.text = original
    return correlateHistory(c, r, 'MOCK_HISTORY')
  }
  await op.core.poll(actor, { commandId: command.id })
  const saved = createStore(path.join(f.directory, 'vuda')).read().commands.find(c => c.id === command.id)
  assert.equal(saved.state, 'ANSWERED_UNVERIFIED'); assert.equal(saved.response.rawText, original)
  assert.equal(saved.response.rawDigest, messageDigest(original))
  assert.deepEqual(saved.validation.issues.map(i => i.code), ['SUMMARY_LIMIT_EXCEEDED', 'SINGLE_COMMIT_REQUIRED'])
  assert.equal(op.sends(), 1)
})

test('focused completed-task evidence inquiry remains pending, task-bound and cannot resend under a new ID', async t => {
  const f = fixture(t)
  f.snapshot.tasks = [{ id: 'T-0006', status: 'COMPLETED', owner: 'lead', session: target, processLive: true, contract: 't6-contract', dependencies: [] }]
  const { core, sends } = await operational(f)
  const request = await core.prepareLeadStatus(actor, 'ac1-question', 'T0006_AC1_PARTIAL')
  assert.equal(request.command.state, 'AWAITING_APPROVAL'); assert.equal(sends(), 0)
  assert.match(request.preview, /Only T-0006/); assert.match(request.preview, /do not assume its old findings/)
  assert.equal((await core.prepareLeadStatus(actor, 'ac1-duplicate', 'T0006_AC1_PARTIAL')).command.id, 'ac1-question')
  await assert.rejects(core.prepareLeadStatus(actor, 'ac1-question'), { code: 'REQUEST_ID_CONFLICT' })
  f.snapshot.tasks[0].contract = 'changed'
  await assert.rejects(approve(core, request.command), { code: 'EVIDENCE_QUESTION_CONTRACT_CHANGED' })
  assert.equal(sends(), 0)
  f.snapshot.tasks[0].contract = 't6-contract'
  await approve(core, request.command)
  await core.dispatch(actor, request.command.id)
  assert.equal(sends(), 1)
  await assert.rejects(core.prepareLeadStatus(actor, 'new-id', 'T0006_AC1_PARTIAL'), { code: 'EVIDENCE_QUESTION_ALREADY_SENT' })
})

test('focused inquiry rejects an unbound owner and does not accept task-status proof as AC1 acceptance', async t => {
  const f = fixture(t)
  f.snapshot.tasks = [{ id: 'T-0006', status: 'COMPLETED', owner: 'wrong', session: target, processLive: true, contract: 't6-contract', dependencies: [] }]
  const op = await operational(f)
  await assert.rejects(op.core.prepareLeadStatus(actor, 'wrong-owner', 'T0006_AC1_PARTIAL'), { code: 'EVIDENCE_QUESTION_CONTRACT_CHANGED' })
  f.snapshot.tasks[0].owner = 'lead'
  const { command } = await op.core.prepareLeadStatus(actor, 'ac1-unverified', 'T0006_AC1_PARTIAL')
  await approve(op.core, command); await op.core.dispatch(actor, command.id)
  op.transport.observe = async c => {
    const r = rows(c, { result: true }); const result = JSON.parse(r[2].item.text)
    result.facts = [{ task_id: 'T-0006', status: 'COMPLETED' }]; result.evidence_refs = ['VFC:T-0006', `Git:${f.snapshot.head}`]
    r[2].item.text = JSON.stringify(result)
    return correlateHistory(c, r, 'MOCK_HISTORY')
  }
  await op.core.poll(actor, { commandId: command.id })
  const saved = f.store.read().commands.find(c => c.id === command.id)
  assert.equal(saved.validation.state, 'ANSWERED_UNVERIFIED')
  assert.ok(saved.validation.defects.includes('AC1_SEMANTIC_EVIDENCE_REVIEW_REQUIRED'))
})
function fixture(t) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'vocaflow-vuda-operation-'))
  t.after(() => {
    assert.ok(path.resolve(directory).startsWith(path.resolve(os.tmpdir()) + path.sep))
    fs.rmSync(directory, { recursive: true, force: true })
  })
  const store = createStore(path.join(directory, 'vuda'))
  let time = '2026-11-06T07:00:00.000Z'
  const now = () => time
  const snapshot = { head: 'a'.repeat(40), at: time, policy: 'fixture', sources: ['VFC fixture', 'Git fixture'], unknown: [],
    tasks: [{ id: 'T-0001', status: 'READY', contract: 'task-contract', dependencies: [] }] }
  return { directory, store, now, snapshot, evidence: async () => structuredClone(snapshot), setTime: value => { time = value } }
}
function rows(command, { result = false, wrongTurn = false, wrongTarget = false } = {}) {
  const request = command.requestId || command.id
  const targetId = wrongTarget ? 'ffffffff-bbbb-cccc-dddd-eeeeeeeeeeee' : command.target
  return [
    { turnId: 'turn1', ordinal: 1, item: { type: 'userMessage', id: 'user1', content: [{ type: 'text', text: command.message || request }] } },
    { turnId: wrongTurn ? 'turn2' : 'turn1', ordinal: 2, item: { type: 'agentMessage', id: 'ack1', text: JSON.stringify({ request_id: request, lead_uuid: targetId, status: 'ACK' }) } },
    ...(result ? [{ turnId: 'turn1', ordinal: 3, item: { type: 'agentMessage', id: 'result1', text: JSON.stringify({ request_id: request, lead_uuid: targetId, status: 'RESULT', summary: '현재 READY입니다.', facts: [{ task_id: 'T-0001', status: 'READY' }], unknown: [], evidence_origin: 'independent', evidence_refs: ['VFC:T-0001', `Git:${'a'.repeat(40)}`] }) } }] : []),
  ]
}
async function operational(f, { run, inspect, observe } = {}) {
  let sends = 0
  const binding = { inspect: inspect || (() => ({ owner: 'lead', session: target, pid: 123, codeHome: f.directory, contract: 'binding-v1' })) }
  const transport = await createCodexTransport({ controlRoot: 'D:/workspace/Vocaflow-AI-Control', repoRoot: process.cwd(), executable: 'fixture-cli',
    binding, targetConfig: { ...scope, codeHome: f.directory }, store: f.store, now: f.now,
    rpcFactory: () => ({ closed: false, initialize: async () => {}, close() {}, request: async method => {
      assert.equal(method, 'thread/items/list')
      return { data: [] }
    } }),
    run: run || ((_exe, args, options) => {
      sends++
      assert.deepEqual(args.slice(0, 3), ['queue', '--thread', target])
      assert.ok(!args.includes('--resume'))
      assert.equal(options.env.CODEX_HOME, f.directory)
      return `Queued message aaaaaaaa-bbbb-cccc-dddd-111111111111 for thread ${target}`
    }),
  })
  if (observe) transport.observe = observe
  return { transport, sends: () => sends, core: createCore({ ...f, transport }) }
}
async function approve(core, command) {
  return core.decide(actor, { commandId: command.id, approvalId: command.approval.id, digest: command.approval.digest, decision: 'approve' })
}

function handoffInput(f) {
  Object.assign(f.snapshot.tasks[0], { owner: 'lead', session: target, agent: 'codex', processLive: true,
    approvalRequired: false, dbMode: 'read', allowedPaths: ['docs/task-report/**'], hasRun: false })
  const requestId = '11111111-2222-3333-4444-555555555555'
  const message = `Approved handoff ${requestId} T-0001 docs only and read-only DB.`
  return { requestId, taskId: 'T-0001', taskContract: 'task-contract', message, messageHash: messageDigest(message) }
}
test('task handoff reuses exact consent and atomic delivery, with no duplicate execution', async t => {
  const f = fixture(t); const input = handoffInput(f)
  const { core, sends } = await operational(f)
  const plan = await core.prepareTaskHandoff(actor, input)
  assert.equal(plan.command.state, 'AWAITING_APPROVAL')
  assert.equal((await core.prepareTaskHandoff(actor, input)).duplicate, true)
  assert.equal((await core.dispatch(actor, input.requestId)).state, 'AWAITING_APPROVAL')
  assert.equal(sends(), 0)
  await approve(core, plan.command)
  await Promise.all([core.dispatch(actor, input.requestId), core.dispatch(actor, input.requestId)])
  assert.equal(sends(), 1)
  assert.equal(f.store.read().commands[0].approval.scope, 'ONE_EXISTING_READ_ONLY_TASK_HANDOFF')
  assert.ok(f.store.read().commands[0].approval.consumedAt)
})
test('handoff denies stale contracts, duplicate runs, product paths and old status-query approvals', async t => {
  for (const mutate of [f => { f.snapshot.tasks[0].hasRun = true }, f => { f.snapshot.tasks[0].dbMode = 'write' },
    f => { f.snapshot.tasks[0].allowedPaths.push('apps/web/**') }, f => { f.snapshot.tasks[0].contract = 'changed' }]) {
    const f = fixture(t); const input = handoffInput(f); const { core, sends } = await operational(f); mutate(f)
    await assert.rejects(core.prepareTaskHandoff(actor, input), { code: 'HANDOFF_CONTRACT_OR_READINESS_CHANGED' })
    assert.equal(sends(), 0)
  }
  const f = fixture(t); const input = handoffInput(f); const { core, sends } = await operational(f)
  const plan = await core.prepareTaskHandoff(actor, input); await approve(core, plan.command)
  f.store.update(state => { state.commands[0].approval.scope = 'ONE_READ_ONLY_LEAD_STATUS_MESSAGE' })
  assert.equal((await core.dispatch(actor, input.requestId)).state, 'BLOCKED')
  assert.equal(sends(), 0)
})
test('handoff blocking reply is recorded without fabricating an ACK or task start', async t => {
  const f = fixture(t); const input = handoffInput(f)
  const { core, transport } = await operational(f)
  const plan = await core.prepareTaskHandoff(actor, input); await approve(core, plan.command); await core.dispatch(actor, input.requestId)
  const saved = f.store.read().commands[0]
  const history = rows(saved).slice(0, 1)
  history.push({ turnId: 'turn1', ordinal: 2, item: { type: 'agentMessage', id: 'blocked1', text: JSON.stringify({
    request_id: input.requestId, lead_uuid: target, task_id: input.taskId, status: 'BLOCKED', accepted: false, summary: 'Tools unavailable.' }) } })
  transport.observe = async command => correlateHistory(command, history, 'FIXTURE')
  f.setTime('2026-11-06T08:00:00.000Z')
  await core.poll(actor)
  const command = core.command(actor, input.requestId)
  assert.equal(command.state, 'BLOCKED')
  assert.notEqual(command.transportState, 'TRANSPORT_ACKED')
  assert.equal(command.evidence.ack, null)
  assert.equal(command.response.summary, 'Tools unavailable.')
  assert.equal(f.snapshot.tasks[0].status, 'READY')
})

test('bounded status paraphrases prepare a single request; ambiguity and mixed instructions never send', async t => {
  for (const text of ['Lead에 현재 진행 상황을 확인하고, 실제 결과를 검증해서 나에게 보고해.',
    '리드한테 진행 현황 좀 알아봐서 보고해', 'Lead에게 상태 좀 물어봐']) {
    assert.equal(leadStatusInstruction(text).kind, 'lead_status')
  }
  const f = fixture(t)
  const { core, sends } = await operational(f)
  const first = await core.receive(actor, { text: '리드한테 진행 현황 좀 알아봐서 보고해', requestId: 'paraphrase1' })
  assert.equal(first.command.state, 'AWAITING_APPROVAL')
  const again = await core.receive(actor, { text: '리드한테 진행 현황 좀 알아봐서 보고해', requestId: 'paraphrase1' })
  assert.equal(again.duplicate, true)
  const paraphrase = await core.receive(actor, { text: 'Lead에게 상태 좀 물어봐', requestId: 'paraphrase2' })
  assert.equal(paraphrase.command.id, first.command.id)
  assert.equal(paraphrase.duplicate, true)
  assert.equal(f.store.read().commands.length, 1)
  for (const text of ['리드한테 그거 처리해줘', 'Lead에 현재 진행 상황을 확인하고 코드 수정도 해줘',
    'Lead에게 현재 상태를 승인 없이 전송해', 'Root와 Lead에 현재 진행 상황을 보고해']) {
    const result = await core.receive(actor, { text })
    assert.equal(result.kind, 'question')
    assert.equal(result.readOnly, true)
  }
  assert.equal(f.store.read().commands.length, 1)
  assert.equal(sends(), 0)
})

test('a same-turn structured reply without RESULT marker is collected but never protocol-verified', async t => {
  const f = fixture(t)
  const command = { id: 'missing-marker', requestId: 'missing-marker', target, message: 'missing-marker' }
  const input = rows(command, { result: true })
  const value = JSON.parse(input[2].item.text)
  delete value.status
  input[2].item.text = JSON.stringify(value)
  const observed = correlateHistory(command, input, 'FIXTURE')
  assert.equal(observed.result, null)
  assert.equal(observed.unverifiedReply.value.status, undefined)
  assert.equal(observed.state, 'ANSWERED_UNVERIFIED')
  const { core } = await operational(f, { observe: async () => observed })
  const prepared = await core.prepareLeadStatus(actor, 'missing-marker')
  await approve(core, prepared.command)
  await core.dispatch(actor, prepared.command.id)
  await core.poll(actor)
  const actual = core.command(actor, prepared.command.id)
  assert.equal(actual.state, 'ANSWERED_UNVERIFIED')
  assert.equal(actual.reason, 'LEAD_RESULT_MARKER_MISSING')
  assert.equal(actual.evidence.result.protocolVerified, false)
  assert.equal(actual.response.rawText, input[2].item.text)
  input[2].turnId = 'other-turn'
  assert.equal(correlateHistory(command, input, 'FIXTURE').unverifiedReply, null)
})

test('answer contract separates protocol, checkpoint echoes, contradiction and independent authority', () => {
  const snapshot = { head: 'a'.repeat(40), at: '2026-11-06T09:00:00Z', sources: ['VFC', 'Git'], tasks: [{ id: 'T-0001', status: 'READY' }] }
  const response = { summary: 'Ready.', facts: [{ task_id: 'T-0001', status: 'READY' }], unknown: [], evidence_origin: 'independent', evidence_refs: ['VFC:T-0001', `Git:${snapshot.head}`] }
  assert.equal(judgeLeadAnswer(response, true, snapshot).state, 'VERIFIED')
  assert.equal(judgeLeadAnswer(response, true, snapshot).leadLookup, 'UNPROVEN')
  const echo = { ...response, summary: 'Using supplied checkpoint; no live lookup.', evidence_origin: 'checkpoint' }
  const missing = judgeLeadAnswer(echo, false, snapshot)
  assert.equal(missing.state, 'ANSWERED_UNVERIFIED')
  assert.deepEqual(missing.defects, ['RESULT_MARKER_MISSING', 'INDEPENDENT_EVIDENCE_MISSING'])
  assert.equal(judgeLeadAnswer(echo, true, snapshot).state, 'ANSWERED_UNVERIFIED')
  assert.equal(judgeLeadAnswer({ ...response, facts: [{ task_id: 'T-0001', status: 'COMPLETED' }] }, true, snapshot, { pointVerified: true }).state, 'CONTRADICTED')
  assert.equal(judgeLeadAnswer(response, true, { ...snapshot, sources: [] }).state, 'BLOCKED')
  assert.equal(judgeLeadAnswer({ ...response, facts: [{ task_id: 'T-0001', status: 'UNKNOWN' }] }, true, snapshot).state, 'ANSWERED_UNVERIFIED')
  assert.equal(judgeLeadAnswer(response, true, snapshot).facts[0].qa, 'UNKNOWN')
  assert.equal(judgeLeadAnswer(response, true, snapshot).facts[0].productAcceptance, 'UNKNOWN')
})

function temporalFixture() {
  const response = { summary: 'Task completed; main integration was blocked at this observation.', unknown: [], facts: [
    { task_id: 'T-0530', status: 'COMPLETED', commit: 'b'.repeat(40) },
    { task_id: 'T-0530', status: 'MAIN_NOT_INTEGRATED', commit: 'a'.repeat(40) }] }
  const snapshot = { at: '2026-11-07T10:52:08Z', head: 'a'.repeat(40), sources: ['VFC', 'Git'],
    tasks: [{ id: 'T-0530', status: 'COMPLETED', commit: 'b'.repeat(40), commitResolution: 'RESOLVED', integrated: false }] }
  return { response, snapshot, rawDigest: messageDigest(JSON.stringify(response)) }
}

test('historical main absence names the observed HEAD, not a conflicting task product SHA', () => {
  const f = temporalFixture(), result = reconcileLeadAnswer(f.response, true, f.snapshot, f)
  assert.equal(result.state, 'ANSWERED_UNVERIFIED')
  assert.equal(result.facts[1].gitIntegration, 'VERIFIED_ABSENT')
  assert.equal(result.facts.some(f => f.contradicted), false)
  assert.equal(result.temporal.executionAuthorized, false)
})

test('later integration gets a separate current record while original response and historical verdict stay unchanged', () => {
  const f = temporalFixture(), first = reconcileLeadAnswer(f.response, true, f.snapshot, f), original = JSON.stringify(first)
  const later = { ...f.snapshot, at: '2026-11-07T11:01:22Z', head: 'c'.repeat(40), tasks: [{ ...f.snapshot.tasks[0], integrated: true }] }
  const result = reconcileLeadAnswer(f.response, true, later, { rawDigest: f.rawDigest, baseline: first.basis })
  assert.equal(result.state, 'ANSWERED_UNVERIFIED'); assert.equal(result.temporal.state, 'STATE_ADVANCED')
  assert.equal(result.temporal.latestFacts[0].integrated, true)
  assert.equal(result.facts[1].gitIntegration, 'VERIFIED_ABSENT')
  assert.equal(JSON.stringify(first), original); assert.equal(result.temporal.productAcceptance, 'UNKNOWN')
})

test('an absent baseline cannot make an old main reference contradict a newer HEAD', () => {
  const f = temporalFixture(), latest = { ...f.snapshot, head: 'c'.repeat(40), tasks: [{ ...f.snapshot.tasks[0], integrated: true }] }
  assert.equal(judgeLeadAnswer(f.response, true, latest).facts[1].contradicted, false)
  assert.equal(judgeLeadAnswer({ ...f.response, facts: [{ task_id: 'T-0530', status: 'READY' }] }, true, latest).state, 'ANSWERED_UNVERIFIED')
})

test('same-point evidence of main inclusion contradicts a negative integration claim', () => {
  const f = temporalFixture(); f.snapshot.tasks[0].integrated = true
  assert.equal(reconcileLeadAnswer(f.response, true, f.snapshot, f).state, 'CONTRADICTED')
})

test('VFC progresses on an unchanged Git HEAD without contradicting an earlier verified READY answer', () => {
  const f = temporalFixture(); f.response.facts = [{ task_id: 'T-0530', status: 'READY' }]
  f.response.evidence_origin = 'independent'; f.response.evidence_refs = [`Git:${f.snapshot.head}`, 'VFC:T-0530']
  f.rawDigest = messageDigest(JSON.stringify(f.response)); f.snapshot.tasks[0].status = 'READY'
  const first = reconcileLeadAnswer(f.response, true, f.snapshot, f)
  const latest = { ...f.snapshot, at: '2026-11-07T11:01:22Z', tasks: [{ ...f.snapshot.tasks[0], status: 'COMPLETED' }] }
  const result = reconcileLeadAnswer(f.response, true, latest, { rawDigest: f.rawDigest, baseline: first.basis })
  assert.equal(result.state, 'VERIFIED'); assert.equal(result.temporal.state, 'STATE_ADVANCED')
  assert.equal(result.facts[0].authorityStatus, 'READY'); assert.equal(result.temporal.latestFacts[0].status, 'COMPLETED')
  assert.equal(result.temporal.executionAuthorized, false)
})

test('authority ordering changes are not simultaneous factual conflicts', () => {
  const f = temporalFixture(); f.response.facts.push({ task_id: 'T-0529', status: 'COMPLETED' })
  f.snapshot.tasks.push({ ...f.snapshot.tasks[0], id: 'T-0529' }); f.rawDigest = messageDigest(JSON.stringify(f.response))
  const first = reconcileLeadAnswer(f.response, true, f.snapshot, f)
  const result = reconcileLeadAnswer(f.response, true, { ...f.snapshot, tasks: [...f.snapshot.tasks].reverse() }, { rawDigest: f.rawDigest, baseline: first.basis })
  assert.equal(result.temporal.state, 'UNCHANGED'); assert.equal(result.state, 'ANSWERED_UNVERIFIED')
})

test('missing integration evidence remains UNKNOWN instead of proving historical absence', () => {
  const f = temporalFixture(); delete f.snapshot.tasks[0].integrated
  const result = reconcileLeadAnswer(f.response, true, f.snapshot, f)
  assert.equal(result.facts[1].gitIntegration, 'UNKNOWN'); assert.equal(result.temporal.latestFacts[0].integrated, null)
})

for (const mode of ['raw', 'hash', 'future', 'same-time-conflict', 'missing-current-authority']) test('temporal authority fails closed: ' + mode, () => {
  const f = temporalFixture(), first = reconcileLeadAnswer(f.response, true, f.snapshot, f)
  const baseline = structuredClone(first.basis), current = structuredClone(f.snapshot)
  if (mode === 'raw') baseline.rawDigest = 'd'.repeat(64)
  if (mode === 'hash') baseline.snapshot.tasks[0].status = 'READY'
  if (mode === 'future') current.at = '2026-11-07T10:00:00Z'
  if (mode === 'same-time-conflict') current.tasks[0].integrated = true
  if (mode === 'missing-current-authority') current.sources = []
  const result = reconcileLeadAnswer(f.response, true, current, { rawDigest: f.rawDigest, baseline })
  assert.equal(result.state, mode === 'same-time-conflict' ? 'CONTRADICTED' : 'BLOCKED')
})

test('collector rejects quoted user ACK, wrong target, wrong turn and reversed ordering', () => {
  const command = { id: 'request1', target, message: 'request1' }
  assert.equal(correlateHistory(command, rows(command).slice(0, 1), 'test').ack, null)
  assert.equal(correlateHistory(command, rows(command, { wrongTarget: true }), 'test').ack, null)
  assert.equal(correlateHistory(command, rows(command, { wrongTurn: true }), 'test').ack, null)
  const reversed = rows(command); reversed[1].ordinal = 0
  assert.equal(correlateHistory(command, reversed, 'test').ack, null)
  assert.equal(correlateHistory({ ...command, messageHash: messageDigest('different') }, rows(command), 'test').received, null)
  assert.equal(correlateHistory(command, rows(command, { result: true }), 'test').state, 'ANSWERED')
})
test('official paginated API is preferred and never resumes/starts a thread', async () => {
  const command = { id: 'request1', target }
  const history = rows(command)
  let page = 0
  const result = await readOfficialHistory({ request: async (method, args) => {
    assert.equal(method, 'thread/items/list')
    assert.equal(args.threadId, target)
    page++
    return page === 1 ? { data: [history[1]], nextCursor: 'older' } : { data: [history[0]] }
  } }, command)
  assert.equal(page, 2)
  assert.equal(result.state, 'ACKED')
  assert.equal(result.source, 'OFFICIAL_APP_SERVER_API')
})
test('repeating official cursor is detected instead of scanning forever', async () => {
  await assert.rejects(readOfficialHistory({ request: async () => ({ data: [], nextCursor: 'loop' }) }, { id: 'request', target }), { code: 'HISTORY_CURSOR_REPEATED' })
})
test('fresh status question requires a new exact approval; repeat request ID does not send', async t => {
  const f = fixture(t)
  const { core, sends } = await operational(f)
  const result = await core.prepareLeadStatus(actor, 'question1')
  assert.equal(result.command.state, 'AWAITING_APPROVAL')
  assert.equal(result.command.sendAttempts, 0)
  assert.match(result.preview, /No general work execution permission/)
  assert.equal((await core.prepareLeadStatus(actor, 'question1')).duplicate, true)
  assert.equal((await core.dispatch(actor, 'question1')).state, 'AWAITING_APPROVAL')
  assert.equal(sends(), 0)
  await assert.rejects(core.decide(actor, { commandId: 'question1', approvalId: result.command.approval.id, digest: 'old-ping-approval', decision: 'approve' }), { code: 'APPROVAL_TARGET_MISMATCH' })
})
test('approved request sends once despite parallel dispatch; retry after timeout never resends', async t => {
  const f = fixture(t)
  const { core, sends } = await operational(f)
  const { command } = await core.prepareLeadStatus(actor, 'question1')
  await approve(core, command)
  await Promise.all([core.dispatch(actor, command.id), core.dispatch(actor, command.id)])
  assert.equal(sends(), 1)
  assert.equal(f.store.read().commands[0].sendAttempts, 1)
  f.setTime('2026-11-06T07:03:00.000Z')
  await core.poll(actor)
  assert.equal(core.command(actor, command.id).state, 'TIMED_OUT')
  await core.dispatch(actor, command.id)
  assert.equal(sends(), 1)
})
test('unknown CLI outcome retains consumed approval and cannot be resent after restart', async t => {
  const f = fixture(t)
  let sends = 0
  const { core, transport } = await operational(f, { run: () => { sends++; throw new Error('timeout') } })
  const { command } = await core.prepareLeadStatus(actor, 'question1')
  await approve(core, command)
  assert.equal((await core.dispatch(actor, command.id)).state, 'UNKNOWN')
  const restarted = createCore({ ...f, transport })
  await restarted.dispatch(actor, command.id)
  assert.equal(sends, 1)
  assert.equal(f.store.read().commands[0].sendAttempts, 1)
})
test('PID/session contract change blocks send and pending result collection', async t => {
  const f = fixture(t)
  let contract = 'binding-v1'
  const { core, sends } = await operational(f, { inspect: () => ({ session: target, owner: 'lead', pid: 123, codeHome: f.directory, contract }) })
  const { command } = await core.prepareLeadStatus(actor, 'question1')
  await approve(core, command)
  contract = 'binding-v2'
  assert.equal((await core.dispatch(actor, command.id)).reason, 'LEAD_BINDING_CHANGED')
  assert.equal(sends(), 0)
})
test('automatic answer collection compares facts and generates a user report without task completion', async t => {
  const f = fixture(t)
  const { core } = await operational(f)
  const { command } = await core.prepareLeadStatus(actor, 'question1')
  await approve(core, command)
  await core.dispatch(actor, command.id)
  const saved = f.store.read().commands[0]
  const transport = { inspect: () => ({ contract: 'binding-v1' }), observe: async () => correlateHistory(saved, rows(saved, { result: true }), 'OFFICIAL_APP_SERVER_API') }
  const collector = createCore({ ...f, transport })
  const notices = await collector.poll(actor)
  assert.equal(collector.command(actor, command.id).state, 'ANSWERED')
  assert.equal(collector.command(actor, command.id).verifiedFacts[0].verified, true)
  assert.ok(notices.some(n => n.context.response?.summary === '현재 READY입니다.'))
  assert.equal(f.snapshot.tasks[0].status, 'READY')
})
test('mismatched claimed status is shown as unverified rather than successful', async t => {
  const f = fixture(t)
  const { core } = await operational(f)
  const { command } = await core.prepareLeadStatus(actor, 'question1')
  await approve(core, command); await core.dispatch(actor, command.id)
  const saved = f.store.read().commands[0]
  const history = rows(saved, { result: true })
  const result = JSON.parse(history[2].item.text); result.facts[0].status = 'COMPLETED'; history[2].item.text = JSON.stringify(result)
  const collector = createCore({ ...f, transport: { inspect: () => ({ contract: 'binding-v1' }), observe: async () => correlateHistory(saved, history, 'fixture') } })
  await collector.poll(actor)
  assert.equal(collector.command(actor, command.id).state, 'ANSWERED_UNVERIFIED')
  assert.equal(collector.command(actor, command.id).reason, 'LEAD_COMPARISON_TIME_UNCONFIRMED')
})

function databaseFixture(directory, command, version = '0.166.0') {
  const state = new DatabaseSync(path.join(directory, 'state_5.sqlite'))
  state.exec('CREATE TABLE threads (id TEXT, cli_version TEXT, history_mode TEXT, archived INTEGER)')
  state.prepare('INSERT INTO threads VALUES (?,?,?,?)').run(target, version, 'paginated', 0); state.close()
  const history = new DatabaseSync(path.join(directory, 'thread_history_1.sqlite'))
  history.exec('CREATE TABLE thread_items (thread_id TEXT,turn_id TEXT,item_id TEXT,item_type TEXT,item_json TEXT,rollout_ordinal INTEGER,created_at_ms INTEGER)')
  for (const row of rows(command)) history.prepare('INSERT INTO thread_items VALUES (?,?,?,?,?,?,?)').run(target,row.turnId,row.item.id,row.item.type,JSON.stringify(row.item),row.ordinal,Date.parse(command.sentAt)+100)
  history.close()
}
test('compatible local store fallback is read-only and detects unsupported version/schema', async t => {
  const f = fixture(t)
  const command = { id: 'request1', requestId: 'request1', target, sentAt: f.now(), message: 'request1', messageHash: messageDigest('request1') }
  databaseFixture(f.directory, command)
  const reader = await createLocalHistory({ codeHome: f.directory })
  const result = await reader.read(command)
  assert.equal(result.state, 'ACKED')
  assert.match(result.compatibility.historySchema, /^[a-f0-9]{64}$/)
  const state = new DatabaseSync(path.join(f.directory, 'state_5.sqlite')); state.prepare('UPDATE threads SET cli_version=?').run('unsupported'); state.close()
  await assert.rejects(reader.read(command), { code: 'HISTORY_VERSION_UNSUPPORTED' })
  const other = fixture(t)
  const invalid = new DatabaseSync(path.join(other.directory, 'state_5.sqlite')); invalid.exec('CREATE TABLE threads (id TEXT)'); invalid.close()
  await assert.rejects((await createLocalHistory({ codeHome: other.directory })).read(command), { code: 'HISTORY_SCHEMA_UNSUPPORTED' })
})
test('receipt import and automatic collection have no send authorization and survive a new CLI process', async t => {
  const f = fixture(t)
  const message = 'fixture request1'
  const command = { id: 'request1', requestId: 'request1', target, sentAt: f.now(), message }
  databaseFixture(f.directory, command)
  const receipt = { requestId: command.id, target, codeHome: f.directory, preflight: { vfcOwner: 'fixture-owner' },
    expectedAck: { request_id: command.id, lead_uuid: target }, sentAt: command.sentAt, attempts: 1, message, queueId: 'fixture-queue' }
  const file = path.join(f.directory, 'fixture-receipt.json'); fs.writeFileSync(file, JSON.stringify(receipt))
  const env = { ...process.env, VUDA_STATE_DIR: path.join(f.directory, 'vuda'), VUDA_CODEX_BIN: '', VUDA_LEAD_UUID: '', VUDA_LEAD_OWNER: '', VUDA_CODEX_HOME: '', VUDA_API_ENABLED: '0' }
  for (let run = 0; run < 2; run++) {
    const output = execFileSync(process.execPath, ['--disable-warning=ExperimentalWarning', 'scripts/vuda/cli.mjs', 'collect-receipt', file], { env, encoding: 'utf8', timeout: 20000 })
    assert.equal(JSON.parse(output).command.state, 'ACKED')
    assert.equal(JSON.parse(output).command.sendAttempts, 1)
  }
  assert.equal(f.store.read().commands.length, 1)
})

test('read-only receipt CLI collects a synthetic ACK without creating VUDA state or changing input databases', t => {
  const f = fixture(t)
  const command = { id: 'inspection1', requestId: 'inspection1', target, sentAt: f.now(), message: 'fixture inspection1' }
  databaseFixture(f.directory, command)
  const file = path.join(f.directory, 'inspection.json')
  fs.writeFileSync(file, JSON.stringify({ requestId: command.id, target, codeHome: f.directory,
    expectedAck: { request_id: command.id, lead_uuid: target }, sentAt: command.sentAt, attempts: 1, message: command.message }))
  const inputs = [file, path.join(f.directory, 'state_5.sqlite'), path.join(f.directory, 'thread_history_1.sqlite')]
  const before = inputs.map(file => fs.readFileSync(file))
  const directory = path.join(f.directory, 'must-not-be-created')
  const env = { ...process.env, VUDA_STATE_DIR: directory, VUDA_CODEX_BIN: '', VUDA_LEAD_UUID: '', VUDA_LEAD_OWNER: '', VUDA_CODEX_HOME: '', VUDA_API_ENABLED: '1' }
  const result = JSON.parse(execFileSync(process.execPath, ['--disable-warning=ExperimentalWarning', 'scripts/vuda/cli.mjs', 'collect-receipt', file, '--read-only'],
    { env, encoding: 'utf8', timeout: 20000 }))
  assert.equal(result.readOnly, true)
  assert.equal(result.observation.state, 'ACKED')
  assert.equal(result.integrity.unchanged, true)
  assert.deepEqual(result.integrity.before, result.integrity.after)
  assert.equal(fs.existsSync(directory), false)
  for (let i = 0; i < inputs.length; i++) assert.deepEqual(fs.readFileSync(inputs[i]), before[i])
})

test('receipt paths reject ticket directories, traversal, custom ticket paths and junction aliases', t => {
  const f = fixture(t)
  const tickets = path.join(f.directory, 'custom-tickets')
  fs.mkdirSync(tickets)
  const ticket = path.join(tickets, 'not-an-evidence.json')
  fs.writeFileSync(ticket, '{}')
  assert.throws(() => readReceipt(ticket, { ticketDirectory: tickets }), { code: 'RECEIPT_APPROVAL_PATH_FORBIDDEN' })
  assert.throws(() => assertNotTicketLocation(path.join(tickets, '../custom-tickets/new'), tickets), { code: 'RECEIPT_APPROVAL_PATH_FORBIDDEN' })
  const alias = path.join(f.directory, 'alias')
  fs.symlinkSync(tickets, alias, 'junction')
  assert.throws(() => assertNotTicketLocation(path.join(alias, 'new-state'), tickets), { code: 'RECEIPT_APPROVAL_PATH_FORBIDDEN' })
  assert.throws(() => assertNotTicketLocation(path.join(f.directory, '.vocaflow/db-approvals/a')), { code: 'RECEIPT_APPROVAL_PATH_FORBIDDEN' })
  assert.doesNotThrow(() => assertNotTicketLocation(path.join(f.directory, '.vocaflow/vuda/verification/a.json'), tickets))
})

test('existing guard still blocks ticket mutation and VUDA receipt command under protected parent', () => {
  for (const command of [
    'node writer.mjs C:/Users/example/.vocaflow/db-approvals/a.json',
    'node scripts/vuda/cli.mjs collect-receipt C:/Users/example/.vocaflow/vuda/verification/a.json --read-only',
    'cp data.json C:/Users/example/.vocaflow/db-approvals/a.json',
  ]) assert.ok(deployApprovals(command).denies.length > 0)
})

test('scoped receipt collection preserves unrelated commands, approval and observed task state', async t => {
  const f = fixture(t)
  const seen = []
  const transport = { observe: async c => { seen.push(c.id); return correlateHistory(c, rows({ ...c, message: c.id }), 'FIXTURE') } }
  const core = createCore({ ...f, transport })
  const receipt = id => ({ requestId: id, target, sentAt: f.now(), attempts: 1, message: id, expectedAck: { request_id: id, lead_uuid: target } })
  core.trackReceipt(actor, receipt('only-this'))
  core.trackReceipt(actor, receipt('untouched'))
  f.store.update(state => { state.commands[1].approval = { id: 'unconsumed', consumedAt: null }; state.observed = { existing: 'fingerprint' } })
  const before = structuredClone(f.store.read())
  await core.poll(actor, { commandId: 'only-this' })
  const after = f.store.read()
  assert.deepEqual(seen, ['only-this'])
  assert.equal(after.commands[0].state, 'ACKED')
  assert.deepEqual(after.commands[1], before.commands[1])
  assert.deepEqual(after.observed, before.observed)
})
test('process identity requires exact UUID and creation time; PID reuse changes the pinned contract', t => {
  const f = fixture(t)
  fs.mkdirSync(path.join(f.directory, 'state'))
  fs.writeFileSync(path.join(f.directory, 'state/OWNERSHIP_REGISTRY.json'), JSON.stringify({ owners: { lead: { current_session: { agent: 'codex', session_id: target, pid: 123 } } } }))
  let createdAt = 'first-process'
  let exact = true
  const binding = createBinding({ store: f.store, controlRoot: f.directory, now: f.now, principal: actor.principal, processAlive: () => true,
    identifyProcess: () => ({ pid: 123, codex: true, createdAt, args: exact ? ['resume', target] : ['resume', 'other'] }) })
  const before = binding.inspect({ ...scope, codeHome: f.directory })
  createdAt = 'reused-pid'
  assert.notEqual(binding.inspect({ ...scope, codeHome: f.directory }).contract, before.contract)
  exact = false
  assert.throws(() => binding.inspect({ ...scope, codeHome: f.directory }), { code: 'PROCESS_IDENTITY_UNCONFIRMED' })
})
test('unavailable existing proxy falls back explicitly and is not respawned on every poll', async t => {
  const f = fixture(t)
  const command = { id: 'request1', requestId: 'request1', target, sentAt: f.now(), message: 'request1' }
  let connections = 0
  const transport = await createCodexTransport({ controlRoot: 'D:/workspace/Vocaflow-AI-Control', repoRoot: process.cwd(), executable: 'fixture-cli',
    targetConfig: { ...scope, codeHome: f.directory },
    rpcFactory: options => {
      connections++
      assert.deepEqual(options.args, ['app-server', 'proxy'])
      return { closed: false, close() {}, initialize: async () => { throw Object.assign(new Error(), { code: 'TRANSPORT_CLOSED' }) } }
    },
    localHistory: { read: async c => correlateHistory(c, rows(c), 'LOCAL_CODEX_STORE_READ_ONLY') },
  })
  for (let i = 0; i < 2; i++) {
    const result = await transport.observe(command)
    assert.equal(result.state, 'ACKED')
    assert.equal(result.officialApi.reason, 'TRANSPORT_CLOSED')
  }
  assert.equal(connections, 1)
})
test('late answer recovers a timed-out request by collection only', async t => {
  const f = fixture(t)
  const { core, transport, sends } = await operational(f)
  const { command } = await core.prepareLeadStatus(actor, 'question1')
  await approve(core, command); await core.dispatch(actor, command.id)
  f.setTime('2026-11-06T07:03:00.000Z')
  await core.poll(actor)
  assert.equal(core.command(actor, command.id).state, 'TIMED_OUT')
  transport.observe = async c => correlateHistory(c, rows(c, { result: true }), 'fixture')
  await core.poll(actor)
  assert.equal(core.command(actor, command.id).state, 'ANSWERED')
  assert.equal(sends(), 1)
})
test('session exit while waiting produces UNKNOWN without duplicate reports or sends', async t => {
  const f = fixture(t)
  let alive = true
  const { core, sends } = await operational(f, { inspect: () => {
    if (!alive) throw Object.assign(new Error(), { code: 'LEAD_BINDING_CHANGED' })
    return { session: target, owner: 'lead', pid: 123, codeHome: f.directory, contract: 'binding-v1' }
  } })
  const { command } = await core.prepareLeadStatus(actor, 'question1')
  await approve(core, command); await core.dispatch(actor, command.id)
  alive = false
  await core.poll(actor)
  const count = core.command(actor, command.id).history.length
  await core.poll(actor)
  assert.equal(core.command(actor, command.id).state, 'UNKNOWN')
  assert.equal(core.command(actor, command.id).history.length, count)
  assert.equal(sends(), 1)
})
