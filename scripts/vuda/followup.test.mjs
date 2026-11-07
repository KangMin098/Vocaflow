// scripts/vuda/followup.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { createStore } from './store.mjs'
import { createFollowupPlanner, createNextActionPlanner, readPlanArtifact } from './followup.mjs'
import { hash } from './evidence.mjs'
import { leadResponseIssues, judgeLeadAnswer, createCore } from './core.mjs'
import { createReadOnlyConversation } from './conversation.mjs'
import { handleInput } from './adapters.mjs'

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'vuda-followup-'))
  t.after(() => { assert.ok(path.resolve(root).startsWith(path.resolve(os.tmpdir()) + path.sep)); fs.rmSync(root, { recursive: true, force: true }) })
  const git = args => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
  git(['init', '-b', 'main']); git(['-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', 'commit', '--allow-empty', '-m', 'fixture'])
  const head = git(['rev-parse', 'HEAD']), at = '2026-11-07T00:00:00Z'
  fs.mkdirSync(path.join(root, 'state')); fs.mkdirSync(path.join(root, 'verification'))
  fs.writeFileSync(path.join(root, 'verification', 'review.md'), 'Task review APPROVE, goal PARTIAL; not product acceptance.')
  const tasks = [{ id: 'T-0002', status: 'READY', owner: 'owner', session: 'session', contract: 'contract2', hasRun: false, started: false, dependencies: [], approvalRequired: false },
    { id: 'T-0006', status: 'COMPLETED', owner: 'owner', session: 'session', contract: 'contract6', dependencies: [], approvalRequired: false }]
  const queue = { tasks: tasks.map(t => ({ task_id: t.id, status: t.status, review_record: 'verification/review.md', evidence: t.id === 'T-0006' ? [
    { evidence_id: 'fail', result: 'fail', observed_at: '2026-11-05T09:05:10+09:00', command_or_protocol: `tests @${head}`, artifact_path_or_url: 'verification/missing.log' },
    { evidence_id: 'pass', result: 'pass', observed_at: '2026-11-05T01:42:36Z', command_or_protocol: `tests @${head}`, artifact_path_or_url: 'verification/review.md' }] : [] })) }
  const writeQueue = () => fs.writeFileSync(path.join(root, 'state/TASK_QUEUE.json'), JSON.stringify(queue)); writeQueue()
  const store = createStore(path.join(root, 'runtime'))
  store.update(s => { s.consultations = [{ requestId: 'judgment', principal: 'local:test', state: 'ANSWERED', diagnostic: { outputSha256: 'output' },
    report: { classification: { grounding: 'GROUNDING_PASS' }, policy: {}, modelJudgment: { recommendedNextAction: 'Check missing evidence; do not execute.' },
      context: { task: tasks[0], observedAt: '2026-11-06T00:00:00Z', relatedResults: [{ task: 'T-0006', commit: null }] } } }];
    s.commands.push({ id: 'already-sent', task: 'T-0002', principal: 'local:test', sentAt: at, state: 'BLOCKED' }) })
  let calls = 0
  const snapshot = { at, head, tasks }
  const plan = createFollowupPlanner({ store, evidence: () => { calls++; return structuredClone(snapshot) }, controlRoot: root, repoRoot: root, now: () => at })
  return { root, store, tasks, queue, writeQueue, snapshot, plan, actor: { channel: 'local', role: 'approver', principal: 'local:test' }, args: { requestId: 'judgment' } }
}

test('offline stage 4A binds real Git references and review hashes without mutating source/state or granting execution', async t => {
  const f = fixture(t), before = JSON.stringify(f.store.read()), queueBefore = fs.readFileSync(path.join(f.root, 'state/TASK_QUEUE.json'), 'utf8')
  const result = await f.plan(f.actor, f.args), [t2, t6] = result.plans
  assert.equal(result.stage4A, 'PASS'); assert.equal(result.stage4B, 'NOT_AUTHORIZED'); assert.equal(result.source.modelActionQuality, 'UNKNOWN')
  assert.equal(t6.evidence.integration[0].state, 'INCLUDED'); assert.equal(t6.evidence.review.state, 'READ'); assert.match(t6.evidence.review.sha256, /^[a-f0-9]{64}$/)
  assert.deepEqual(t6.evidence.chronology.map(e => e.result), ['fail', 'pass']); assert.equal(t6.evidence.artifacts[0].state, 'MISSING')
  assert.equal(t2.evidence.requests[0].officialAck, 'ACK_PENDING'); assert.equal(t2.evidence.activeRunObserved, false)
  assert.equal(t2.steps[0].action, 'RECONCILE_EXISTING_HANDOFF'); assert.equal(t2.executionAuthorized, false)
  assert.equal(JSON.stringify(f.store.read()), before); assert.equal(fs.readFileSync(path.join(f.root, 'state/TASK_QUEUE.json'), 'utf8'), queueBefore)
  const retry = await f.plan(f.actor, f.args); assert.equal(retry.plans[0].duplicateKey, t2.duplicateKey)
})
test('unverified source or wrong principal cannot generate a plan', async t => {
  const f = fixture(t)
  await assert.rejects(f.plan({ ...f.actor, principal: 'other' }, f.args), { code: 'FOLLOWUP_SOURCE_UNVERIFIED' })
  f.store.update(s => { s.consultations[0].report.classification.grounding = 'UNKNOWN' })
  await assert.rejects(f.plan(f.actor, f.args), { code: 'FOLLOWUP_SOURCE_UNVERIFIED' })
})
test('owner missing blocks drafts; nonexistent commit stays UNKNOWN, not absent', async t => {
  const f = fixture(t); f.tasks[1].owner = null; f.queue.tasks[1].evidence[0].command_or_protocol = 'tests @abcdef123'; f.writeQueue()
  const result = await f.plan(f.actor, f.args)
  assert.equal(result.stage4A, 'BLOCKED'); assert.equal(result.plans[1].evidence.integration[0].state, 'UNKNOWN')
})
test('authority changes during planning block result', async t => {
  const f = fixture(t); let n = 0
  const plan = createFollowupPlanner({ store: f.store, evidence: () => ({ ...f.snapshot, head: ++n === 1 ? f.snapshot.head : 'changed' }), controlRoot: f.root, repoRoot: f.root })
  await assert.rejects(plan(f.actor, f.args), { code: 'FOLLOWUP_AUTHORITY_CHANGED' })
})
test('artifact traversal, absolute paths and symlinks cannot read outside verification', t => {
  const f = fixture(t)
  for (const ref of ['../state/TASK_QUEUE.json', 'verification/../state/TASK_QUEUE.json', 'C:/secrets', 'runtime/state.json']) assert.equal(readPlanArtifact(f.root, ref).state, 'OUT_OF_SCOPE')
  fs.symlinkSync(path.join(f.root, 'runtime'), path.join(f.root, 'verification', 'linked'), 'junction')
  assert.equal(readPlanArtifact(f.root, 'verification/linked/state.json').state, 'LINK_BLOCKED')
})

function nextFixture(t) {
  const f = fixture(t)
  fs.mkdirSync(path.join(f.root, 'goals'))
  fs.mkdirSync(path.join(f.root, 'docs/implementation/learning-outcomes-20261021'), { recursive: true })
  fs.writeFileSync(path.join(f.root, 'goals/PROJECT_GOAL.md'), 'Approved middle-school reading R0; strategy is not acceptance.')
  fs.writeFileSync(path.join(f.root, 'goals/GOAL_ACCEPTANCE_CRITERIA.json'), JSON.stringify({ release_gates: [
    { id: 'R0-CORE-JOURNEY', condition: 'Trial, account linkage, learning, review, unseen transfer, persistence.', required_evidence: ['skip=0 E2E', 'persistent chain'], status: 'not_evaluated' }] }))
  fs.writeFileSync(path.join(f.root, 'state/GOAL_STATUS.json'), JSON.stringify({ goals: { goal: { id: 'goal', level: 3,
    blocking_for_R0: true, status: 'UNKNOWN', reported_only: true, acceptance: [{ criterion_id: 'AC1', condition: 'Reentry evidence', required_evidence: ['trace'] }] } } }))
  fs.writeFileSync(path.join(f.root, 'docs/implementation/learning-outcomes-20261021/FINAL-STATUS.md'), 'Implemented; isolated QA is not full R0 acceptance.')
  Object.assign(f.tasks[0], { goalId: 'goal', ownerAgentAllowed: true, processLive: true, dbMode: 'none',
    worktree: f.root, branch: 'existing', allowedPaths: ['apps/web/**'], forbiddenPaths: [], acceptance: ['Reentry behavior'] })
  f.snapshot.executors = [{ owner: 'independent-review', session: 'existing-root', pid: 1, processLive: false }]
  const evidence = async () => structuredClone(f.snapshot)
  const plan = createNextActionPlanner({ evidence, controlRoot: f.root, repoRoot: f.root,
    inspectTask: () => ({ verified: true, workspaceVerified: true, remainingScopeVerified: true, planEvidenceVerified: true }) })
  return { ...f, evidence, next: plan }
}

test('MOCK no active TASK + unavailable Root + no grant continues goal preparation without writing or sending', async t => {
  const f = nextFixture(t), state = structuredClone(f.store.read()), before = JSON.stringify(state)
  const source = { id: 'received', state: 'ANSWERED_UNVERIFIED', sendAttempts: 1, ackProof: {}, response: {}, validation: { state: 'ANSWERED_UNVERIFIED', issues: ['FACT_INVALID'] } }
  const r = await f.next({ state, principal: f.actor.principal, sourceCommand: source })
  assert.equal(r.preparation, 'AVAILABLE_WITHOUT_ROOT_OR_SEND_AUTHORITY')
  assert.equal(r.rootConnection, 'EXISTING_ROOT_CONNECTION_UNCONFIRMED')
  assert.equal(r.candidate.goalId, 'R0-CORE-JOURNEY'); assert.equal(r.candidate.owner, null)
  assert.equal(r.candidate.relatedGoals[0].existingTasks[0].taskId, 'T-0002')
  assert.equal(r.source.validation, 'ANSWERED_UNVERIFIED'); assert.equal(r.source.reinterpreted, false)
  assert.equal(r.state, 'SAFE_IDLE'); assert.equal(r.approvalNeeded.length, 4)
  assert.deepEqual([r.sentMessages, r.apiCalls, r.createdTask, r.createdCommand], [0, 0, false, false])
  assert.equal(JSON.stringify(state), before)
  assert.deepEqual(await f.next({ state, principal: f.actor.principal, sourceCommand: source }), r)
})

function grantNext(f) {
  const p = { id: 'existing', principal: f.actor.principal, state: 'PLANNED', executionPlans: {} }
  const task = f.tasks[0]
  const plan = { state: 'CANON_REVIEWED', taskContract: task.contract, owner: task.owner, session: task.session,
    workspace: task.worktree, workspaceVerified: true, remainingAcceptance: [0], evidence: ['existing-proof'],
    provenance: 'LOCAL_CANON_REVIEW_NOT_MODEL_APPROVAL', head: f.snapshot.head, files: ['apps/web/reader.ts'], risk: 'MEDIUM' }
  plan.digest = hash(plan); p.executionPlans[task.id] = plan
  const terms = { version: 'VUDA_EXECUTION_V2', packageId: p.id, principal: p.principal, owner: task.owner, target: task.session,
    tasks: [{ id: task.id, contract: task.contract }], actions: ['TASK_HANDOFF'], maxMessages: 1, expires: '2026-11-07T01:00:00Z' }
  p.executionDelegation = { terms, digest: hash(terms), status: 'ACTIVE', reservations: [], operatingReview: { state: 'DIRECT_OWNER_SCOPE_CONFIRMED' } }
  return { commands: [], workPackages: [p] }
}

test('MOCK valid existing delegation prepares exact official route even without Root; never sends itself', async t => {
  const f = nextFixture(t), state = grantNext(f), before = JSON.stringify(state)
  const r = await f.next({ state, principal: f.actor.principal })
  assert.equal(r.state, 'READY_FOR_EXISTING_AUTHORIZED_ROUTE')
  assert.equal(r.selected.taskId, 'T-0002'); assert.equal(r.selected.dispatchPreparation.packageId, 'existing')
  assert.equal(r.executionAuthorized, false); assert.equal(r.sentMessages, 0); assert.equal(JSON.stringify(state), before)
})

test('MOCK expired/revoked/read-only grants, changed scope, exhausted quota and prior handoff never become authority', async t => {
  const f = nextFixture(t)
  for (const mutate of [s => { s.workPackages[0].executionDelegation.terms.expires = f.snapshot.at },
    s => { s.workPackages[0].executionDelegation.status = 'REVOKED' },
    s => { s.workPackages[0].executionDelegation.terms.actions = ['READ_ONLY_STATUS'] },
    s => { s.workPackages[0].executionDelegation.terms.tasks[0].contract = 'changed' },
    s => { s.workPackages[0].executionDelegation.reservations.push('used') },
    s => { s.commands.push({ task: 'T-0002', principal: f.actor.principal, sendAttempts: 1 }) }]) {
    const state = grantNext(f); mutate(state)
    state.workPackages[0].executionDelegation.digest = hash(state.workPackages[0].executionDelegation.terms)
    const r = await f.next({ state, principal: f.actor.principal })
    assert.equal(r.selected, null); assert.equal(r.authority.B, 'NOT_GRANTED'); assert.equal(r.sentMessages, 0)
  }
})

test('MOCK FAIL, pending ACK and accepted-but-unintegrated outcomes produce distinct safe followups', async t => {
  const f = nextFixture(t)
  const failed = await f.next({ sourceCommand: { task: 'T-0002', state: 'FAILED' } })
  assert.equal(failed.source.nextAction, 'PREPARE_OWNER_DIAGNOSIS'); assert.equal(failed.source.draft.owner, 'owner')
  const pending = await f.next({ sourceCommand: { task: 'T-0002', state: 'TIMED_OUT', sendAttempts: 1 } })
  assert.equal(pending.source.nextAction, 'PRESERVE_ACK_PENDING_NO_RESEND')
  f.tasks[0].status = 'COMPLETED'; f.tasks[0].integrated = false
  assert.equal((await f.next({ sourceCommand: { task: 'T-0002', state: 'COMPLETED' } })).source.nextAction, 'CHECK_OFFICIAL_INTEGRATION')
  f.tasks[0].integrated = true
  assert.equal((await f.next({ sourceCommand: { task: 'T-0002', state: 'COMPLETED' } })).source.nextAction, 'REVIEW_NEXT_INDEPENDENT_TASK')
})

test('task-free status uses empty facts; null task remains invalid and UNKNOWN never becomes VERIFIED', () => {
  const empty = { summary: 'No active TASK', facts: [], unknown: [], evidence_origin: 'independent', evidence_refs: [] }
  assert.deepEqual(leadResponseIssues(empty), [])
  assert.equal(leadResponseIssues({ ...empty, facts: [{ task_id: null, status: 'NONE', commit: null }] })[0].code, 'FACT_INVALID')
  assert.equal(judgeLeadAnswer(empty, true, { tasks: [], sources: ['VFC', 'Git'] }).state, 'ANSWERED_UNVERIFIED')
})

test('MOCK live conversation and response notification use the same local planner despite a disconnected transport', async t => {
  const f = nextFixture(t), before = JSON.stringify(f.store.read())
  const core = createCore({ store: f.store, now: () => f.snapshot.at, evidence: f.evidence, nextActionPlanner: f.next,
    readOnlyConversation: createReadOnlyConversation({ repoRoot: f.root, evidence: f.evidence, nextActionPlanner: f.next }) })
  assert.equal((await handleInput(core, f.actor, 'Root가 없어도 다음 업무를 판단해줘')).candidate.goalId, 'R0-CORE-JOURNEY')
  assert.equal(JSON.stringify(f.store.read()), before)
  f.store.update(s => s.commands.push({ id: 'lost', requestId: 'lost', principal: f.actor.principal, state: 'UNKNOWN', task: null,
    sendAttempts: 1, intent: 'lead_status', history: [] }))
  const disconnected = createCore({ store: f.store, now: () => f.snapshot.at, evidence: f.evidence, nextActionPlanner: f.next,
    transport: { inspect() { throw Object.assign(Error(), { code: 'ROOT_UNAVAILABLE' }) }, observe() { throw Error('must not call') } } })
  f.store.update(s => { s.commands.find(c => c.id === 'lost').state = 'QUEUED_REMOTE' })
  const notices = await disconnected.poll(f.actor)
  const result = notices.find(n => n.context?.command === 'lost')
  assert.equal(result.context.nextAction.candidate.goalId, 'R0-CORE-JOURNEY')
  assert.equal(result.context.nextAction.source.nextAction, 'PRESERVE_ACK_PENDING_NO_RESEND')
  assert.equal(f.store.read().commands.find(c => c.id === 'lost').sendAttempts, 1)
})

test('MOCK changed canon during preparation fails closed instead of returning a stale plan', async t => {
  const f = nextFixture(t); let count = 0
  const next = createNextActionPlanner({ controlRoot: f.root, repoRoot: f.root,
    evidence: async () => ({ ...structuredClone(f.snapshot), head: ++count === 1 ? f.snapshot.head : 'b'.repeat(40) }) })
  await assert.rejects(next(), { code: 'FOLLOWUP_AUTHORITY_CHANGED' })
})
