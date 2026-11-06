// scripts/vuda/followup.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { createStore } from './store.mjs'
import { createFollowupPlanner, readPlanArtifact } from './followup.mjs'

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
