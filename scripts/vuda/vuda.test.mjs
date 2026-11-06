// scripts/vuda/vuda.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { createStore } from './store.mjs'
import { createCore, classify } from './core.mjs'
import { createEvidence } from './evidence.mjs'
import { telegramActor, handleMcp, createTelegram, handleInput } from './adapters.mjs'
import { createInterpreter, configureInterpreter } from './interpreter.mjs'
import { createCodexTransport } from './codex.mjs'
import { createBinding } from './binding.mjs'

const local = { principal: 'user', channel: 'local', role: 'approver' }
const telegram = { ...local, channel: 'telegram' }
const mcp = { ...local, channel: 'mcp', role: 'operator' }
function fixture(t, options = {}) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'vocaflow-vuda-'))
  t.after(() => {
    assert.ok(path.resolve(directory).startsWith(path.resolve(os.tmpdir()) + path.sep))
    fs.rmSync(directory, { recursive: true, force: true })
  })
  const store = createStore(directory)
  let at = '2026-11-06T03:00:00.000Z'
  const now = () => at
  const snapshot = { at, head: 'a'.repeat(40), policy: 'test-policy', sources: ['VFC', 'Git'], unknown: ['QA 원문 미확인'], tasks: [
    { id: 'T-0001', title: '학습 화면', contract: 'contract1', owner: 'existing', session: 'session', agent: 'codex', status: 'READY', processLive: true, approvalRequired: false, dependencies: [], evidenceCount: 0, started: false },
  ] }
  const core = createCore({ store, now, evidence: async () => structuredClone(snapshot), ...options })
  return { core, store, snapshot, now, directory, setTime: value => { at = value } }
}
const submit = (core, text = 'T-0001 원인을 분석해', actor = local) => core.receive(actor, { text })

test('01/03 actual snapshot facts and unknown QA are separated; ACK is not running', async t => {
  const { core } = fixture(t)
  const answer = await submit(core, '지금 개발은 어디까지 진행됐어?')
  assert.equal(answer.facts.tasks[0].started, false)
  assert.deepEqual(answer.inference, [])
  assert.equal(answer.unknown[0], 'QA 원문 미확인')
  assert.equal(classify('DB 상태 알려줘').kind, 'question')
})
test('02 priority command stays bound to exact task and contract', async t => {
  const { core } = fixture(t)
  const result = await submit(core, 'T-0001 최우선으로 진행해')
  assert.equal(result.command.intent, 'prioritize')
  assert.equal(result.command.contract, 'contract1')
  assert.equal(result.command.state, 'QUEUED')
})
test('04 next task blocks unresolved dependencies and non-READY state', async t => {
  const transport = { verified: () => true, send: () => assert.fail('must not send') }
  const { core, snapshot } = fixture(t, { transport })
  snapshot.tasks[0].dependencies = ['T-0002']
  const result = await submit(core, 'T-0001 다음 READY 작업을 연결해')
  assert.equal((await core.dispatch(local, result.command.id)).reason, 'AUTHORITY_CHANGED')
})
test('05/06/13 exact approval target, identity, expiration, and official DB gate', async t => {
  const { core } = fixture(t)
  const result = await submit(core, 'T-0001 DB 변경해')
  const { id, approval } = result.command
  assert.equal(result.command.state, 'AWAITING_APPROVAL')
  const args = { commandId: id, approvalId: approval.id, digest: approval.digest, decision: 'approve' }
  await assert.rejects(core.decide(mcp, args), { code: 'APPROVAL_FORBIDDEN' })
  await assert.rejects(core.decide(local, { ...args, digest: 'wrong' }), { code: 'APPROVAL_TARGET_MISMATCH' })
  assert.equal((await core.decide(local, args)).reason, 'OFFICIAL_APPROVAL_GATE_REQUIRED')
  await assert.rejects(core.decide(local, args), { code: 'APPROVAL_ALREADY_DECIDED' })
})
for (const [decision, expected] of [['reject', 'REJECTED'], ['hold', 'HELD'], ['revise', 'BLOCKED']]) test(`06 ${decision} is persisted without execution`, async t => {
  const { core } = fixture(t)
  const { command } = await submit(core, 'T-0001 DB 변경해')
  assert.equal((await core.decide(local, { commandId: command.id, approvalId: command.approval.id, digest: command.approval.digest, decision })).state, expected)
})
test('06 expired and changed-contract approval cannot be applied', async t => {
  const { core, snapshot, setTime } = fixture(t)
  const { command } = await submit(core, 'T-0001 DB 변경해')
  const args = { commandId: command.id, approvalId: command.approval.id, digest: command.approval.digest, decision: 'approve' }
  snapshot.tasks[0].contract = 'changed'
  await assert.rejects(core.decide(local, args), { code: 'CONTRACT_CHANGED' })
  setTime('2026-11-07T03:00:00.000Z')
  await assert.rejects(core.decide(local, args), { code: 'APPROVAL_EXPIRED' })
})
test('07/11 identical task, contract and intent across channels execute only once', async t => {
  let sent = 0
  const transport = { verified: () => true, send: async () => { sent++; return { queued: true, id: 'receipt' } } }
  const { core } = fixture(t, { transport })
  const a = await submit(core)
  const b = await submit(core, undefined, telegram)
  assert.equal(a.command.id, b.command.id)
  await Promise.all([core.dispatch(local, a.command.id), core.dispatch(telegram, b.command.id)])
  assert.equal(sent, 1)
  assert.equal(core.command(mcp, a.command.id).state, 'QUEUED_REMOTE')
})
test('08 unverified session never sends; lost send response is UNKNOWN and never resent', async t => {
  const { core } = fixture(t)
  const a = await submit(core)
  assert.equal((await core.dispatch(local, a.command.id)).reason, 'EXECUTOR_CONNECTION_UNVERIFIED')
  let sent = 0
  const second = fixture(t, { transport: { verified: () => true, send: async () => { sent++; throw new Error('closed') } } })
  const b = await submit(second.core)
  assert.equal((await second.core.dispatch(local, b.command.id)).state, 'UNKNOWN')
  await second.core.dispatch(local, b.command.id)
  assert.equal(sent, 1)
})
test('09 ACK receipt does not become STARTED without actual VFC start evidence', async t => {
  let command
  const transport = { verified: () => true, send: async () => ({ ack: true, id: 'ack' }), observe: async () => ({ command: command.id, contract: command.contract, state: 'STARTED' }) }
  const { core } = fixture(t, { transport })
  command = (await submit(core)).command
  await core.dispatch(local, command.id)
  await core.poll(local)
  assert.equal(core.command(local, command.id).state, 'ACKED')
})
test('10 proactive question and report preserve task context across channels', async t => {
  const { core, snapshot } = fixture(t)
  await submit(core, '아무거나 해줘')
  assert.equal((await core.poll(telegram))[0].type, 'QUESTION')
  snapshot.tasks[0].status = 'BLOCKED'
  snapshot.tasks[0].blocker = 'VFC_BLOCKER_RECORDED'
  const notices = await core.poll(telegram)
  const report = notices.find(n => n.type === 'BLOCKER')
  assert.equal(report.context.task, 'T-0001')
  core.acknowledgeNotice(telegram, report.id)
  assert.ok(!(await core.poll(telegram)).some(n => n.id === report.id))
  assert.ok((await core.poll(local)).some(n => n.id === report.id))
})
test('12 MCP tools use same core, require request identity and cannot grant approval', async t => {
  const { core } = fixture(t)
  const result = await handleMcp(core, mcp, { jsonrpc: '2.0', method: 'tools/call', params: { name: 'vuda_ask', arguments: { text: '개발 상태 알려줘', requestId: 'mcp-1' } } })
  assert.equal(JSON.parse(result.content[0].text).kind, 'answer')
  await assert.rejects(handleMcp(core, mcp, { jsonrpc: '2.0', method: 'tools/call', params: { name: 'vuda_ask', arguments: { text: '개발 상태 알려줘' } } }), { code: 'REQUEST_ID_REQUIRED' })
})
test('14 restart keeps reservation; malformed state and held writer fail closed', async t => {
  const { core, store, directory } = fixture(t)
  const { command } = await submit(core)
  store.update(state => { state.commands[0].state = 'DISPATCHING' })
  const restarted = createCore({ store, now: () => '2026-11-06T00:00:00Z', evidence: async () => ({ tasks: [] }) })
  assert.equal((await restarted.dispatch(local, command.id)).state, 'DISPATCHING')
  assert.throws(() => store.update(() => { throw new Error('abort') }))
  assert.equal(store.read().commands[0].state, 'DISPATCHING')
  fs.writeFileSync(path.join(directory, 'writer.lock'), 'existing writer')
  assert.throws(() => store.update(() => {}), { code: 'WRITER_BUSY' })
  fs.unlinkSync(path.join(directory, 'writer.lock'))
  fs.writeFileSync(path.join(directory, 'state.json'), 'malformed')
  assert.throws(() => store.read(), { code: 'STATE_UNREADABLE' })
})
test('15 goal conflict requests human decision and competing operations block', async t => {
  const { core } = fixture(t)
  const a = await submit(core)
  assert.equal((await submit(core, 'T-0001 중단해')).command.reason, 'INSTRUCTION_CONFLICT')
  assert.equal((await submit(core, 'T-0001 최상위 목표 변경해')).command.state, 'AWAITING_APPROVAL')
  assert.equal(core.command(local, a.command.id).state, 'QUEUED')
})
test('16 completed task blocks reexecution even with verified transport', async t => {
  const { core, snapshot } = fixture(t)
  snapshot.tasks[0].status = 'COMPLETED'
  assert.equal((await submit(core)).command.reason, 'TASK_TERMINAL')
})
test('completion requires matching commit, VFC evidence and actual Git integration', async t => {
  let command
  const transport = { verified: () => true, send: async () => ({ queued: true, id: 'receipt' }), observe: async () => ({ command: command.id, contract: command.contract, state: 'COMPLETED', phases: ['ACKED', 'STARTED', 'VERIFIED', 'COMPLETED'], commit: 'b'.repeat(40) }) }
  const { core, snapshot } = fixture(t, { transport })
  command = (await submit(core)).command
  await core.dispatch(local, command.id)
  await core.poll(local)
  assert.equal(core.command(local, command.id).state, 'QUEUED_REMOTE')
  Object.assign(snapshot.tasks[0], { status: 'COMPLETED', commit: 'b'.repeat(40), integrated: true, evidenceCount: 1 })
  await core.poll(local)
  assert.equal(core.command(local, command.id).state, 'COMPLETED')
})
test('Telegram pins numeric sender plus private chat and rejects display-name impersonation', () => {
  const config = { userId: '123', chatId: '456', principal: 'user' }
  const message = { from: { id: 123, first_name: 'user' }, chat: { id: 456, type: 'private' } }
  assert.equal(telegramActor(message, config).principal, 'user')
  assert.throws(() => telegramActor({ ...message, from: { id: 789, first_name: 'user' } }, config))
  assert.throws(() => telegramActor({ ...message, chat: { id: 456, type: 'group' } }, config))
})
test('secret-bearing input is rejected and request ID cannot be rebound', async t => {
  const { core } = fixture(t)
  await assert.rejects(submit(core, 'password=private-value'), { code: 'INVALID_OR_SENSITIVE_INPUT' })
  await core.receive(local, { text: '개발 상태 알려줘', requestId: 'same' })
  await assert.rejects(core.receive(local, { text: 'T-0001 중단해', requestId: 'same' }), { code: 'REQUEST_ID_CONFLICT' })
})
test('model cannot invent an execution target absent from the user instruction', async t => {
  const { core, store } = fixture(t, { interpreter: async () => ({ intent: 'analyze', task: 'T-0001' }) })
  const result = await submit(core, '그거 해줘')
  assert.equal(result.kind, 'question')
  assert.equal(store.read().commands.length, 0)
})
test('API usage is measured separately from conservative budget reservation; timeout is not retried', async t => {
  const { store, now, snapshot } = fixture(t)
  let calls = 0
  const config = { apiKey: 'test-only', model: 'configured-model', dailyUsd: 1, monthlyUsd: 2, inputPerMillion: 1, outputPerMillion: 2 }
  const interpret = createInterpreter({ store, now, config, fetcher: async () => {
    calls++
    return { ok: true, json: async () => ({ usage: { input_tokens: 20, output_tokens: 10, output_tokens_details: { reasoning_tokens: 2 } }, output: [{ type: 'message', content: [{ type: 'output_text', text: '{"intent":"analyze","task":"T-0001"}' }] }] }) }
  } })
  assert.equal((await interpret({ text: 'test', snapshot })).intent, 'analyze')
  assert.equal(calls, 1)
  assert.equal(store.read().usage[0].inputTokens, 20)
  const timeout = createInterpreter({ store, now, config, fetcher: async () => { calls++; throw new Error('timeout') } })
  await assert.rejects(timeout({ text: 'test', snapshot }), { code: 'API_OUTCOME_UNKNOWN' })
  assert.equal(calls, 2)
  assert.equal(store.read().usage[1].state, 'UNKNOWN')
  const capped = createInterpreter({ store, now, config: { ...config, dailyUsd: 0.000001 }, fetcher: () => assert.fail('budget must stop call') })
  await assert.rejects(capped({ text: 'test', snapshot }), { code: 'API_BUDGET_EXCEEDED' })
})
test('Telegram adapter uses same persisted state and strips remote task metadata', async t => {
  const { core, store } = fixture(t)
  const sent = []
  const adapter = createTelegram({ core, store, config: { token: 'test-only', userId: '123', chatId: '456', principal: 'user' }, fetcher: async (url, options) => {
    if (url.endsWith('/getUpdates')) return { ok: true, json: async () => ({ ok: true, result: [{ update_id: 1, message: { from: { id: 123 }, chat: { id: 456, type: 'private' }, text: '개발 상태 알려줘' } }] }) }
    sent.push(JSON.parse(options.body))
    return { ok: true, json: async () => ({ ok: true, result: {} }) }
  } })
  await adapter.tick()
  assert.equal(store.read().telegramOffset, 2)
  assert.ok(!sent[0].text.includes('session'))
  assert.ok(!sent[0].text.includes('학습 화면'))
})
test('real Git and fixture VFC project evidence without copying control state', t => {
  const { store, now } = fixture(t)
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'vocaflow-vuda-authority-'))
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }))
  fs.mkdirSync(path.join(directory, 'state'))
  fs.mkdirSync(path.join(directory, 'config'))
  fs.writeFileSync(path.join(directory, 'state/TASK_QUEUE.json'), JSON.stringify({ tasks: [{ task_id: 'T-0001', owner_id: 'a', status: 'READY', approval_required: false }] }))
  fs.writeFileSync(path.join(directory, 'state/OWNERSHIP_REGISTRY.json'), JSON.stringify({ owners: { a: {} } }))
  fs.writeFileSync(path.join(directory, 'config/dev-mode.json'), JSON.stringify({ development_policy: { version: 'fixture' } }))
  const evidence = createEvidence({ controlRoot: directory, repoRoot: process.cwd(), now })()
  assert.match(evidence.head, /^[a-f0-9]{40}$/)
  assert.equal(evidence.tasks[0].started, false)
  assert.equal(store.read().commands.length, 0)
  const short = evidence.head.slice(0, 12)
  fs.writeFileSync(path.join(directory, 'state/TASK_QUEUE.json'), JSON.stringify({ tasks: [
    { task_id: 'T-0001', owner_id: 'a', status: 'COMPLETED', verified_commit: short },
    { task_id: 'T-0002', owner_id: 'a', status: 'COMPLETED', verified_commit: '0'.repeat(40) },
  ] }))
  const resolved = createEvidence({ controlRoot: directory, repoRoot: process.cwd(), now })()
  assert.equal(resolved.tasks[0].commit, evidence.head)
  assert.equal(resolved.tasks[0].recordedCommit, short)
  assert.equal(resolved.tasks[0].integrated, true)
  assert.equal(resolved.tasks[1].commitResolution, 'UNKNOWN')
  assert.equal(resolved.tasks[1].integrated, false)
})
test('local stdio MCP interface runs as a child process with real VFC/Git read access', t => {
  const { directory } = fixture(t)
  const input = [
    { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05' } },
    { jsonrpc: '2.0', method: 'notifications/initialized' },
    { jsonrpc: '2.0', id: 2, method: 'tools/list' },
    { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'vuda_ask', arguments: { text: '현재 개발 상태 알려줘', requestId: 'stdio-live-read' } } },
  ].map(value => JSON.stringify(value)).join('\n') + '\n'
  const output = execFileSync(process.execPath, ['scripts/vuda/cli.mjs', 'mcp'], { input, encoding: 'utf8', timeout: 20000, env: { ...process.env, VUDA_STATE_DIR: directory, VUDA_API_ENABLED: '0', VUDA_CODEX_BIN: '' } })
  const messages = output.trim().split('\n').map(line => JSON.parse(line))
  assert.equal(messages.length, 3)
  assert.equal(messages[1].result.tools.length, 3)
  assert.match(JSON.parse(messages[2].result.content[0].text).facts.head, /^[a-f0-9]{40}$/)
})
test('official Codex adapter verifies live binding and ignores user messages as execution receipts', async () => {
  const target = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee'
  const command = { id: 'command-id', contract: 'contract1', target, task: 'T-0001', intent: 'analyze' }
  const receipt = JSON.stringify({ command: command.id, contract: command.contract, state: 'ACKED' })
  const transport = await createCodexTransport({ controlRoot: 'D:/workspace/Vocaflow-AI-Control', repoRoot: process.cwd(), executable: 'test-only',
    rpcFactory: () => ({ initialize: async () => {}, close() {}, request: async (method, args) => ({ thread: { id: args.threadId, status: { type: 'idle' }, turns: [{ items: [
      { type: 'userMessage', text: receipt.replace('ACKED', 'COMPLETED') }, { type: 'agentMessage', text: receipt },
    ] }] } }) }),
    run: (_executable, args) => { assert.equal(args[0], 'queue'); assert.equal(args[2], target); return `Queued message aaaaaaaa-bbbb-cccc-dddd-111111111111 for thread ${target}` },
  })
  const task = { session: target, agent: 'codex', processLive: true }
  assert.equal(transport.verified(task), false)
  await assert.rejects(transport.probe({ ...task, processLive: false }), { code: 'EXECUTOR_UNBOUND' })
  await transport.probe(task)
  assert.equal(transport.verified(task), true)
  assert.equal((await transport.send(command)).ack, false)
  const observation = await transport.observe(command)
  assert.equal(observation.state, 'ACKED')
  assert.deepEqual(observation.phases, ['ACKED'])
  transport.close()
})
test('Lead self-registration requires current VFC UUID and exact caller PID; expiration and revoke are enforced', t => {
  const { directory, store, now, setTime } = fixture(t)
  const control = path.join(directory, 'control')
  fs.mkdirSync(path.join(control, 'state'), { recursive: true })
  const current = { agent: 'codex', session_id: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee', pid: 123 }
  const file = path.join(control, 'state/OWNERSHIP_REGISTRY.json')
  fs.writeFileSync(file, JSON.stringify({ owners: { lead: { current_session: current } } }))
  const options = { store, controlRoot: control, now, principal: 'user', callerThread: current.session_id, callerPid: 123, processAlive: () => true }
  const binding = createBinding(options)
  assert.throws(() => createBinding({ ...options, callerPid: 456 }).register({ ownerId: 'lead', codeHome: directory }), { code: 'LEAD_SELF_REGISTRATION_REQUIRED' })
  assert.equal(binding.register({ ownerId: 'lead', codeHome: directory }).scope, 'READ_ONLY_PING')
  assert.equal(binding.current().session, current.session_id)
  fs.writeFileSync(file, JSON.stringify({ owners: { lead: { current_session: null } } }))
  assert.throws(() => binding.current(), { code: 'LEAD_BINDING_CHANGED' })
  fs.writeFileSync(file, JSON.stringify({ owners: { lead: { current_session: current } } }))
  setTime('2026-11-06T05:00:00.000Z')
  assert.throws(() => binding.current(), { code: 'LEAD_CONNECTION_NOT_APPROVED' })
  binding.register({ ownerId: 'lead', codeHome: directory })
  binding.revoke()
  assert.throws(() => binding.current(), { code: 'LEAD_CONNECTION_NOT_APPROVED' })
})
test('read-only ping records queue, actual assistant ACK and duplicate suppression separately', async t => {
  let sent = 0
  let message
  let correctNonce = false
  const grant = { id: 'grant', owner: 'lead', session: 'session', expires: '2026-11-06T05:00:00Z' }
  const transport = { binding: () => grant, probe: async () => {}, send: async c => { sent++; message = c; return { queued: true, id: 'queue' } }, observe: async c => ({
    command: c.id, contract: c.contract, bindingId: c.bindingId, nonce: correctNonce ? c.nonce : 'wrong', state: 'ACKED', summary: 'VUDA_PING_ACK',
  }) }
  const { core } = fixture(t, { transport })
  const a = await submit(core, 'Lead 연결 확인해')
  assert.equal(a.command.state, 'QUEUED_REMOTE')
  await core.poll(local)
  assert.equal(core.command(local, message.id).state, 'QUEUED_REMOTE')
  correctNonce = true
  assert.ok((await core.poll(local)).some(n => n.type === 'RESULT'))
  assert.equal(core.command(local, message.id).state, 'ACKED')
  assert.deepEqual(core.command(local, message.id).history.slice(-2).map(h => h.state), ['DELIVERED', 'ACKED'])
  const b = await submit(core, 'Lead 연결 확인해', telegram)
  assert.equal(b.duplicate, true)
  assert.equal(sent, 1)
  assert.equal(core.command(local, message.id).evidence.source, 'OFFICIAL_ASSISTANT_MESSAGE')
})
test('missing Lead approval never probes or queues a message', async t => {
  const { core } = fixture(t)
  assert.equal((await submit(core, 'Lead 연결 확인해')).reason, 'LEAD_CONNECTION_NOT_APPROVED')
})
test('scope consent for ping does not authorize ordinary task execution', async t => {
  const { core } = fixture(t, { transport: { verified: () => true, supports: () => false, send: () => assert.fail('no scope') } })
  const { command } = await submit(core)
  assert.equal((await core.dispatch(local, command.id)).reason, 'CONNECTION_SCOPE_FORBIDDEN')
})
test('unavailable observation becomes UNKNOWN once and reports without resend', async t => {
  const transport = { verified: () => true, send: async () => ({ queued: true, id: 'queue' }), observe: async () => { throw new Error('offline') } }
  const { core } = fixture(t, { transport })
  const { command } = await submit(core)
  await core.dispatch(local, command.id)
  assert.ok((await core.poll(local)).some(n => n.type === 'BLOCKER'))
  assert.equal(core.command(local, command.id).state, 'UNKNOWN')
  const count = core.command(local, command.id).history.length
  await core.poll(local)
  assert.equal(core.command(local, command.id).history.length, count)
})
test('optional API configuration and runtime failures preserve factual local queries', async t => {
  const { store, now } = fixture(t)
  const disabled = configureInterpreter({ store, now, env: { VUDA_API_ENABLED: '1' } })
  assert.equal(disabled.apiStatus.reason, 'API_SPENDING_APPROVAL_REQUIRED')
  const missing = configureInterpreter({ store, now, env: { VUDA_API_ENABLED: '1', VUDA_API_SPEND_APPROVED: '1' } })
  assert.equal(missing.interpreter, null)
  const { core } = fixture(t, { interpreter: async () => { throw Object.assign(new Error(), { code: 'API_BUDGET_EXCEEDED' }) } })
  const result = await submit(core, '개발 상태 알려줘')
  assert.equal(result.kind, 'answer')
  assert.equal(result.api.reason, 'API_BUDGET_EXCEEDED')
  assert.equal(result.facts.tasks[0].id, 'T-0001')
})
test('model risk elevates approval and cannot manufacture a verified answer', async t => {
  const { core } = fixture(t, { interpreter: async () => ({ intent: 'analyze', task: 'T-0001', risk: 'HUMAN_APPROVAL' }) })
  const result = await submit(core, 'T-0001 이것 좀 처리해줘')
  assert.equal(result.command.state, 'AWAITING_APPROVAL')
  assert.equal(result.command.approval.risk, 'API_RISK_ESCALATION')
  const another = fixture(t, { interpreter: async () => ({ intent: 'question', risk: 'AUTO', answer: '미확인 사유는 추가 확인이 필요합니다.' }) })
  const answer = await submit(another.core, '개발 상태 알려줘')
  assert.equal(answer.inference.length, 1)
  assert.equal(answer.facts.tasks[0].status, 'READY')
})
test('natural approval requires the exact displayed command ID; generic approval changes nothing', async t => {
  const { core } = fixture(t)
  const { command } = await submit(core, 'T-0001 DB 변경해')
  assert.equal((await handleInput(core, local, '승인해')).kind, 'question')
  assert.equal(core.command(local, command.id).approval.status, 'PENDING')
  assert.equal((await handleInput(core, local, `${command.id} 보류`)).state, 'HELD')
})
test('natural execution-status question returns the persisted instruction and evidence', async t => {
  const { core } = fixture(t)
  const { command } = await submit(core)
  await core.dispatch(local, command.id)
  const result = await submit(core, '방금 지시 실행 상태 알려줘')
  assert.equal(result.command.id, command.id)
  assert.equal(result.command.state, 'BLOCKED')
})
test('local chat really reads VFC/Git even with API enabled but unconfigured; ping stays blocked', t => {
  const { directory } = fixture(t)
  const input = '현재 개발 진행 상태 알려줘\nT-0001 지연 이유 알려줘\nLead 연결 확인해\n/exit\n'
  const output = execFileSync(process.execPath, ['scripts/vuda/cli.mjs', 'chat'], { input, encoding: 'utf8', timeout: 20000,
    env: { ...process.env, VUDA_STATE_DIR: directory, VUDA_CODEX_BIN: '', VUDA_API_ENABLED: '1', VUDA_API_SPEND_APPROVED: '1', OPENAI_API_KEY: '', VUDA_MODEL: '' } })
  assert.match(output, /Git [a-f0-9]{40}/)
  assert.match(output, /VFC TASK_QUEUE/)
  assert.match(output, /API BLOCKED: API_BUDGET_NOT_CONFIGURED/)
  assert.match(output, /LEAD_CONNECTION_NOT_APPROVED/)
})
test('local chat approval input uses real VFC contract; no DB or Agent execution is attempted', t => {
  const { directory } = fixture(t)
  const env = { ...process.env, VUDA_STATE_DIR: directory, VUDA_CODEX_BIN: '', VUDA_API_ENABLED: '0' }
  const output = execFileSync(process.execPath, ['scripts/vuda/cli.mjs', 'ask', 'T-0001 DB 변경해'], { env, encoding: 'utf8', timeout: 20000 })
  const { command } = JSON.parse(output)
  assert.equal(command.state, 'AWAITING_APPROVAL')
  const answer = execFileSync(process.execPath, ['scripts/vuda/cli.mjs', 'chat'], { input: `${command.id} 거절\n/exit\n`, env, encoding: 'utf8', timeout: 20000 })
  assert.match(answer, /REJECTED/)
  assert.equal(createStore(directory).read().commands[0].approval.status, 'REJECT')
})
