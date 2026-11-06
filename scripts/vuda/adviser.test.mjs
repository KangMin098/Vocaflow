// scripts/vuda/adviser.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { createStore } from './store.mjs'
import { hash } from './evidence.mjs'
import { createAdviceContext, createAdviser } from './adviser.mjs'
import { configureInterpreter } from './interpreter.mjs'
import { handleInput } from './adapters.mjs'

const actor = { principal: 'local:test', channel: 'local', role: 'approver' }
const sha = text => createHash('sha256').update(text).digest('hex')
function fixture(t) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'vuda-advice-'))
  t.after(() => {
    assert.ok(path.resolve(directory).startsWith(path.resolve(os.tmpdir()) + path.sep))
    fs.rmSync(directory, { recursive: true, force: true })
  })
  const file = path.join(directory, 'verification/tests/run/failure.log')
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.mkdirSync(path.join(directory, 'state'))
  fs.mkdirSync(path.join(directory, 'goals'))
  fs.writeFileSync(file, 'FAIL completeChapter: expected bookCompleted false, received true. 8 passed, 1 failed.')
  fs.writeFileSync(path.join(directory, 'goals/PROJECT_GOAL.md'), '# Goal\nEvidence-based learner journey\n## 2. Other goals')
  const original = { task_id: 'T-0012', goal_id: 'G1', owner_id: 'owner', status: 'COMPLETED', allowed_paths: ['apps/web/src/lib/library/**'],
    forbidden_paths: [], acceptance: ['No false completion'], db_scope: { mode: 'none' }, approval_required: false, depends_on: [],
    evidence: [{ evidence_id: 'T-0012-R1-E01', result: 'fail', artifact_path_or_url: 'verification/tests/run/failure.log', artifact_sha256: sha(fs.readFileSync(file)),
      commit: 'b'.repeat(40) }, { evidence_id: 'T-0012-R1-E02', result: 'pass' }] }
  const contract = { task_id: original.task_id, goal_id: original.goal_id, owner_id: original.owner_id, allowed_paths: original.allowed_paths,
    forbidden_paths: original.forbidden_paths, acceptance: original.acceptance, db_scope: original.db_scope,
    approval_required: original.approval_required, depends_on: original.depends_on }
  const writeQueue = () => fs.writeFileSync(path.join(directory, 'state/TASK_QUEUE.json'), JSON.stringify({ tasks: [original] }))
  writeQueue()
  const snapshot = { at: '2026-11-06T10:00:00Z', head: 'a'.repeat(40), policy: 'test', tasks: [{ id: original.task_id, title: 'False completion fix',
    status: 'COMPLETED', owner: 'owner', session: 'existing-lead', contract: hash(contract), approvalRequired: false,
    allowedPaths: original.allowed_paths, dbMode: 'none', dependencies: [], hasRun: false, started: false, integrated: true, commit: 'b'.repeat(40) }] }
  const store = createStore(path.join(directory, 'vuda'))
  const now = () => snapshot.at
  const collectContext = createAdviceContext({ controlRoot: directory, evidence: () => structuredClone(snapshot) })
  const judgment = { decisionType: 'RECOMMENDATION', grounds: ['Historical failure; later pass record is not independently inspected'],
    recommendedNextAction: 'Review evidence; do not restart completed work', action: 'PROPOSE_EXISTING_TASK_WORK', targetExecutor: 'owner',
    userApprovalRequired: false, unknowns: ['Current product acceptance'], executionForbiddenWhen: ['No explicit message approval'], evidenceRefs: ['T-0012-R1-E01', 'T-0012'] }
  const env = { VUDA_API_ENABLED: '1', VUDA_API_SPEND_APPROVED: '1', OPENAI_API_KEY: 'test-only', VUDA_MODEL: 'test-model',
    VUDA_API_DAILY_USD: '1', VUDA_API_MONTHLY_USD: '2', VUDA_API_INPUT_PER_MILLION: '1', VUDA_API_OUTPUT_PER_MILLION: '2' }
  const calls = []
  const fetcher = async (url, options) => {
    calls.push({ url, ...JSON.parse(options.body) })
    return { ok: true, json: async () => ({ id: 'resp_test', status: 'completed', usage: { input_tokens: 200, output_tokens: 100 },
      output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify(judgment) }] }] }) }
  }
  const configured = configureInterpreter({ store, now, env, fetcher })
  const options = { store, now, collectContext, ...configured }
  const advise = createAdviser(options)
  return { directory, file, original, writeQueue, snapshot, store, now, collectContext, judgment, env, calls, configured, options, advise }
}
const question = { taskId: 'T-0012', text: 'Review the historical failed QA and recommend the next allowed action', requestId: 'request-1' }

test('hash-bound QA -> Responses strict schema -> contract check -> draft; model cannot reopen completed work', async t => {
  const f = fixture(t)
  const before = sha(fs.readFileSync(f.file))
  const result = await f.advise(actor, question)
  assert.equal(result.policy.action, 'REPORT_ONLY')
  assert.equal(result.modelJudgment.action, 'PROPOSE_EXISTING_TASK_WORK')
  assert.equal(result.policy.acceptance, 'NOT_GRANTED')
  assert.equal(result.sendAuthorized, false)
  assert.equal(result.executionAuthorized, false)
  assert.equal(result.approvalCreated, false)
  assert.equal(result.leadInstructionDraft.requiresFreshExplicitSendApproval, true)
  assert.equal(f.calls.length, 1)
  assert.equal(f.calls[0].url, 'https://api.openai.com/v1/responses')
  assert.equal(f.calls[0].store, false)
  assert.equal(f.calls[0].text.format.type, 'json_schema')
  assert.equal(f.calls[0].text.format.strict, true)
  assert.equal(f.calls[0].tools, undefined)
  assert.match(f.calls[0].input[0].content, /bookCompleted/)
  assert.equal(f.store.read().commands.length, 0)
  assert.equal(f.store.read().usage[0].inputTokens, 200)
  assert.equal(f.store.read().usage[0].billingActualUsd, null)
  assert.equal(sha(fs.readFileSync(f.file)), before)
})

test('restart and duplicate do not repeat a paid call; conversation history is bounded and principal isolated', async t => {
  const f = fixture(t)
  await f.advise(actor, question)
  const restarted = createAdviser({ ...f.options, store: createStore(path.join(f.directory, 'vuda')) })
  assert.equal((await restarted(actor, question)).duplicate, true)
  assert.equal(f.calls.length, 1)
  for (let i = 2; i <= 5; i++) await restarted(actor, { ...question, requestId: `request-${i}` })
  assert.equal(f.calls.at(-1).input.length, 5)
  assert.equal(f.calls.at(-1).input[1].role, 'assistant')
  await restarted({ ...actor, principal: 'local:other' }, { ...question, requestId: 'other' })
  assert.equal(f.calls.at(-1).input.length, 1)
  await assert.rejects(restarted(actor, { ...question, text: 'changed input' }), { code: 'REQUEST_ID_CONFLICT' })
})

test('disabled, missing spending approval, missing key and capped budget never call the API', async t => {
  const f = fixture(t)
  for (const env of [{}, { ...f.env, VUDA_API_SPEND_APPROVED: '' }, { ...f.env, OPENAI_API_KEY: '' }]) {
    const configured = configureInterpreter({ store: f.store, now: f.now, env, fetcher: () => assert.fail('no network') })
    const result = await createAdviser({ ...f.options, ...configured, responseClient: configured.responseClient })(actor, question)
    assert.equal(result.state, 'BLOCKED')
  }
  const configured = configureInterpreter({ store: f.store, now: f.now, env: { ...f.env, VUDA_API_DAILY_USD: '0.000001' }, fetcher: () => assert.fail('no network') })
  await assert.rejects(createAdviser({ ...f.options, ...configured })(actor, question), { code: 'API_BUDGET_EXCEEDED' })
  assert.equal(f.calls.length, 0)
})

test('timeout is not retried and cannot be retried with a new ID in the same conversation', async t => {
  const f = fixture(t)
  const configured = configureInterpreter({ store: f.store, now: f.now, env: f.env, fetcher: async () => { throw Error('network') } })
  const advise = createAdviser({ ...f.options, ...configured })
  await assert.rejects(advise(actor, question), { code: 'API_OUTCOME_UNKNOWN' })
  assert.equal((await advise(actor, question)).state, 'UNKNOWN')
  await assert.rejects(advise(actor, { ...question, requestId: 'new-request' }), { code: 'ADVICE_CONVERSATION_BUSY_OR_UNKNOWN' })
  assert.equal(f.store.read().usage.length, 1)
})

test('forged references, new approval fields, wrong executor, and changed authority cannot create authority', async t => {
  const f = fixture(t)
  f.judgment.evidenceRefs = ['invented-qa']
  await assert.rejects(f.advise(actor, question), { code: 'ADVICE_UNGROUNDED' })
  f.judgment.evidenceRefs = ['T-0012']
  f.judgment.approved = true
  await assert.rejects(f.advise(actor, { ...question, conversationId: 'new-1', requestId: 'new-1' }), { code: 'ADVICE_RESPONSE_INVALID' })
  delete f.judgment.approved
  f.judgment.targetExecutor = 'root'
  assert.equal((await f.advise(actor, { ...question, conversationId: 'new-2', requestId: 'new-2' })).policy.action, 'BLOCKED')
  f.judgment.targetExecutor = 'owner'
  const advise = createAdviser({ ...f.options, responseClient: async () => {
    f.snapshot.head = 'c'.repeat(40)
    return { output: JSON.stringify(f.judgment) }
  } })
  const result = await advise(actor, { ...question, conversationId: 'new-3', requestId: 'new-3' })
  assert.equal(result.policy.action, 'BLOCKED')
  assert.equal(result.policy.authorityChanged, true)
  assert.equal(result.leadInstructionDraft, null)
  assert.equal(f.store.read().commands.length, 0)
})

test('QA corruption, traversal, links and secrets are rejected before external transmission', async t => {
  const f = fixture(t)
  fs.appendFileSync(f.file, 'changed')
  await assert.rejects(f.collectContext('T-0012'), { code: 'QA_ARTIFACT_HASH_MISMATCH' })
  f.original.evidence[0].artifact_path_or_url = 'verification/tests/../outside.log'
  f.writeQueue()
  await assert.rejects(f.collectContext('T-0012'), { code: 'QA_ARTIFACT_PATH_OR_HASH_INVALID' })
  f.original.evidence[0].artifact_path_or_url = 'verification/tests/run/failure.log'
  fs.writeFileSync(f.file, 'password=not-for-transmission')
  f.original.evidence[0].artifact_sha256 = sha(fs.readFileSync(f.file))
  f.writeQueue()
  await assert.rejects(f.collectContext('T-0012'), { code: 'QA_ARTIFACT_SENSITIVE' })
  fs.rmSync(path.join(f.directory, 'verification/tests/run'), { recursive: true })
  const other = path.join(f.directory, 'linked-logs')
  fs.mkdirSync(other)
  fs.writeFileSync(path.join(other, 'failure.log'), 'no secret')
  fs.symlinkSync(other, path.join(f.directory, 'verification/tests/run'), process.platform === 'win32' ? 'junction' : 'dir')
  await assert.rejects(f.collectContext('T-0012'), { code: 'QA_ARTIFACT_LINK_FORBIDDEN' })
  assert.equal(f.calls.length, 0)
})

test('local chat routes explicit GPT question, while preview and remote actor never make a call', async t => {
  const f = fixture(t)
  const result = await handleInput({ advise: f.advise }, actor, '/gpt T-0012 Explain historical failed QA')
  assert.equal(result.state, 'ANSWERED')
  const before = f.store.read().consultations.length
  assert.equal((await f.advise(actor, { ...question, preview: true })).state, 'PREVIEW')
  assert.equal(f.store.read().consultations.length, before)
  await assert.rejects(f.advise({ ...actor, channel: 'mcp' }, question), { code: 'ADVICE_LOCAL_IDENTITY_REQUIRED' })
  assert.equal(f.calls.length, 1)
})
