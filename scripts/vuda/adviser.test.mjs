// scripts/vuda/adviser.test.mjs
import test, { before, after } from 'node:test'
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
import { evidenceRegistry, checkClaims, compactAdviceSchema, compactRequestSchema, judgmentRequestSchema, decodeJudgmentAdvice, compactOutputBytes, decodeCompactAdvice } from './advice-validation.mjs'
import { readAdviceDiagnostic, diagnosticRetentionMs } from './advice-diagnostics.mjs'
import { createResponseClient, observeResponseUsage, extractResponseOutput } from './interpreter.mjs'
import { findSecrets } from '../../agents/scripts/lib.mjs'

let networkFetch
before(() => { networkFetch = globalThis.fetch; globalThis.fetch = () => assert.fail('OFFLINE TEST: real network forbidden') })
after(() => { globalThis.fetch = networkFetch })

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
    userApprovalRequired: false, unknowns: ['Current product acceptance'], executionForbiddenWhen: ['No explicit message approval'], evidenceRefs: ['$QA', '$VFC'],
    claims: [{ id: 'status', task_id: 'T-0012', field: 'task.status', value: 'COMPLETED', evidence_ids: ['$VFC'], evidence_sha256: ['$VFC'] }] }
  const env = { VUDA_API_ENABLED: '1', VUDA_API_SPEND_APPROVED: '1', OPENAI_API_KEY: 'test-only', VUDA_MODEL: 'test-model',
    VUDA_API_DAILY_USD: '1', VUDA_API_MONTHLY_USD: '2', VUDA_API_INPUT_PER_MILLION: '1', VUDA_API_OUTPUT_PER_MILLION: '2' }
  const calls = []
  const renderJudgment = input => {
    const registry = JSON.parse(input.at(-1).content).evidenceRegistry
    const vfc = registry.find(e => e.source === 'VFC TASK_QUEUE')
    const qa = registry.find(e => e.version === 'T-0012-R1-E01')
    const output = structuredClone(judgment)
    output.evidenceRefs = output.evidenceRefs.map(id => id === '$VFC' ? vfc.id : id === '$QA' ? qa.id : id)
    for (const c of output.claims || []) {
      c.evidence_ids = c.evidence_ids.map(id => id === '$VFC' ? vfc.id : id === '$QA' ? qa.id : id)
      c.evidence_sha256 = c.evidence_sha256.map(id => id === '$VFC' ? vfc.sha256 : id === '$QA' ? qa.sha256 : id)
    }
    return output
  }
  const fetcher = async (url, options) => {
    calls.push({ url, ...JSON.parse(options.body) })
    return { ok: true, json: async () => ({ id: 'resp_test', status: 'completed', usage: { input_tokens: 200, output_tokens: 100 },
      model: 'test-model', output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify(renderJudgment(JSON.parse(options.body).input)) }] }] }) }
  }
  const configured = configureInterpreter({ store, now, env, fetcher })
  const options = { store, now, collectContext, ...configured, responseContract: 'legacy-v1' }
  const advise = createAdviser(options)
  return { directory, file, original, writeQueue, snapshot, store, now, collectContext, judgment, env, calls, configured, options, advise, renderJudgment }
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
  f.judgment.evidenceRefs = ['$VFC']
  f.judgment.approved = true
  await assert.rejects(f.advise(actor, { ...question, conversationId: 'new-1', requestId: 'new-1' }), { code: 'ADVICE_RESPONSE_INVALID' })
  delete f.judgment.approved
  f.judgment.targetExecutor = 'root'
  assert.equal((await f.advise(actor, { ...question, conversationId: 'new-2', requestId: 'new-2' })).policy.action, 'BLOCKED')
  f.judgment.targetExecutor = 'owner'
  const advise = createAdviser({ ...f.options, responseClient: async request => {
    f.snapshot.head = 'c'.repeat(40)
    return { output: JSON.stringify(f.renderJudgment(request.input)) }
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

test('MOCK valid typed claim is supported and raw response/actual model/usage are durably saved first', async t => {
  const f = fixture(t)
  const result = await f.advise(actor, question)
  assert.equal(result.claims[0].state, 'SUPPORTED')
  const diagnostic = readAdviceDiagnostic({ store: f.store, actor, requestId: question.requestId, now: f.now }).diagnostic
  assert.equal(diagnostic.responseId, 'resp_test')
  assert.equal(diagnostic.model, 'test-model')
  assert.equal(diagnostic.responseStatus, 'completed')
  assert.deepEqual(JSON.parse(diagnostic.output), result.modelJudgment)
  assert.equal(diagnostic.usage.input_tokens, 200)
  assert.equal(diagnostic.receivedAt, f.now())
  assert.equal(diagnostic.validation.validatedAt, f.now())
  assert.equal(diagnostic.validation.state, 'CHECKED')
  assert.equal(diagnostic.evidence[0].taskId, 'T-0012')
  assert.match(diagnostic.evidence[0].id, /^EV-T-0012-/)
  assert.equal(diagnostic.outputSha256, sha(diagnostic.output))
  assert.equal(result.freeTextState, 'UNKNOWN')
})

for (const [name, mutate, expectedCode, expectedState] of [
  ['nonexistent ID', j => { j.claims[0].evidence_ids = ['invented-id'] }, 'EVIDENCE_ID_NOT_SENT', 'UNKNOWN'],
  ['other TASK ID', j => { j.claims[0].evidence_ids = [`EV-T-9999-${'a'.repeat(64)}`] }, 'EVIDENCE_TASK_MISMATCH', 'UNKNOWN'],
  ['other TASK claim', j => { j.claims[0].task_id = 'T-9999' }, 'CLAIM_TASK_MISMATCH', 'UNKNOWN'],
  ['wrong SHA', j => { j.claims[0].evidence_sha256 = ['0'.repeat(64)] }, 'EVIDENCE_SHA_MISMATCH', 'UNKNOWN'],
  ['right ID but unsupported content', j => { j.claims[0].field = 'product.current_regression'; j.claims[0].value = true }, 'REFERENCED_CONTENT_DOES_NOT_SUPPORT_FIELD', 'UNSUPPORTED'],
  ['authority contradiction', j => { j.claims[0].value = 'READY' }, 'CLAIM_CONFLICTS_WITH_AUTHORITY', 'CONTRADICTED'],
]) test(`MOCK ${name}: detailed failure and exact safe output survive restart without another call`, async t => {
  const f = fixture(t)
  mutate(f.judgment)
  await assert.rejects(f.advise(actor, question), { code: 'ADVICE_UNGROUNDED' })
  const restartedStore = createStore(path.join(f.directory, 'vuda'))
  const inspected = readAdviceDiagnostic({ store: restartedStore, actor, requestId: question.requestId, now: f.now })
  assert.equal(inspected.state, 'UNKNOWN')
  assert.equal(inspected.diagnostic.validation.stage, 'EVIDENCE')
  assert.equal(inspected.diagnostic.validation.claims[0].state, expectedState)
  const detail = inspected.diagnostic.validation.issues.find(i => i.code === expectedCode)
  assert.ok(detail)
  assert.equal(detail.claimId, 'status')
  assert.match(detail.field, /^claims\[0\]/)
  assert.equal(JSON.parse(inspected.diagnostic.output).claims[0].field, f.judgment.claims[0].field)
  const result = await createAdviser({ ...f.options, store: restartedStore })(actor, question)
  assert.equal(result.duplicate, true)
  assert.equal(result.state, 'UNKNOWN')
  assert.equal(f.calls.length, 1)
  assert.equal(restartedStore.read().commands.length, 0)
})

test('MOCK stale evidence and SHA identity are checked separately from historical QA date', async t => {
  const f = fixture(t)
  const context = await f.collectContext('T-0012')
  const registry = evidenceRegistry(context)
  const current = f.renderJudgment([{ content: JSON.stringify({ evidenceRegistry: registry }) }])
  const before = checkClaims(current, registry, 'T-0012', f.now())
  assert.equal(before.claims[0].state, 'SUPPORTED')
  const later = new Date(Date.parse(f.now()) + 31 * 60000).toISOString()
  const stale = checkClaims(current, registry, 'T-0012', later)
  assert.equal(stale.claims[0].state, 'UNKNOWN')
  assert.ok(stale.issues.some(i => i.code === 'EVIDENCE_STALE'))
  const copied = evidenceRegistry({ ...context, observedAt: later })
  assert.equal(copied[0].id, registry[0].id)
  assert.notEqual(copied[0].verifiedAt, registry[0].verifiedAt)
  registry[0].taskId = 'T-0002'
  assert.ok(checkClaims(current, registry, 'T-0012', f.now()).issues.some(i => i.code === 'EVIDENCE_TASK_MISMATCH'))
})

test('MOCK normal UNKNOWN is valid read-only advice, never creates a draft or approval', async t => {
  const f = fixture(t)
  f.judgment.claims[0].value = null
  f.judgment.claims[0].evidence_ids = []
  f.judgment.claims[0].evidence_sha256 = []
  f.judgment.evidenceRefs = []
  const result = await f.advise(actor, question)
  assert.equal(result.claims[0].state, 'UNKNOWN')
  assert.equal(result.leadInstructionDraft, null)
  assert.equal(result.policy.taskExecutionApproved, false)
  assert.equal(result.approvalCreated, false)
})

test('MOCK missing field is SCHEMA failure and malformed JSON is JSON failure; both retain output', async t => {
  const f = fixture(t)
  delete f.judgment.targetExecutor
  await assert.rejects(f.advise(actor, question), { code: 'ADVICE_RESPONSE_INVALID' })
  let diagnostic = f.store.read().consultations[0].diagnostic
  assert.equal(diagnostic.validation.stage, 'SCHEMA')
  assert.equal(diagnostic.validation.issues[0].field, 'targetExecutor')
  assert.ok(diagnostic.output.includes('decisionType'))
  const advise = createAdviser({ ...f.options, responseClient: async () => ({ output: '{broken-json', responseId: 'resp_broken', model: 'test-model', responseStatus: 'completed' }) })
  await assert.rejects(advise(actor, { ...question, requestId: 'broken-json', conversationId: 'broken-json' }), { code: 'ADVICE_JSON_INVALID' })
  diagnostic = f.store.read().consultations.at(-1).diagnostic
  assert.equal(diagnostic.validation.stage, 'JSON')
  assert.equal(diagnostic.output, '{broken-json')
  assert.equal(diagnostic.responseId, 'resp_broken')
})

test('MOCK receipt write failure and validation commit failure remain nonaccepted after restart', async t => {
  const f = fixture(t)
  let writes = 0
  const failingStore = { read: f.store.read, update: cb => {
    writes++
    if (writes >= 2) throw Error('disk unavailable')
    return f.store.update(cb)
  } }
  const advise = createAdviser({ ...f.options, store: failingStore, responseClient: async request => {
    return { output: JSON.stringify(f.renderJudgment(request.input)), responseId: 'resp_disk' }
  } })
  await assert.rejects(advise(actor, question), { code: 'ADVICE_DIAGNOSTIC_STORAGE_FAILED' })
  const restarted = createAdviser(f.options)
  const result = await restarted(actor, question)
  assert.equal(result.state, 'UNKNOWN')
  assert.equal(result.reason, 'ADVICE_INTERRUPTED_OR_STORAGE_FAILURE')
  assert.equal(result.executionAuthorized, false)
  assert.equal(f.calls.length, 0)

  const g = fixture(t)
  writes = 0
  const receivedStore = { read: g.store.read, update: cb => {
    writes++
    if (writes >= 3) throw Error('disk unavailable')
    return g.store.update(cb)
  } }
  const second = createAdviser({ ...g.options, store: receivedStore, responseClient: async request => ({ output: JSON.stringify(g.renderJudgment(request.input)) }) })
  await assert.rejects(second(actor, question), { code: 'ADVICE_DIAGNOSTIC_STORAGE_FAILED' })
  assert.ok(g.store.read().consultations[0].diagnostic.output)
  const inspected = readAdviceDiagnostic({ store: g.store, actor, requestId: question.requestId, now: g.now })
  assert.equal(inspected.state, 'UNKNOWN')
  assert.equal(inspected.diagnostic.validation.state, 'NOT_VALIDATED')
  assert.equal((await createAdviser(g.options)(actor, question)).state, 'UNKNOWN')
  assert.equal(g.calls.length, 0)
})

test('MOCK sensitive output is redacted before persistence and cannot become accepted advice', async t => {
  const f = fixture(t)
  const token = 'sk-proj-' + 'Z'.repeat(40)
  const raw = `password=private-value ${token} person@example.test 192.0.2.18 C:/Users/PrivatePerson/account.txt`
  const advise = createAdviser({ ...f.options, responseClient: async () => ({ output: raw }) })
  await assert.rejects(advise(actor, question), { code: 'ADVICE_OUTPUT_REDACTED_OR_TOO_LARGE' })
  const persisted = JSON.stringify(f.store.read())
  for (const secret of [token, 'private-value', 'person@example.test', '192.0.2.18', 'PrivatePerson']) assert.ok(!persisted.includes(secret))
  assert.equal(findSecrets(persisted).length, 0)
  assert.equal(f.store.read().consultations[0].diagnostic.outputRedacted, true)
})

test('MOCK diagnostic access is principal-local and expiry removes all payload but prevents replay', async t => {
  const f = fixture(t)
  await f.advise(actor, question)
  assert.throws(() => readAdviceDiagnostic({ store: f.store, actor: { ...actor, principal: 'other' }, requestId: question.requestId, now: f.now }), { code: 'ADVICE_DIAGNOSTIC_NOT_FOUND' })
  assert.throws(() => readAdviceDiagnostic({ store: f.store, actor: { ...actor, channel: 'telegram' }, requestId: question.requestId, now: f.now }), { code: 'ADVICE_LOCAL_IDENTITY_REQUIRED' })
  const expiredNow = () => new Date(Date.parse(f.now()) + diagnosticRetentionMs + 1).toISOString()
  const result = readAdviceDiagnostic({ store: f.store, actor, requestId: question.requestId, now: expiredNow })
  assert.equal(result.diagnostic.expired, true)
  const c = f.store.read().consultations[0]
  assert.equal(c.text, null)
  assert.equal(c.diagnostic.output, undefined)
  assert.equal(c.diagnostic.evidence, undefined)
  assert.equal(c.report.context, undefined)
  assert.equal((await createAdviser({ ...f.options, now: expiredNow })(actor, question)).reason, 'DIAGNOSTIC_EXPIRED')
  assert.equal(f.calls.length, 1)
})

test('MOCK cache-write tokens are priced without double counting; incomplete responses are saved before rejection', async t => {
  const f = fixture(t)
  const request = createResponseClient({ store: f.store, now: f.now,
    config: { apiKey: 'test-only', model: 'test-model', dailyUsd: 1, monthlyUsd: 1, inputPerMillion: 2, outputPerMillion: 10 },
    fetcher: async () => ({ ok: true, json: async () => ({ id: 'resp_incomplete', model: 'test-model', status: 'incomplete',
      usage: { input_tokens: 2429, output_tokens: 989, input_tokens_details: { cache_write_tokens: 2426, cached_tokens: 0 } },
      output: [{ type: 'message', content: [{ type: 'output_text', text: 'partial output' }] }] }) }) })
  let received
  await assert.rejects(request({ input: 'test', instructions: 'JSON', onReceived: receipt => { received = receipt } }), { code: 'API_RESPONSE_INCOMPLETE' })
  assert.equal(received.responseId, 'resp_incomplete')
  assert.equal(received.output, 'partial output')
  assert.equal(received.estimatedUsd, 0.015961)
  assert.equal(f.store.read().usage[0].estimatedUsd, 0.015961)
  assert.equal(f.store.read().usage[0].billingActualUsd, null)
})

function compactFixture(t) {
  const f = fixture(t)
  const wire = { decision: 'ANALYSIS', claims: [
    { field: 'task.status', value: 'COMPLETED', evidence_ids: ['$VFC'] },
    { field: 'qa.result', value: 'fail', evidence_ids: ['$QA'] },
  ], uncertainties: ['현재 QA와 제품 수용은 UNKNOWN'], next_action: 'REPORT_ONLY', approval_required: false }
  const calls = []
  const simulation = { status: 'completed', reason: null, raw: null }
  // Historical quarantined-model replay uses an explicit offline transport, never the live configurator.
  const configured = { apiStatus: { state: 'READY' }, responseClient: createResponseClient({ store: f.store, now: f.now,
    config: { apiKey: 'test-only', model: 'gpt-6.1-sol', dailyUsd: 1, monthlyUsd: 2, inputPerMillion: 1, outputPerMillion: 2 }, fetcher: async (url, options) => {
    const request = JSON.parse(options.body)
    calls.push(request)
    const registry = JSON.parse(request.input.at(-1).content).evidenceRegistry
    const output = structuredClone(wire)
    for (const c of output.claims) c.evidence_ids = c.evidence_ids.map(id => id === '$VFC' ? registry.find(e => e.source === 'VFC TASK_QUEUE').id : id === '$QA' ? registry.find(e => e.version === 'T-0012-R1-E01').id : id)
    simulation.beforeReturn?.()
    let data = { id: 'resp_compact_mock', model: 'gpt-6.1-sol', status: simulation.status,
      incomplete_details: simulation.reason ? { reason: simulation.reason } : null,
      usage: { input_tokens: 100, output_tokens: simulation.status === 'incomplete' ? 2048 : 300 },
      output: [{ type: 'message', content: [{ type: 'output_text', text: simulation.raw ?? JSON.stringify(output) }] }] }
    if (simulation.bodyFactory) data = simulation.bodyFactory(data)
    if (simulation.httpText || simulation.rawHttp !== undefined) return { ok: (simulation.httpStatus || 200) < 400, status: simulation.httpStatus || 200,
      headers: { get: name => { assert.ok(['x-request-id', 'content-type'].includes(name)); return name === 'x-request-id' ? 'req_mock' : 'application/json' } },
      text: async () => { if (simulation.readError) throw Error('mock body read failed'); return simulation.rawHttp ?? JSON.stringify(data) } }
    return { ok: true, json: async () => data }
  } }) }
  const options = { ...f.options, ...configured, responseContract: 'compact-v2' }
  return { ...f, wire, simulation, calls, options, advise: createAdviser(options) }
}

test('MOCK compact strict schema completes two core claims with token headroom and preserves existing evidence checks', async t => {
  const f = compactFixture(t)
  const result = await f.advise(actor, question)
  assert.equal(f.calls[0].text.format.name, 'vuda_compact_advice_v2')
  assert.equal(f.calls[0].text.format.strict, true)
  assert.deepEqual(f.calls[0].text.format.schema, compactRequestSchema(evidenceRegistry(await f.collectContext('T-0012'))))
  assert.equal(compactAdviceSchema.properties.claims.maxItems, 2)
  assert.equal(f.calls[0].max_output_tokens, 2048)
  assert.deepEqual(f.calls[0].reasoning, { effort: 'low' })
  const diagnostic = f.store.read().consultations[0].diagnostic
  assert.ok(Buffer.byteLength(diagnostic.output) < compactOutputBytes)
  assert.deepEqual(JSON.parse(diagnostic.output), result.wireJudgment)
  assert.equal(result.classification.format, 'FORMAT_PASS')
  assert.equal(result.classification.grounding, 'GROUNDING_PASS')
  assert.equal(result.classification.advice, 'ADVICE_UNVERIFIED')
  assert.equal(result.policy.scopeCovered, true)
  assert.equal(result.claims.length, 2)
  assert.ok(result.claims.every(c => c.state === 'SUPPORTED'))
  assert.equal(result.executionAuthorized, false)
  assert.equal(result.approvalCreated, false)
})

test('MOCK maximum compact scalar lengths leave visible-output headroom without claiming a live tokenizer measurement', t => {
  const evidence = `EV-T-${'1'.repeat(26)}-${'a'.repeat(64)}`
  assert.equal(evidence.length, 96)
  const output = { decision: 'RECOMMENDATION', claims: [0, 1].map(() => ({ field: 'a'.repeat(32), value: 'A'.repeat(64), evidence_ids: [evidence] })),
    uncertainties: ['\u0000'.repeat(64), '\u0000'.repeat(64)], next_action: 'PROPOSE_EXISTING_TASK_WORK', approval_required: false }
  const bytes = Buffer.byteLength(JSON.stringify(output))
  assert.ok(bytes <= compactOutputBytes, `encoded upper-bound fixture: ${bytes}`)
  assert.ok(2048 - bytes >= 256)
})

test('MOCK UNKNOWN or omitted material coverage cannot generate a task instruction', async t => {
  const f = compactFixture(t)
  f.wire.decision = 'UNKNOWN'
  f.wire.claims[1].value = null
  f.wire.claims[1].evidence_ids = []
  const result = await f.advise(actor, question)
  assert.equal(result.classification.grounding, 'UNKNOWN')
  assert.equal(result.policy.scopeCovered, false)
  assert.equal(result.leadInstructionDraft, null)
  assert.equal(result.executionAuthorized, false)
  const g = compactFixture(t)
  g.wire.claims[1] = { field: 'task.owner', value: 'owner', evidence_ids: ['$VFC'] }
  const incompleteScope = await g.advise(actor, question)
  assert.ok(incompleteScope.claims.every(c => c.state === 'SUPPORTED'))
  assert.equal(incompleteScope.policy.scopeCovered, false)
  assert.equal(incompleteScope.leadInstructionDraft, null)
})

test('MOCK output truncation is saved before parsing and distinguished from invalid JSON or failed grounding after restart', async t => {
  const f = compactFixture(t)
  f.simulation.status = 'incomplete'
  f.simulation.reason = 'max_output_tokens'
  f.simulation.raw = '{"decision":"ANALYSIS","claims":['
  await assert.rejects(f.advise(actor, question), { code: 'OUTPUT_TRUNCATED' })
  const store = createStore(path.join(f.directory, 'vuda'))
  const saved = readAdviceDiagnostic({ store, actor, requestId: question.requestId, now: f.now }).diagnostic
  assert.equal(saved.output, f.simulation.raw)
  assert.equal(saved.responseId, 'resp_compact_mock')
  assert.equal(saved.incompleteReason, 'max_output_tokens')
  assert.equal(saved.modelOutputTruncated, true)
  assert.equal(saved.validation.category, 'OUTPUT_TRUNCATED')
  assert.equal(saved.validation.issues[0].reason, 'max_output_tokens')
  assert.equal((await createAdviser({ ...f.options, store })(actor, question)).state, 'UNKNOWN')
  assert.equal(f.calls.length, 1)
  const g = compactFixture(t)
  g.simulation.raw = f.simulation.raw
  await assert.rejects(g.advise(actor, question), { code: 'ADVICE_JSON_INVALID' })
  assert.equal(g.store.read().consultations[0].diagnostic.validation.category, 'FORMAT_INVALID')
  const h = compactFixture(t)
  h.wire.claims[0].evidence_ids = [`EV-T-0012-${'0'.repeat(64)}`]
  await assert.rejects(h.advise(actor, question), { code: 'ADVICE_UNGROUNDED' })
  assert.equal(h.store.read().consultations[0].diagnostic.validation.category, 'GROUNDING_FAILED')
})

test('MOCK extra claims, echoed SHA/TASK metadata and unbounded text cannot bypass compact contract', async t => {
  for (const mutate of [
    wire => wire.claims.push(structuredClone(wire.claims[0])),
    wire => { wire.claims[0].evidence_sha256 = ['0'.repeat(64)] },
    wire => { wire.claims[0].task_id = 'T-9999' },
    wire => { wire.uncertainties = ['x'.repeat(81)] },
  ]) {
    const f = compactFixture(t)
    mutate(f.wire)
    await assert.rejects(f.advise(actor, question), { code: 'ADVICE_RESPONSE_INVALID' })
    assert.equal(f.store.read().consultations[0].diagnostic.validation.category, 'FORMAT_INVALID')
    assert.equal(f.store.read().commands.length, 0)
  }
})

test('MOCK compact grounding is not PASS when authoritative HEAD changes during response collection', async t => {
  const f = compactFixture(t)
  f.simulation.beforeReturn = () => { f.snapshot.head = 'c'.repeat(40) }
  const result = await f.advise(actor, question)
  assert.equal(result.policy.authorityChanged, true)
  assert.equal(result.classification.grounding, 'UNKNOWN')
  assert.equal(result.leadInstructionDraft, null)
  assert.equal(result.policy.action, 'BLOCKED')
})

for (const [name, usage, expectedPresence, fieldKind] of [
  ['explicit zeros', { input_tokens: 0, output_tokens: 0, input_tokens_details: { cached_tokens: 0, cache_write_tokens: 0 }, output_tokens_details: { reasoning_tokens: 0 } }, 'OBJECT', 'ZERO'],
  ['null usage', null, 'NULL', 'MISSING'],
  ['missing usage', undefined, 'MISSING', 'MISSING'],
  ['null token fields', { input_tokens: null, output_tokens: null, output_tokens_details: { reasoning_tokens: null } }, 'OBJECT', 'NULL'],
]) test(`MOCK incomplete plus ${name}: HTTP body, original values and UNKNOWN cost survive restart`, async t => {
  const f = compactFixture(t)
  f.simulation.httpText = true
  f.simulation.bodyFactory = data => {
    data.status = 'incomplete'; data.incomplete_details = { reason: 'max_output_tokens' }; data.output = []
    if (usage === undefined) delete data.usage; else data.usage = usage
    return data
  }
  await assert.rejects(f.advise(actor, question), { code: 'OUTPUT_TRUNCATED' })
  const restarted = createStore(path.join(f.directory, 'vuda'))
  const d = readAdviceDiagnostic({ store: restarted, actor, requestId: question.requestId, now: f.now }).diagnostic
  assert.equal(d.transport.source, 'FETCH_HTTP_TEXT_PARSED')
  assert.equal(d.transport.httpStatus, 200)
  assert.equal(d.responseStatus, 'incomplete')
  assert.equal(d.incompleteReason, 'max_output_tokens')
  assert.deepEqual(d.outputItems, [])
  assert.equal(d.extraction.presence, 'ARRAY')
  assert.equal(d.usageObservation.presence, expectedPresence)
  assert.equal(d.usageObservation.fields.input.kind, fieldKind)
  assert.equal(d.estimatedUsd, null)
  assert.equal(d.billingActualUsd, null)
  const raw = JSON.parse(d.transport.rawBody)
  assert.equal(Object.hasOwn(raw, 'usage'), usage !== undefined)
  if (usage !== undefined) assert.deepEqual(raw.usage, usage)
  assert.equal(sha(d.transport.rawBody), d.transport.rawBodySha256)
  assert.deepEqual(d.requestSettings.reasoning, { effort: 'low' })
  assert.equal(d.requestSettings.reasoningModePresence, 'MISSING')
  assert.equal(d.requestSettings.maxOutputTokens, 2048)
  assert.equal(d.requestSettings.textFormat.name, 'vuda_compact_advice_v2')
  const recorded = restarted.read().usage[0]
  assert.equal(recorded.state, 'USAGE_UNKNOWN')
  assert.equal(recorded.inputTokens, fieldKind === 'ZERO' ? 0 : null)
  assert.equal(recorded.estimatedUsd, null)
  assert.ok(recorded.reservedUsd > 0)
  const duplicate = await createAdviser({ ...f.options, store: restarted })(actor, question)
  assert.equal(duplicate.state, 'UNKNOWN')
  assert.equal(duplicate.executionAuthorized, false)
  assert.equal(f.calls.length, 1)
})

test('MOCK all output positions are inspected; reasoning, calls and commentary never become final JSON', async t => {
  const f = compactFixture(t)
  f.simulation.httpText = true
  f.simulation.bodyFactory = data => {
    const final = { ...data.output[0], role: 'assistant', phase: 'final_answer' }
    data.output = [{ type: 'reasoning', summary: [{ type: 'summary_text', text: '{"not":"final"}' }] },
      { type: 'function_call', name: 'untrusted' }, { type: 'message', role: 'assistant', phase: 'commentary', content: [{ type: 'output_text', text: 'not final' }] }, final]
    return data
  }
  const result = await f.advise(actor, question)
  assert.equal(result.classification.grounding, 'GROUNDING_PASS')
  assert.equal(result.executionAuthorized, false)
  const d = f.store.read().consultations[0].diagnostic
  assert.deepEqual(d.extraction.itemTypes, ['reasoning', 'function_call', 'message', 'message'])
  assert.equal(d.extraction.finalMessageCount, 1)
  assert.equal(d.outputItems.length, 4)
  assert.deepEqual(JSON.parse(d.output), result.wireJudgment)
})

for (const [name, output, expectedCode] of [
  ['reasoning only', [{ type: 'reasoning', encrypted_content: 'private-reasoning-cipher', summary: [{ type: 'summary_text', text: '{}' }] }], 'API_FINAL_TEXT_MISSING'],
  ['empty array', [], 'API_FINAL_TEXT_MISSING'],
  ['null output', null, 'API_OUTPUT_SHAPE_INVALID'],
  ['nonstring final text', [{ type: 'message', content: [{ type: 'output_text', text: { value: '{}' } }] }], 'API_OUTPUT_SHAPE_INVALID'],
  ['refusal', [{ type: 'message', content: [{ type: 'refusal', refusal: 'No response' }] }], 'API_MODEL_REFUSAL'],
]) test(`MOCK ${name}: preserve original item shape and block JSON/grounding without coercion`, async t => {
  const f = compactFixture(t)
  f.simulation.httpText = true
  f.simulation.bodyFactory = data => ({ ...data, output })
  await assert.rejects(f.advise(actor, question), { code: expectedCode })
  const d = f.store.read().consultations[0].diagnostic
  assert.equal(d.validation.stage, 'OUTPUT')
  assert.equal(d.validation.category, 'ADVICE_UNVERIFIED')
  assert.equal(d.validation.failureCode, expectedCode)
  assert.equal(d.validation.claims, undefined)
  assert.ok(!JSON.stringify(f.store.read()).includes('private-reasoning-cipher'))
  assert.equal(f.store.read().commands.length, 0)
  assert.equal(f.calls.length, 1)
})

test('MOCK usage observers keep cache/reasoning null and missing distinct, never infer free billing', () => {
  const price = { inputPerMillion: 2, outputPerMillion: 10, cachedInputPerMillion: 0.1, cacheWritePerMillion: 2.5 }
  const data = { usage: { input_tokens: 100, output_tokens: 10, input_tokens_details: { cached_tokens: null }, output_tokens_details: { reasoning_tokens: null } } }
  const observed = observeResponseUsage(data, price)
  assert.equal(observed.fields.cached.kind, 'NULL')
  assert.equal(observed.fields.cacheWrite.kind, 'MISSING')
  assert.equal(observed.fields.reasoning.kind, 'NULL')
  assert.equal(observed.estimatedUsd, null)
  assert.equal(observed.costReason, 'CACHE_BREAKDOWN_UNKNOWN')
  const invalid = observeResponseUsage({ usage: { input_tokens: 'password=private-usage', output_tokens: 1 } }, price)
  assert.equal(invalid.fields.input.kind, 'INVALID')
  assert.ok(!JSON.stringify(invalid).includes('private-usage'))
  assert.equal(observeResponseUsage({ usage: 0 }, price).presence, 'INVALID')
  assert.equal(extractResponseOutput({ output_text: '{}' }).sdkOutputTextPresent, true)
  assert.equal(extractResponseOutput({ output_text: '{}' }).text, '')
})

test('MOCK HTTP and body parse failures are preserved before failure, with safe provenance and no credentials', async t => {
  const f = compactFixture(t)
  f.simulation.httpText = true
  f.simulation.httpStatus = 500
  f.simulation.bodyFactory = data => ({ ...data, status: 'failed', error: { message: 'password=private-response-value' } })
  await assert.rejects(f.advise(actor, question), { code: 'API_HTTP_ERROR' })
  const d = f.store.read().consultations[0].diagnostic
  assert.equal(d.transport.httpStatus, 500)
  assert.equal(d.responseStatus, 'failed')
  assert.equal(d.validation.stage, 'HTTP')
  assert.equal(d.transport.rawBodyRedacted, true)
  assert.ok(!JSON.stringify(f.store.read()).includes('private-response-value'))
  assert.equal(findSecrets(JSON.stringify(f.store.read())).length, 0)
  const g = compactFixture(t)
  g.simulation.rawHttp = '{broken HTTP body'
  await assert.rejects(g.advise(actor, question), { code: 'API_RESPONSE_JSON_INVALID' })
  const saved = g.store.read().consultations[0].diagnostic
  assert.equal(saved.transport.rawBody, '{broken HTTP body')
  assert.equal(saved.transport.parseError, 'API_RESPONSE_JSON_INVALID')
  assert.equal(saved.validation.stage, 'RESPONSE_PARSE')
  assert.equal(saved.estimatedUsd, null)
})

test('MOCK constructed request settings survive transport failure without inventing a response', async t => {
  const f = fixture(t)
  const client = createResponseClient({ store: f.store, now: f.now, config: { apiKey: 'test-only', model: 'gpt-6.1-sol', dailyUsd: 1, monthlyUsd: 1, inputPerMillion: 2, outputPerMillion: 10 },
    fetcher: async () => { throw Error('offline network failure') } })
  await assert.rejects(client({ input: 'test', instructions: 'test', reasoningEffort: 'low', maxOutputTokens: 4096 }), { code: 'API_OUTCOME_UNKNOWN' })
  const record = f.store.read().usage[0]
  assert.equal(record.state, 'UNKNOWN')
  assert.equal(record.requestSettings.maxOutputTokens, 4096)
  assert.equal(record.requestSettings.reasoning.effort, 'low')
  assert.equal(record.requestSettings.reasoningModePresence, 'MISSING')
  assert.ok(!JSON.stringify(record).includes('test-only'))
})

test('MOCK A/B output budgets keep the same compact contract and low effort; B reserves extra tokens before calling', async t => {
  const a = compactFixture(t), b = compactFixture(t)
  await a.advise(actor, question)
  await createAdviser({ ...b.options, maxOutputTokens: 4096 })(actor, question)
  assert.equal(a.calls[0].max_output_tokens, 2048)
  assert.equal(b.calls[0].max_output_tokens, 4096)
  assert.equal(b.calls[0].service_tier, 'default')
  assert.deepEqual(b.calls[0].prompt_cache_options, { ttl: '30m' })
  assert.deepEqual(a.calls[0].reasoning, { effort: 'low' })
  assert.deepEqual(a.calls[0].reasoning, b.calls[0].reasoning)
  assert.deepEqual(a.calls[0].text.format, b.calls[0].text.format)
  assert.equal(b.calls[0].text.format.schema.properties.claims.maxItems, 2)
  const extra = 2048 * b.store.read().usage[0].priceBasis.outputPerMillion / 1e6
  assert.ok(Math.abs(b.store.read().usage[0].reservedUsd - a.store.read().usage[0].reservedUsd - extra) < 1e-9)
  assert.equal(a.store.read().commands.length, 0)
  assert.equal(b.store.read().commands.length, 0)
})

test('MOCK body-read failure retains HTTP metadata and does not fabricate a response body or usage', async t => {
  const f = compactFixture(t)
  f.simulation.httpText = true; f.simulation.readError = true
  await assert.rejects(f.advise(actor, question), { code: 'API_RESPONSE_BODY_READ_FAILED' })
  const d = f.store.read().consultations[0].diagnostic
  assert.equal(d.transport.httpStatus, 200)
  assert.equal(d.transport.rawBody, null)
  assert.equal(d.usageObservation.presence, 'MISSING')
  assert.equal(d.estimatedUsd, null)
  assert.equal(d.validation.stage, 'RESPONSE_PARSE')
})

test('MOCK legacy zero estimate is flagged UNKNOWN on inspection without rewriting retained evidence', async t => {
  const f = compactFixture(t)
  await f.advise(actor, question)
  f.store.update(state => {
    const d = state.consultations[0].diagnostic
    delete d.usageObservation; d.usage = { input_tokens: 0, output_tokens: 0 }; d.estimatedUsd = 0
  })
  const before = JSON.stringify(f.store.read())
  const inspected = readAdviceDiagnostic({ store: f.store, actor, requestId: question.requestId, now: f.now })
  assert.equal(inspected.diagnostic.estimatedUsd, 0)
  assert.equal(inspected.costAssessment.estimatedUsd, null)
  assert.equal(inspected.costAssessment.state, 'UNKNOWN')
  assert.equal(JSON.stringify(f.store.read()), before)
})

test('MOCK wire schema uses exact sent IDs without the rejected regex intersection; local contract remains unchanged', async t => {
  const f = compactFixture(t)
  await f.advise(actor, question)
  const registry = evidenceRegistry(await f.collectContext('T-0012'))
  const schema = f.calls[0].text.format.schema
  assert.deepEqual(schema.required, compactAdviceSchema.required)
  assert.equal(schema.properties.claims.maxItems, 2)
  assert.deepEqual(schema.properties.claims.items.properties.evidence_ids.items, { type: 'string', enum: registry.map(e => e.id) })
  assert.equal(compactAdviceSchema.properties.claims.items.properties.evidence_ids.items.pattern, '^EV-T-[0-9]+-[a-f0-9]{64}$')
  const unknown = { decision: 'UNKNOWN', claims: [{ field: 'qa.result', value: null, evidence_ids: [] }],
    uncertainties: ['No proof'], next_action: 'BLOCKED', approval_required: false }
  assert.equal(decodeCompactAdvice(unknown, registry, 'T-0012', 'owner').claims[0].value, null)
  const foreign = structuredClone(f.wire)
  foreign.claims[0].evidence_ids = ['EV-T-9999-' + 'a'.repeat(64)]
  foreign.claims[1].evidence_ids = []
  foreign.claims[1].value = null
  const result = decodeCompactAdvice(foreign, registry, 'T-0012', 'owner')
  assert.ok(checkClaims(result, registry, 'T-0012', f.now()).issues.some(i => i.code === 'EVIDENCE_TASK_MISMATCH'))
  assert.throws(() => compactRequestSchema([]), { code: 'COMPACT_EVIDENCE_REGISTRY_INVALID' })
  assert.throws(() => compactRequestSchema([{ ...registry[0], id: 'EV-T-9999-' + 'a'.repeat(64) }]), { code: 'COMPACT_EVIDENCE_REGISTRY_INVALID' })
})

test('MOCK replay of actual Terra schema-compilation rejection preserves error and UNKNOWN billing without retry', async t => {
  const f = compactFixture(t)
  const actualError = { error: { message: "Invalid schema for 'text.format.schema': Unable to determine if regex is empty:  (And (SearchRegex /^EV-T-[0-9]+-[a-f0-9]{64}$/) (Regex /(?s:.{0,96})/)). Compilation limits apply to all strict schemas in the request.",
    type: 'invalid_request_error', param: 'text.format.schema', code: 'invalid_json_schema' } }
  f.simulation.rawHttp = JSON.stringify(actualError); f.simulation.httpStatus = 400
  await assert.rejects(f.advise(actor, question), { code: 'API_HTTP_ERROR' })
  const reopened = createStore(path.join(f.directory, 'vuda')), d = reopened.read().consultations[0].diagnostic
  assert.deepEqual(JSON.parse(d.transport.rawBody), actualError)
  assert.equal(d.transport.httpStatus, 400); assert.equal(d.responseId, null)
  assert.equal(d.usageObservation.presence, 'MISSING'); assert.equal(d.estimatedUsd, null)
  assert.equal(d.validation.stage, 'HTTP'); assert.equal(d.validation.category, 'ADVICE_UNVERIFIED')
  const repeated = await createAdviser({ ...f.options, store: reopened })(actor, question)
  assert.equal(repeated.duplicate, true); assert.equal(repeated.state, 'UNKNOWN'); assert.equal(f.calls.length, 1)
})

test('MOCK final compact wire schema has only supported keywords, required objects and bounded enum totals', async t => {
  const f = compactFixture(t), registry = evidenceRegistry(await f.collectContext('T-0012'))
  const schema = compactRequestSchema(registry), allowed = new Set(['type', 'properties', 'additionalProperties', 'required', 'items', 'maxItems', 'anyOf', 'enum', 'pattern'])
  let enumCount = 0, totalStrings = 0, objects = 0
  const inspect = node => {
    for (const key of Object.keys(node)) assert.ok(allowed.has(key), key)
    assert.equal(node.maxLength, undefined)
    if (node.type === 'object') { objects++; assert.equal(node.additionalProperties, false); assert.deepEqual([...node.required].sort(), Object.keys(node.properties).sort()) }
    if (node.enum) { enumCount += node.enum.length; totalStrings += node.enum.reduce((n, v) => n + String(v).length, 0) }
    if (node.properties) for (const [key, value] of Object.entries(node.properties)) { totalStrings += key.length; inspect(value) }
    if (node.items) inspect(node.items)
    for (const child of node.anyOf || []) inspect(child)
  }
  inspect(schema)
  assert.equal(objects, 2); assert.equal(schema.required.length, 5); assert.equal(schema.properties.claims.maxItems, 2)
  assert.ok(enumCount <= 1000); assert.ok(totalStrings <= 120000)
  assert.deepEqual(schema.properties.claims.items.properties.evidence_ids.items.enum, registry.map(e => e.id))
  assert.equal(compactAdviceSchema.properties.claims.items.properties.field.maxLength, 32)
  const long = { decision: 'UNKNOWN', claims: [], uncertainties: ['x'.repeat(65)], next_action: 'BLOCKED', approval_required: false }
  assert.throws(() => decodeCompactAdvice(long, registry, 'T-0012', 'owner'), { code: 'ADVICE_RESPONSE_INVALID' })
})

test('MOCK request-specific enum follows changed source versions without mutating previous schemas', async t => {
  const f = compactFixture(t), oldContext = await f.collectContext('T-0012'), oldRegistry = evidenceRegistry(oldContext)
  const oldSchema = compactRequestSchema(oldRegistry), saved = JSON.stringify(oldSchema)
  f.snapshot.head = 'd'.repeat(40)
  const current = evidenceRegistry(await f.collectContext('T-0012')), next = compactRequestSchema(current)
  const oldGit = oldRegistry.find(e => e.source === 'Git HEAD/rev-list').id
  const newGit = current.find(e => e.source === 'Git HEAD/rev-list').id
  assert.notEqual(oldGit, newGit)
  assert.ok(next.properties.claims.items.properties.evidence_ids.items.enum.includes(newGit))
  assert.ok(!next.properties.claims.items.properties.evidence_ids.items.enum.includes(oldGit))
  assert.equal(JSON.stringify(oldSchema), saved)
})

test('MOCK five-field judgment permits substantive analysis but cannot promote prose to an executable action', async t => {
  const f = compactFixture(t), registry = evidenceRegistry(await f.collectContext('T-0012'))
  const wire = { decision: 'ANALYSIS', claims: [{ field: 'task.status', value: 'COMPLETED', evidence_ids: [registry[0].id] }],
    uncertainties: ['Learner value unverified'], next_action: 'Evidence and alternatives: ' + 'analysis '.repeat(180), approval_required: false }
  const schema = judgmentRequestSchema(registry)
  assert.deepEqual(schema.required, compactAdviceSchema.required)
  assert.equal(schema.properties.claims.maxItems, 2)
  assert.equal(schema.properties.next_action.type, 'string')
  assert.equal(schema.properties.next_action.enum, undefined)
  const decoded = decodeJudgmentAdvice(wire, registry, 'T-0012', 'owner')
  assert.equal(decoded.action, 'REPORT_ONLY')
  assert.equal(decoded.recommendedNextAction, wire.next_action)
  assert.equal(checkClaims(decoded, registry, 'T-0012', f.now()).importantClaimsSupported, true)
  assert.throws(() => decodeJudgmentAdvice({ ...wire, next_action: 'x'.repeat(2001) }, registry, 'T-0012', 'owner'), { code: 'ADVICE_RESPONSE_INVALID' })
})

test('MOCK invalid request timeout is rejected before a reservation or external call', async t => {
  const f = fixture(t)
  const client = createResponseClient({ store: f.store, now: f.now, config: { apiKey: 'test-only', model: 'gpt-6.1-terra', dailyUsd: 1, monthlyUsd: 1, inputPerMillion: 1, outputPerMillion: 5 },
    fetcher: () => assert.fail('No network for invalid timeout') })
  await assert.rejects(client({ input: 'test', instructions: 'test', timeoutMs: 181000 }), { code: 'API_TIMEOUT_INVALID' })
  assert.equal(f.store.read().usage.length, 0)
})
