// scripts/vuda/execution.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createStore } from './store.mjs'
import { createCore } from './core.mjs'
import { createCodexTransport } from './codex.mjs'
import { createWorkPackages } from './work-package.mjs'
import { correlateHistory } from './history.mjs'
import { executionTask, assertExecutionCommand } from './execution-policy.mjs'
import { configureDelegate } from './delegate.mjs'
import { contractForTask } from './evidence.mjs'
import { runPackageRuntime } from './runtime.mjs'

const actor = { principal: 'local:fixture', role: 'approver', channel: 'local' }, target = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee'
async function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'vuda-execution-'))
  t.after(() => { assert.ok(path.resolve(root).startsWith(path.resolve(os.tmpdir()) + path.sep)); fs.rmSync(root, { recursive: true, force: true }) })
  const store = createStore(path.join(root, 'state')); let time = '2026-11-07T01:00:00.000Z', calls = 0, reportedCommit = null
  const now = () => time
  const raw = { task_id: 'T-0020', goal_id: 'goal', owner_id: 'lead', allowed_paths: ['apps/web/**'], forbidden_paths: ['supabase/**', '**/*.sql'],
    acceptance: ['Confirmed missing learner behavior with independent evidence'], db_scope: { mode: 'none' }, approval_required: false, depends_on: [] }
  fs.mkdirSync(path.join(root, 'control/state'), { recursive: true }); fs.writeFileSync(path.join(root, 'control/state/TASK_QUEUE.json'), JSON.stringify({ tasks: [raw] }))
  const task = { id: raw.task_id, contract: contractForTask(raw), owner: 'lead', session: target, status: 'READY', dependencies: [],
    acceptance: raw.acceptance, allowedPaths: raw.allowed_paths, forbiddenPaths: raw.forbidden_paths, dbMode: 'none', approvalRequired: false,
    ownerAgentAllowed: true, processLive: true, worktree: root, hasRun: false, started: false }
  const snapshot = { at: now(), head: 'a'.repeat(40), tasks: [task], executors: [{ owner: 'lead', session: target }], sources: ['VFC fixture', 'Git fixture'] }
  const evidence = async () => structuredClone({ ...snapshot, at: now() })
  const binding = { owner: 'lead', session: target, contract: 'binding', pid: 123, codeHome: root }
  const transport = await createCodexTransport({ store, now, repoRoot: root, controlRoot: 'D:/workspace/Vocaflow-AI-Control', executable: 'MOCK',
    binding: { inspect: () => binding }, targetConfig: { ownerId: 'lead', sessionId: target },
    rpcFactory: () => ({ initialize: async () => {}, close() {}, request: async () => ({ data: [] }) }),
    run: (_exe, args) => { calls++; return `Queued message aaaaaaaa-bbbb-cccc-dddd-ffffffffffff for thread ${args[2]}` } })
  transport.observe = async c => !c.sentAt ? { state: 'QUEUED_REMOTE' } : correlateHistory(c, [
    { turnId: 'turn', ordinal: 1, item: { id: 'user', type: 'userMessage', content: [{ type: 'text', text: c.message }] } },
    { turnId: 'turn', ordinal: 2, item: { id: 'ack', type: 'agentMessage', text: JSON.stringify({ request_id: c.id, lead_uuid: target, status: 'ACK' }) } },
    { turnId: 'turn', ordinal: 3, item: { id: 'result', type: 'agentMessage', text: JSON.stringify({ request_id: c.id, lead_uuid: target, status: 'RESULT',
      ...(c.intent === 'task_handoff' ? { task_id: task.id, execution_state: task.status === 'COMPLETED' ? 'COMPLETED' : 'STARTED' } : {}),
      summary: 'MOCK direct-owner review, not global or Root authority.', facts: [{ task_id: task.id, status: task.status, commit: reportedCommit }],
      unknown: [], evidence_origin: 'independent', evidence_refs: ['VFC:T-0020', `Git:${snapshot.head}`] }) } },
  ], 'MOCK_HISTORY')
  const core = createCore({ store, now, evidence, transport })
  const packages = createWorkPackages({ store, evidence, now, core, inspectLead: () => binding,
    inspectTask: (_task, ctx) => ({ verified: true, workspaceVerified: true, planEvidenceVerified: true, remainingScopeVerified: !!store.read().workPackages?.find(p => p.id === ctx.packageId)?.executionPlans?.[task.id] }),
    followup: async () => { throw Object.assign(Error(), { code: 'NO_NEW_PAID_ADVICE' }) } })
  await packages.open(actor, { id: 'work', goal: 'MOCK delivery within an existing contract', taskIds: [task.id] })
  return { root, store, now, task, snapshot, raw, core, packages, transport, binding, calls: () => calls,
    setTime: value => { time = value }, reportCommit: value => { reportedCommit = value } }
}
async function approve(f, apiCalls = 0) {
  const p = await f.packages.proposeExecution(actor, { id: 'work', expires: '2026-11-07T02:00:00.000Z', apiCalls })
  await f.packages.decideExecution(actor, { id: 'work', digest: p.executionDelegation.digest, decision: 'approve' })
}
async function review(f, observeOnly = false) {
  await f.packages.run(actor, { id: 'work', requestEvidence: true }); await f.packages.run(actor, { id: 'work', observeOnly })
  const c = f.store.read().commands.find(c => c.operationAction === 'OPERATIONS_REVIEW')
  await f.packages.reviewOrganization(actor, { id: 'work', requestId: c.id, responseDigest: c.response.rawDigest })
}
async function plan(f) {
  await f.packages.reviewPlan(actor, { id: 'work', taskId: f.task.id, plan: { taskContract: f.task.contract, head: f.snapshot.head, owner: 'lead', session: target,
    workspace: f.root, remainingAcceptance: [0], evidence: [{ source: 'repo', ref: 'docs/failure.md', sha256: 'f'.repeat(64) }],
    files: ['apps/web/learner.ts'], risk: 'MEDIUM', steps: ['Fix only the reviewed learner behavior and run isolated unit tests'], unresolvedContractConflict: false } })
}

test('MOCK V2 is separate from V1 and pending approval cannot send or use an API budget', async t => {
  const f = await fixture(t)
  const v1 = await f.packages.propose(actor, { id: 'work', expires: '2026-11-07T02:00:00.000Z' })
  await f.packages.decide(actor, { id: 'work', digest: v1.delegation.digest, decision: 'approve' })
  const p = await f.packages.proposeExecution(actor, { id: 'work', expires: '2026-11-07T02:00:00.000Z', apiCalls: 3 })
  assert.equal(p.executionDelegation.terms.api.totalUsd, 0.3)
  assert.equal(p.delegation.digest, v1.delegation.digest); assert.equal(p.delegation.status, 'ACTIVE')
  await assert.rejects(f.core.preparePackageOperation(actor, { packageId: 'work', action: 'OPERATIONS_REVIEW' }), { code: 'EXECUTION_GRANT_INVALID' })
  assert.equal(configureDelegate({ store: f.store, now: f.now, executionPackageId: 'work', env: {} }).apiStatus.state, 'BLOCKED')
  assert.equal(f.calls(), 0)
})

test('MOCK operating review precedes direct-owner product handoff; ACK alone does not complete it', async t => {
  const f = await fixture(t); await approve(f)
  await f.packages.run(actor, { id: 'work', requestEvidence: true }); assert.equal(f.calls(), 1)
  await f.packages.run(actor, { id: 'work' })
  const reviewCommand = f.store.read().commands[0]
  await f.packages.reviewOrganization(actor, { id: 'work', requestId: reviewCommand.id, responseDigest: reviewCommand.response.rawDigest })
  await plan(f); await f.packages.run(actor, { id: 'work', requestEvidence: true }); assert.equal(f.calls(), 2)
  const handoff = f.store.read().commands.find(c => c.operationAction === 'TASK_HANDOFF')
  await f.core.poll(actor, { commandId: handoff.id })
  assert.notEqual(f.store.read().commands.find(c => c.id === handoff.id).state, 'COMPLETED')
  f.task.started = true; f.task.hasRun = true; f.task.runStartedAt = f.now(); f.task.status = 'RUNNING'
  await f.core.poll(actor, { commandId: handoff.id }); assert.equal(f.store.read().commands.find(c => c.id === handoff.id).state, 'STARTED')
  f.task.started = false; f.task.status = 'COMPLETED'; f.task.integrated = true; f.task.commit = 'c'.repeat(40); f.task.evidenceCount = 1
  await f.core.poll(actor, { commandId: handoff.id }); assert.notEqual(f.store.read().commands.find(c => c.id === handoff.id).state, 'COMPLETED')
  f.reportCommit(f.task.commit)
  await f.core.poll(actor, { commandId: handoff.id })
  const saved = createStore(path.join(f.root, 'state')).read().commands.find(c => c.id === handoff.id)
  assert.equal(saved.state, 'COMPLETED'); assert.equal(saved.validation.state, 'VERIFIED')
  const r = await f.packages.run(actor, { id: 'work' }); assert.equal(r.report.actualE2E, 'TASK_COMPLETION_VERIFIED_PRODUCT_ACCEPTANCE_SEPARATE')
  assert.equal(r.report.productAcceptance, 'NOT_GRANTED'); assert.equal(f.calls(), 2)
})

for (const violation of ['db', 'owner', 'approval', 'dependency', 'protected-file', 'stale-plan', 'missing-review']) test(`MOCK product gate rejects ${violation}`, async t => {
  const f = await fixture(t); await approve(f); await review(f); await plan(f)
  if (violation === 'db') f.task.dbMode = 'write'
  if (violation === 'owner') f.task.owner = 'other'
  if (violation === 'approval') f.task.approvalRequired = true
  if (violation === 'dependency') f.task.dependencies = ['T-9999']
  if (violation === 'stale-plan') f.snapshot.head = 'b'.repeat(40)
  f.store.update(s => { const p = s.workPackages[0]
    if (violation === 'protected-file') p.executionPlans[f.task.id].files = ['apps/web/src/lib/auth/session.ts']
    if (violation === 'missing-review') p.executionDelegation.operatingReview = null })
  await assert.rejects(f.core.preparePackageOperation(actor, { packageId: 'work', action: 'TASK_HANDOFF', taskId: f.task.id }), { code: 'EXECUTION_TASK_NOT_READY' })
  assert.equal(f.calls(), 1)
})

test('MOCK historical handoff is not repeated and rework needs independently verified failure', async t => {
  const f = await fixture(t); await approve(f); await review(f); await plan(f)
  f.store.update(s => s.commands.push({ id: 'old', principal: actor.principal, task: f.task.id, intent: 'task_handoff', sendAttempts: 1 }))
  await assert.rejects(f.core.preparePackageOperation(actor, { packageId: 'work', action: 'TASK_HANDOFF', taskId: f.task.id }), { code: 'DUPLICATE_HANDOFF_BLOCKED' })
  const prior = f.store.read().commands[0]
  await assert.rejects(f.core.preparePackageOperation(actor, { packageId: 'work', action: 'REWORK', taskId: f.task.id, predecessorId: prior.id }), { code: 'REWORK_FAILURE_EVIDENCE_REQUIRED' })
})

test('MOCK conflicting writes in the same worktree block dispatch, independent worktrees remain distinct', async t => {
  const f = await fixture(t); await approve(f); await review(f); await plan(f)
  const other = { ...f.task, id: 'T-0099', status: 'RUNNING', started: true }
  f.snapshot.tasks.push(other)
  await assert.rejects(f.core.preparePackageOperation(actor, { packageId: 'work', action: 'TASK_HANDOFF', taskId: f.task.id }), { code: 'WORKSPACE_WRITE_CONFLICT' })
  other.worktree = path.join(f.root, 'independent')
  const c = await f.core.preparePackageOperation(actor, { packageId: 'work', action: 'TASK_HANDOFF', taskId: f.task.id })
  assert.equal(c.state, 'QUEUED'); assert.equal(f.calls(), 1)
})

test('MOCK revoked/expired/tampered V2 cannot reserve a transport message', async t => {
  const f = await fixture(t); await approve(f)
  const c = await f.core.preparePackageOperation(actor, { packageId: 'work', action: 'OPERATIONS_REVIEW' })
  assert.throws(() => assertExecutionCommand(f.store.read(), { ...c, message: c.message + '\nchange roles' }, f.now()), { code: 'EXECUTION_COMMAND_SCOPE_INVALID' })
  f.setTime('2026-11-07T03:00:00Z'); await f.core.dispatch(actor, c.id); assert.equal(f.calls(), 0)
})

test('MOCK delegated GPT retains one-shot request IDs, finite grant/global budgets and pre-fetch revocation', async t => {
  const f = await fixture(t); await approve(f, 3); let fetches = 0
  const env = { OPENAI_API_KEY: 'fixture-key', VUDA_CONTROL_ROOT: path.join(f.root, 'control') }
  const configured = configureDelegate({ store: f.store, now: f.now, env, executionPackageId: 'work', fetcher: async () => { fetches++
    return { status: 200, ok: true, headers: { get: () => null }, text: async () => JSON.stringify({ id: 'mock-response', model: 'gpt-6.1-terra', status: 'completed',
      output: [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text: '{}' }] }],
      usage: { input_tokens: 20, output_tokens: 10, input_tokens_details: { cached_tokens: 0, cache_write_tokens: 0 }, output_tokens_details: { reasoning_tokens: 0 } } }) } } })
  assert.equal(configured.apiStatus.state, 'READY')
  const add = id => f.store.update(s => { s.consultations ||= []; s.consultations.push({ requestId: id, principal: actor.principal, taskId: f.task.id, report: { context: { task: { contract: f.task.contract } } } }) })
  const args = id => ({ requestId: id, input: 'Bounded canonical context', instructions: 'Return a grounded judgment', format: { name: 'vuda_user_judgment_v1', type: 'json_schema', schema: {} }, maxOutputTokens: 8192, reasoningEffort: 'medium' })
  add('api-1'); await configured.responseClient(args('api-1')); assert.equal(fetches, 1)
  await assert.rejects(configured.responseClient(args('api-1')), { code: 'API_REQUEST_ALREADY_RESERVED' })
  const g = f.packages.get(actor, 'work').executionDelegation
  await f.packages.decideExecution(actor, { id: 'work', digest: g.digest, decision: 'revoke' })
  add('api-2'); await assert.rejects(configured.responseClient(args('api-2')), { code: 'EXECUTION_GRANT_INVALID' }); assert.equal(fetches, 1)
})

test('runtime survives a new process instance, serializes workers and stops at delegated expiry', async t => {
  const f = await fixture(t)
  const p = await f.packages.propose(actor, { id: 'work', expires: '2026-11-07T01:01:00.000Z' })
  await f.packages.decide(actor, { id: 'work', digest: p.delegation.digest, decision: 'approve' })
  const args = { packages: f.packages, store: f.store, directory: path.join(f.root, 'state'), actor, id: 'work', now: f.now, once: true }
  const a = await runPackageRuntime(args); assert.equal(a.cycles, 1)
  const b = await runPackageRuntime(args); assert.equal(b.cycles, 1)
  f.store.update(s => { s.workPackages[0].runtime = { kind: 'LOCAL_STANDALONE', state: 'RUNNING', pid: process.pid, runId: 'live' } })
  await assert.rejects(runPackageRuntime(args), { code: 'RUNTIME_ALREADY_RUNNING' })
  f.store.update(s => { s.workPackages[0].runtime = { kind: 'LOCAL_STANDALONE', state: 'RUNNING', pid: 9999999, runId: 'dead' } })
  await runPackageRuntime({ ...args, alive: () => false }); assert.equal(f.packages.get(actor, 'work').runtime.state, 'STOPPED')
  const beforeExpiry = f.calls()
  f.setTime('2026-11-07T01:02:00Z')
  const expired = await runPackageRuntime(args); assert.equal(expired.cycles, 0); assert.equal(expired.reason, 'DELEGATION_EXPIRED')
  assert.equal(f.packages.get(actor, 'work').delegation.status, 'EXPIRED'); assert.equal(f.calls(), beforeExpiry)
})

test('MOCK finite delegated API quota rejects a fourth paid attempt before fetch', async t => {
  const f = await fixture(t); await approve(f, 3); let fetches = 0
  const configured = configureDelegate({ store: f.store, now: f.now, executionPackageId: 'work', env: { OPENAI_API_KEY: 'fixture-key', VUDA_CONTROL_ROOT: path.join(f.root, 'control') },
    fetcher: async () => { fetches++; throw Error('MOCK_NETWORK_OUTAGE') } })
  const request = async id => {
    f.store.update(s => { s.consultations ||= []; s.consultations.push({ requestId: id, principal: actor.principal, taskId: f.task.id, report: { context: { task: { contract: f.task.contract } } } }) })
    return configured.responseClient({ requestId: id, input: 'Canonical evidence', instructions: 'Analyze', format: { name: 'vuda_user_judgment_v1' }, maxOutputTokens: 8192, reasoningEffort: 'medium' })
  }
  for (let n = 0; n < 3; n++) await assert.rejects(request(`outage-${n}`), { code: 'API_OUTCOME_UNKNOWN' })
  await assert.rejects(request('fourth'), { code: 'EXECUTION_API_LIMIT' }); assert.equal(fetches, 3)
  assert.ok(f.store.read().usage.every(r => r.state === 'UNKNOWN'))
  assert.equal(f.packages.get(actor, 'work').executionDelegation.apiReservations.length, 3)
})

test('MOCK revocation between global reservation and fetch preserves reservation but makes zero HTTP calls', async t => {
  const f = await fixture(t); await approve(f, 1); let fetches = 0
  f.store.update(s => { s.consultations = [{ requestId: 'race', principal: actor.principal, taskId: f.task.id, report: { context: { task: { contract: f.task.contract } } } }] })
  const configured = configureDelegate({ store: f.store, now: f.now, executionPackageId: 'work', env: { OPENAI_API_KEY: 'fixture-key', VUDA_CONTROL_ROOT: path.join(f.root, 'control') },
    fetcher: async () => { fetches++; throw Error('MUST_NOT_RUN') } })
  const update = f.store.update
  f.store.update = callback => { const result = update(callback)
    if (f.store.read().usage.some(r => r.requestId === 'race')) update(s => { s.workPackages[0].executionDelegation.status = 'REVOKED' })
    return result }
  await assert.rejects(configured.responseClient({ requestId: 'race', input: 'Evidence', instructions: 'Analyze', format: { name: 'vuda_user_judgment_v1' }, maxOutputTokens: 8192, reasoningEffort: 'medium' }), { code: 'EXECUTION_GRANT_INVALID' })
  assert.equal(fetches, 0); assert.equal(f.store.read().usage[0].state, 'BLOCKED_BEFORE_FETCH')
  assert.equal(f.packages.get(actor, 'work').executionDelegation.apiReservations.length, 1)
})

test('MOCK observation collects sent requests but cannot dispatch queued approvals or auto-call GPT', async t => {
  const f = await fixture(t); await approve(f, 1); await review(f, true); await plan(f)
  const c = await f.core.preparePackageOperation(actor, { packageId: 'work', action: 'TASK_HANDOFF', taskId: f.task.id })
  let paid = 0
  f.core.delegate = async () => { paid++; throw Error('MUST_NOT_CALL') }
  const before = f.calls(), grants = JSON.stringify(f.store.read().workPackages[0].executionDelegation)
  const result = await f.packages.run(actor, { id: 'work', observeOnly: true })
  assert.equal(f.calls(), before); assert.equal(paid, 0)
  assert.equal(f.store.read().commands.find(x => x.id === c.id).state, 'QUEUED')
  assert.equal(JSON.stringify(f.store.read().workPackages[0].executionDelegation), grants)
  assert.ok(result.portfolio[0].evidence.some(x => x.result))
  assert.equal(f.store.read().workPackages[0].gptRequests?.length || 0, 0)
  await assert.rejects(f.packages.run(actor, { id: 'work', observeOnly: true, requestEvidence: true }), { code: 'OBSERVATION_ARGUMENTS_INVALID' })
  await assert.rejects(f.packages.run(actor, { id: 'work', observeOnly: true, gptRequest: { requestId: 'forbidden' } }), { code: 'OBSERVATION_ARGUMENTS_INVALID' })
})

test('MOCK standalone observation remains non-dispatching after restart and preserves reservations', async t => {
  const f = await fixture(t); await approve(f, 1); await review(f, true); await plan(f)
  await f.core.preparePackageOperation(actor, { packageId: 'work', action: 'TASK_HANDOFF', taskId: f.task.id })
  const before = f.calls(), grant = JSON.stringify(f.packages.get(actor, 'work').executionDelegation)
  const args = { packages: f.packages, store: f.store, actor, id: 'work', now: f.now, observeOnly: true, once: true }
  await runPackageRuntime(args); await runPackageRuntime(args)
  assert.equal(f.calls(), before); assert.equal(JSON.stringify(f.packages.get(actor, 'work').executionDelegation), grant)
  const runtime = f.packages.get(actor, 'work').runtime
  assert.equal(runtime.observeOnly, true); assert.equal(runtime.recovery.previousState, 'STOPPED')
  assert.equal(runtime.recovery.outcome, 'NORMAL_RESTART')
})

test('MOCK suspension past expiry records an unknown observation gap and never resumes dispatch', async t => {
  const f = await fixture(t); await approve(f)
  const r = await runPackageRuntime({ packages: f.packages, store: f.store, actor, id: 'work', now: f.now, observeOnly: true,
    sleep: async () => f.setTime('2026-11-07T03:00:00.000Z') })
  assert.equal(r.reason, 'DELEGATION_EXPIRED'); assert.equal(r.cycles, 1); assert.equal(f.calls(), 0)
  const saved = createStore(path.join(f.root, 'state')).read().workPackages[0]
  assert.equal(saved.runtime.observationGap.cause, 'UNKNOWN'); assert.equal(saved.runtime.observationGap.executionDuringGap, 'UNKNOWN')
  assert.equal(saved.executionDelegation.status, 'EXPIRED')
})

test('MOCK unchanged observations back off and notify once; stop interrupts the normal timer', async t => {
  const f = await fixture(t); await approve(f)
  const controller = new AbortController(), waits = []; let reports = 0
  await runPackageRuntime({ packages: f.packages, store: f.store, actor, id: 'work', now: f.now, observeOnly: true, signal: controller.signal,
    onReport: () => { reports++ }, sleep: async ms => {
      waits.push(ms); f.setTime(new Date(Date.parse(f.now()) + ms).toISOString())
      if (waits.length === 3) controller.abort()
    } })
  assert.deepEqual(waits, [15000, 60000, 60000]); assert.equal(reports, 1); assert.equal(f.calls(), 0)
  const stop = new AbortController()
  const r = await runPackageRuntime({ packages: f.packages, store: f.store, actor, id: 'work', now: f.now, observeOnly: true,
    signal: stop.signal, onReport: () => stop.abort() })
  assert.equal(r.reason, 'STOP_REQUESTED'); assert.equal(r.cycles, 1)
})

test('MOCK network failure stops with durable error; restart retains grant and does not retry a send', async t => {
  const f = await fixture(t); await approve(f)
  const run = f.packages.run, before = JSON.stringify(f.packages.get(actor, 'work').executionDelegation)
  f.packages.run = async () => { throw Object.assign(Error(), { code: 'MOCK_NETWORK_LOST' }) }
  const args = { packages: f.packages, store: f.store, actor, id: 'work', now: f.now, observeOnly: true, once: true }
  await assert.rejects(runPackageRuntime(args), { code: 'MOCK_NETWORK_LOST' })
  assert.equal(createStore(path.join(f.root, 'state')).read().workPackages[0].runtime.reason, 'MOCK_NETWORK_LOST')
  f.packages.run = run; await runPackageRuntime(args)
  assert.equal(f.packages.get(actor, 'work').runtime.recovery.previousState, 'ERROR')
  assert.equal(f.packages.get(actor, 'work').runtime.recovery.previousReason, 'MOCK_NETWORK_LOST')
  await runPackageRuntime(args)
  assert.equal(f.packages.get(actor, 'work').runtime.lastFailure.reason, 'MOCK_NETWORK_LOST')
  assert.equal(JSON.stringify(f.packages.get(actor, 'work').executionDelegation), before); assert.equal(f.calls(), 0)
})

test('MOCK backward clock is blocked before another collection or send', async t => {
  const f = await fixture(t); await approve(f)
  await assert.rejects(runPackageRuntime({ packages: f.packages, store: f.store, actor, id: 'work', now: f.now, observeOnly: true,
    sleep: async () => f.setTime('2026-11-07T00:59:00.000Z') }), { code: 'RUNTIME_CLOCK_UNTRUSTED' })
  assert.equal(f.packages.get(actor, 'work').runtime.cycles, 1); assert.equal(f.calls(), 0)
})

test('MOCK observation continues an already STARTED task through independently verified completion', async t => {
  const f = await fixture(t); await approve(f); await review(f); await plan(f)
  await f.packages.run(actor, { id: 'work', requestEvidence: true })
  const c = f.store.read().commands.find(c => c.operationAction === 'TASK_HANDOFF')
  f.task.started = true; f.task.hasRun = true; f.task.runStartedAt = f.now(); f.task.status = 'RUNNING'
  await f.packages.run(actor, { id: 'work', observeOnly: true })
  assert.equal(f.store.read().commands.find(x => x.id === c.id).state, 'STARTED')
  const sends = f.calls()
  f.task.started = false; f.task.status = 'COMPLETED'; f.task.integrated = true; f.task.commit = 'c'.repeat(40); f.task.evidenceCount = 1
  f.reportCommit(f.task.commit)
  const restarted = createWorkPackages({ store: f.store, evidence: async () => f.snapshot, now: f.now, core: f.core,
    inspectLead: () => f.binding, inspectTask: () => ({ verified: true, workspaceVerified: true }), followup: async () => { throw Error('UNUSED') } })
  await restarted.run(actor, { id: 'work', observeOnly: true })
  const saved = createStore(path.join(f.root, 'state')).read().commands.find(x => x.id === c.id)
  assert.equal(saved.state, 'COMPLETED'); assert.equal(saved.validation.state, 'VERIFIED'); assert.equal(f.calls(), sends)
})
