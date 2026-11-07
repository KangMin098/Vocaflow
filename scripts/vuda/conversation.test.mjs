// scripts/vuda/conversation.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { createReadOnlyConversation } from './conversation.mjs'
import { createCore } from './core.mjs'
import { render } from './adapters.mjs'

const question = '현재 Codex Lead 연결 상태와 마지막으로 확인된 ACK 결과를 알려줘.'
const lead = '01a18b1f-557c-7a83-afb7-27129d09e4ef'
const snapshot = { at: '2026-11-06T09:00:00.000Z', head: 'a'.repeat(40), sources: ['VFC', 'Git'],
  executors: [{ owner: 'data-contract', session: lead, pid: 16360, processLive: true }],
  tasks: [{ id: 'T-0002', owner: 'data-contract', session: lead, agent: 'codex', processLive: true, status: 'READY',
    approvalRequired: false, dependencies: [], contract: 'contract' }] }
const make = () => createReadOnlyConversation({ repoRoot: process.cwd(), evidence: async () => structuredClone(snapshot) })

test('accepted ACK context never claims live activity or execution permission', async () => {
  const answer = await make()(question)
  assert.equal(answer.ack.state, 'ACKED')
  assert.equal(answer.lead, lead)
  assert.equal(answer.live.sessionActivity, 'UNVERIFIED')
  assert.equal(answer.generalExecution, 'NOT_ACCEPTED')
  assert.equal(answer.executionAuthority, false)
  assert.match(render(answer), /과거 검증 기록/)
  assert.match(render(answer), /10061/)
  assert.match(render(answer), /재조회 및 VUDA 상태 기록 없음/)
  assert.equal((await make()('Lead 연결 상태 확인해줘')).kind, 'connection_status')
})
test('duplicate connection questions bypass state and API, including after core recreation', async () => {
  const options = { store: { read: () => assert.fail('must not read protected state'), update: () => assert.fail('must not write state') },
    evidence: () => assert.fail('provider owns read-only evidence'), now: () => snapshot.at,
    interpreter: () => assert.fail('no paid API'), transport: { send: () => assert.fail('no send') }, readOnlyConversation: make() }
  const actor = { principal: 'local-user', channel: 'local', role: 'operator' }
  const a = await createCore(options).receive(actor, { text: question, requestId: 'same' })
  const b = await createCore(options).receive(actor, { text: question, requestId: 'same' })
  assert.deepEqual(a, b)
})
test('ordinary task instruction with plan-only qualifier does not create command or consume approval', async () => {
  const answer = await make()('T-0002 작업을 분석해. 실행 전에 계획만 보여줘.')
  assert.equal(answer.kind, 'action_plan')
  assert.equal(answer.createdCommand, false)
  assert.equal(answer.target.session, lead)
  assert.equal(answer.executionAuthority, false)
  assert.match(answer.approval.join(' '), /명시 승인 필요/)
  assert.equal((await make()('실행 전에 계획만 보여줘')).kind, 'question')
})
test('unmet dependency and dead process block the proposed next action', async () => {
  const evidence = async () => ({ ...snapshot, tasks: [{ ...snapshot.tasks[0], dependencies: ['T-9999'], processLive: false }] })
  const answer = await createReadOnlyConversation({ repoRoot: process.cwd(), evidence })('T-0002 다음 행동을 보여줘')
  assert.deepEqual(answer.blockers, ['PROCESS_NOT_LIVE', 'DEPENDENCIES_UNMET'])
})
test('missing accepted record fails closed, without falling back to original protected evidence', async t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'vuda-conversation-'))
  t.after(() => { assert.ok(path.resolve(directory).startsWith(path.resolve(os.tmpdir()) + path.sep)); fs.rmSync(directory, { recursive: true, force: true }) })
  fs.mkdirSync(path.join(directory, 'docs')); fs.writeFileSync(path.join(directory, 'docs/VUDA.md'), 'no accepted record')
  await assert.rejects(createReadOnlyConversation({ repoRoot: directory, evidence: async () => snapshot })(question), { code: 'ACCEPTED_CONNECTION_EVIDENCE_UNREADABLE' })
})
test('real local chat uses live VFC/Git plus accepted ACK, creates no runtime state, and survives restart', t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'vuda-chat-live-'))
  t.after(() => { assert.ok(path.resolve(directory).startsWith(path.resolve(os.tmpdir()) + path.sep)); fs.rmSync(directory, { recursive: true, force: true }) })
  const state = path.join(directory, 'must-not-be-created')
  const env = { ...process.env, VUDA_STATE_DIR: state, VUDA_CODEX_BIN: '', VUDA_LEAD_UUID: '', VUDA_API_ENABLED: '0' }
  for (let run = 0; run < 2; run++) {
    const output = execFileSync(process.execPath, ['scripts/vuda/cli.mjs', 'chat'], { input: question + '\nT-0002 작업을 분석해. 실행 전에 계획만 보여줘.\nRoot가 없어도 다음 업무를 판단해줘.\n/exit\n', env, encoding: 'utf8', timeout: 20000 })
    assert.match(output, /VUDA-PING-20261106-62c1a642-ad0b-482c-9816-faa3b082d72c/)
    assert.match(output, /Git [a-f0-9]{40}/)
    assert.match(output, /실행 전 계획/)
    assert.match(output, /미수용/)
    assert.match(output, /R0-CORE-JOURNEY/)
    assert.match(output, /후속 업무 판단 SAFE_IDLE|후속 업무 판단 READY_FOR_EXISTING_AUTHORIZED_ROUTE/)
    assert.equal(fs.existsSync(state), false)
  }
})
