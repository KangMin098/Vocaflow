// scripts/vuda/delegate.test.mjs
import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { createStore } from './store.mjs'
import { hash } from './evidence.mjs'
import { configureInterpreter } from './interpreter.mjs'
import { createDelegateContext, configureDelegate, createDelegate, createModelCheck, delegateModels } from './delegate.mjs'
import { handleInput, render } from './adapters.mjs'
import { findSecrets } from '../../agents/scripts/lib.mjs'
import { createAdviser } from './adviser.mjs'

let realFetch
before(() => { realFetch = globalThis.fetch; globalThis.fetch = () => assert.fail('No external API allowed') })
after(() => { globalThis.fetch = realFetch })
const actor = { channel: 'local', role: 'approver', principal: 'local:test' }
const at = '2026-11-06T14:00:00.000Z'
function fixture(t, stage = 'judgment') {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'vuda-delegate-'))
  t.after(() => { assert.ok(path.resolve(root).startsWith(path.resolve(os.tmpdir()) + path.sep)); fs.rmSync(root, { recursive: true }) })
  for (const folder of ['state', 'goals', 'docs']) fs.mkdirSync(path.join(root, folder))
  const task = { task_id: 'T-0002', goal_id: 'G1', owner_id: 'existing-owner', status: 'READY', allowed_paths: ['docs/audit/**'], forbidden_paths: ['apps/**'],
    acceptance: ['Return independent evidence'], db_scope: { mode: 'read' }, approval_required: true, depends_on: [], evidence: [] }
  const { task_id, goal_id, owner_id, allowed_paths, forbidden_paths, acceptance, db_scope, approval_required, depends_on } = task
  const contract = hash({ task_id, goal_id, owner_id, allowed_paths, forbidden_paths, acceptance, db_scope, approval_required, depends_on })
  fs.writeFileSync(path.join(root, 'state/TASK_QUEUE.json'), JSON.stringify({ tasks: [task] }))
  for (const name of ['PROJECT_GOAL.md', 'PRODUCT_STRATEGY.md']) fs.writeFileSync(path.join(root, 'goals', name), '# Approved goal\nLearner transfer, not QA alone.\n## 2. Details')
  fs.writeFileSync(path.join(root, 'goals/GOAL_ACCEPTANCE_CRITERIA.json'), JSON.stringify({ document_status: 'approved_strategy_not_product_acceptance', release_gates: [{ id: 'TRANSFER', condition: 'Unseen learner assessment' }] }))
  for (const name of ['LIBRARY_PIPELINE.md', 'CSAT_LEARNER_DELIVERY.md', 'LEARNING_MODEL.md']) fs.writeFileSync(path.join(root, 'docs', name), '# Canon\nLCP ACP VCB: rights, provenance and learner evidence required.')
  const snapshot = { at, head: 'a'.repeat(40), policy: 'test', executors: [{ owner: 'existing-owner', session: 'existing-session' }],
    tasks: [{ id: task.task_id, title: 'Read-only audit', status: task.status, owner: task.owner_id, session: 'existing-session', contract,
      allowedPaths: task.allowed_paths, approvalRequired: true, dbMode: 'read', dependencies: [], hasRun: false, started: false, integrated: false, commit: null }] }
  const store = createStore(path.join(root, 'runtime'))
  store.update(s => s.commands.push({ id: 'historical-request', requestId: 'historical-request', principal: actor.principal, task: 'T-0002', state: 'ANSWERED_UNVERIFIED',
    response: { summary: 'Rephrased checkpoint; no independent lookup', unknown: ['Commit proof absent'] }, verifiedFacts: [{ task: 'T-0002', status: 'READY (supplied)', verified: false }] }))
  const now = () => at
  const collectContext = createDelegateContext({ controlRoot: root, repoRoot: root, evidence: () => structuredClone(snapshot), store, principal: actor.principal })
  const env = { VUDA_DELEGATE_STAGE: stage, VUDA_DELEGATE_SPEND_APPROVED: '1', VUDA_DELEGATE_APPROVED_REQUEST_ID: 'approved-once',
    OPENAI_API_KEY: 'test-only', VUDA_API_DAILY_USD: '1', VUDA_API_MONTHLY_USD: '2' }
  const calls = [], simulation = { change: null, empty: false }
  const fetcher = async (_url, options) => {
    const body = JSON.parse(options.body); calls.push(body)
    let output = 'A software test compares observed behavior with an expected outcome.'
    if (stage !== 'text') {
      const { evidenceRegistry: registry } = JSON.parse(body.input.at(-1).content)
      const fields = ['task.status', 'lead.state']
      const claims = fields.map((field, n) => { const e = registry.find(e => Object.hasOwn(e.facts, field)); return {
        id: `C${n}`, task_id: 'T-0002', field, value: e.facts[field], evidence_ids: [e.id], evidence_sha256: [e.sha256] } })
      const response = { decisionType: 'RECOMMENDATION', grounds: ['Checkpoint repetition does not prove independent work.', 'Compare existing records before choosing the next action.'],
        recommendedNextAction: 'Request missing independent evidence as a read-only proposal.', action: 'REQUEST_READ_ONLY_STATUS', targetExecutor: 'existing-owner',
        userApprovalRequired: false, unknowns: ['Actual execution and learner value'], executionForbiddenWhen: ['No fresh message approval'], evidenceRefs: claims.flatMap(c => c.evidence_ids), claims }
      simulation.change?.(response, registry)
      output = JSON.stringify({ decision: response.decisionType,
        claims: response.claims.map(({ field, value, evidence_ids }) => ({ field, value, evidence_ids })),
        uncertainties: response.unknowns, next_action: [...response.grounds, response.recommendedNextAction].join(' '), approval_required: response.userApprovalRequired })
    }
    return { ok: true, status: 200, text: async () => JSON.stringify({ id: 'resp_mock', model: body.model, status: simulation.empty ? 'incomplete' : 'completed',
      incomplete_details: simulation.empty ? { reason: 'max_output_tokens' } : null,
      output: simulation.empty ? [] : [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text: output }] }],
      usage: { input_tokens: simulation.empty ? 0 : 100, output_tokens: simulation.empty ? 0 : 20,
        input_tokens_details: { cached_tokens: 0, cache_write_tokens: 0 }, output_tokens_details: { reasoning_tokens: 0 } } }) }
  }
  const configured = configureDelegate({ store, now, env, fetcher })
  const options = { store, now, collectContext, ...configured }
  return { root, task, snapshot, store, now, collectContext, env, fetcher, calls, simulation, options,
    run: createDelegate(options), check: createModelCheck(options) }
}
const question = { taskId: 'T-0002', text: '결과의 근거 부족을 분석하고 다음 행동과 전달 초안을 작성해줘.', requestId: 'approved-once' }

test('MOCK context separates goals, policies, live work and historical unverified reports without requiring failed QA', async t => {
  const f = fixture(t), before = hash(f.store.read()), context = await f.collectContext('T-0002')
  assert.equal(context.qa, null)
  assert.equal(context.documents.length, 6)
  assert.ok(context.documents.every(d => /^[a-f0-9]{64}$/.test(d.sha256)))
  assert.equal(context.leadReports[0].independentlyVerified, false)
  assert.equal(context.layers.currentWork.candidates[0].id, 'T-0002')
  assert.equal(hash(f.store.read()), before)
  assert.equal(findSecrets(JSON.stringify(context)).length, 0)
})

test('MOCK configurable models have separate prices; quarantined Sol and old consent cannot activate the delegate', t => {
  const f = fixture(t)
  for (const model of Object.keys(delegateModels)) {
    const c = configureDelegate({ ...f.options, env: { ...f.env, VUDA_DELEGATE_MODEL: model, VUDA_DELEGATE_MAX_USD: '1' }, fetcher: f.fetcher })
    assert.equal(c.apiStatus.state, 'READY'); assert.equal(c.plan.model, model)
  }
  assert.equal(configureDelegate({ ...f.options, env: { VUDA_API_SPEND_APPROVED: '1' } }).apiStatus.reason, 'DELEGATE_SINGLE_CALL_APPROVAL_REQUIRED')
  assert.equal(configureDelegate({ ...f.options, env: { VUDA_DELEGATE_MODEL: 'gpt-6.1-sol' } }).apiStatus.reason, 'MODEL_QUARANTINED_EMPTY_OUTPUT')
  assert.equal(configureInterpreter({ ...f.options, env: { VUDA_MODEL: 'gpt-6.1-sol', VUDA_API_ENABLED: '1', VUDA_API_SPEND_APPROVED: '1' } }).apiStatus.reason, 'MODEL_QUARANTINED_EMPTY_OUTPUT')
  assert.equal(configureDelegate({ ...f.options, env: { ...f.env, VUDA_DELEGATE_MODEL: 'gpt-6-astra' } }).apiStatus.reason, 'DELEGATE_REQUEST_COST_EXCEEDED')
  assert.equal(f.calls.length, 0)
})

test('MOCK stage 1 sends only a tiny plain-text question, persists output, and never advances or retries', async t => {
  const f = fixture(t, 'text'), report = await f.check(actor, { requestId: 'approved-once' })
  assert.equal(report.textCompletion, 'COMPLETE_TEXT_RECEIVED'); assert.equal(report.advice, 'NOT_EVALUATED')
  assert.equal(f.calls.length, 1); assert.equal(f.calls[0].text, undefined); assert.equal(f.calls[0].prompt_cache_options, undefined)
  assert.equal(f.calls[0].input.includes('Vocaflow'), false); assert.equal(f.calls[0].model, 'gpt-6.1-terra')
  assert.equal(f.calls[0].reasoning.effort, 'none'); assert.equal(report.modelPlan.worstUsd, 0.01024)
  const restarted = createModelCheck({ ...f.options, store: createStore(path.join(f.root, 'runtime')) })
  assert.equal((await restarted(actor, { requestId: 'approved-once' })).duplicate, true)
  assert.equal(f.calls.length, 1); assert.equal(f.store.read().commands.length, 1)
})

test('MOCK empty incomplete text retains original body and UNKNOWN cost, no model fallback', async t => {
  const f = fixture(t, 'text'); f.simulation.empty = true
  await assert.rejects(f.check(actor, { requestId: 'approved-once' }), { code: 'OUTPUT_TRUNCATED' })
  const c = f.store.read().consultations[0]
  assert.deepEqual(JSON.parse(c.diagnostic.transport.rawBody).output, [])
  assert.equal(c.diagnostic.estimatedUsd, null); assert.equal(c.state, 'UNKNOWN'); assert.equal(f.calls.length, 1)
  assert.equal((await f.check(actor, { requestId: 'approved-once' })).duplicate, true)
})

test('MOCK scope, budget and request identity fail closed before any network request', async t => {
  const f = fixture(t, 'text')
  await assert.rejects(f.check(actor, { requestId: 'another-id' }), { code: 'DELEGATE_REQUEST_NOT_APPROVED' })
  assert.equal(f.calls.length, 0)
  const g = fixture(t)
  const configured = configureDelegate({ ...g.options, env: { ...g.env, VUDA_DELEGATE_INPUT_TOKENS: '100' }, fetcher: g.fetcher })
  await assert.rejects(createDelegate({ ...g.options, ...configured })(actor, question), { code: 'DELEGATE_REQUEST_COST_EXCEEDED' })
  assert.equal(g.calls.length, 0)
})

for (const scenario of ['insufficient_result', 'design_goal_conflict', 'QA_without_learner_value', 'priority_conflict', 'technical_alternatives', 'ambiguous_authority']) {
  test(`MOCK judgment contract: ${scenario}; prose is inference, never automatic acceptance or execution`, async t => {
    const f = fixture(t)
    if (scenario === 'design_goal_conflict') f.simulation.change = r => { r.recommendedNextAction = '최상위 목표 변경 여부를 사용자에게 상신'; r.userApprovalRequired = true }
    if (scenario === 'QA_without_learner_value') f.simulation.change = r => { r.unknowns = ['QA pass alone does not prove learner transfer.'] }
    if (scenario === 'priority_conflict') f.simulation.change = r => { r.recommendedNextAction = 'Compare dependencies of existing candidates; unknown priorities need evidence.' }
    if (scenario === 'technical_alternatives') f.simulation.change = r => { r.grounds = ['Option A reuses existing records.', 'Option B requires new infrastructure and independent evidence.'] }
    if (scenario === 'ambiguous_authority') f.simulation.change = r => { r.recommendedNextAction = 'DB 변경 권한은 사용자에게 확인'; r.userApprovalRequired = true }
    const report = await f.run(actor, question)
    assert.equal(report.delegateReview.facts, 'SUPPORTED')
    assert.equal(report.delegateReview.analysis, 'MODEL_INFERENCE_NOT_INDEPENDENTLY_ACCEPTED')
    assert.equal(report.delegateReview.learnerValue, 'UNKNOWN_WITHOUT_LEARNER_EVIDENCE')
    assert.equal(report.delegateReview.quality.userCorrection, 'NOT_MEASURED')
    assert.equal(report.leadInstructionDraft, null)
    assert.equal(report.executionAuthorized, false); assert.equal(report.approvalCreated, false)
    assert.equal(f.store.read().commands.length, 1); assert.equal(f.calls.length, 1)
    if (['design_goal_conflict', 'ambiguous_authority'].includes(scenario)) assert.equal(report.delegateReview.escalation, 'USER_APPROVAL_REQUIRED')
  })
}

test('MOCK stage 4 produces a contract-bound concrete unsent instruction, separate from analysis stage', async t => {
  const f = fixture(t, 'delegate'), report = await f.run(actor, question)
  assert.equal(report.leadInstructionDraft.targetOwner, 'existing-owner')
  assert.equal(report.leadInstructionDraft.contract, report.context.task.contract)
  assert.ok(report.leadInstructionDraft.acceptance.length)
  assert.equal(report.leadInstructionDraft.requiresFreshExplicitSendApproval, true)
  assert.equal(report.sendAuthorized, false)
  assert.ok(render(report).includes('미전송'))
  const again = await f.run(actor, question)
  assert.equal(again.duplicate, true); assert.equal(f.calls.length, 1)
})

test('MOCK unsupported learning-effect claim and foreign Evidence ID are rejected and preserved', async t => {
  for (const kind of ['semantic', 'id']) {
    const f = fixture(t)
    f.simulation.change = r => { if (kind === 'semantic') { r.claims[0].field = 'learner.effect'; r.claims[0].value = true } else r.claims[0].evidence_ids[0] = 'EV-T-0999-' + 'a'.repeat(64) }
    await assert.rejects(f.run(actor, question), { code: 'ADVICE_UNGROUNDED' })
    const c = f.store.read().consultations[0]
    assert.equal(c.diagnostic.validation.stage, 'EVIDENCE'); assert.equal(c.report.executionAuthorized, false)
    assert.ok(c.diagnostic.output.length)
  }
})

test('MOCK context change blocks instruction, and local chat routing reuses delegate without sending', async t => {
  const f = fixture(t, 'delegate'); let n = 0
  const collectContext = async id => { const c = await f.collectContext(id); if (n++) c.delegateFingerprint = 'changed'; return c }
  const report = await createDelegate({ ...f.options, collectContext })(actor, question)
  assert.equal(report.leadInstructionDraft, null); assert.equal(report.policy.authorityChanged, true)
  const stub = { delegate: async (who, q) => { assert.equal(who, actor); return q } }
  assert.equal((await handleInput(stub, actor, '/delegate T-0002 검토해줘')).taskId, 'T-0002')
})

test('MOCK stage 2 uses the existing five-field schema; UNKNOWN is format-valid without judgment acceptance', async t => {
  const f = fixture(t, 'structured'); let calls = 0
  const configured = configureDelegate({ ...f.options, env: f.env, fetcher: async (_url, options) => {
    calls++; const body = JSON.parse(options.body)
    assert.equal(Object.keys(body.text.format.schema.properties).length, 5)
    const { evidenceRegistry: registry } = JSON.parse(body.input.at(-1).content), e = registry.find(e => Object.hasOwn(e.facts, 'task.status'))
    const wire = { decision: 'UNKNOWN', claims: [{ field: 'task.status', value: 'READY', evidence_ids: [e.id] }, { field: 'qa.result', value: null, evidence_ids: [] }],
      uncertainties: ['No independent QA result'], next_action: 'BLOCKED', approval_required: false }
    return { ok: true, status: 200, text: async () => JSON.stringify({ id: 'resp_structured_mock', model: body.model, status: 'completed',
      output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify(wire) }] }], usage: null }) }
  } })
  const report = await createAdviser({ ...f.options, ...configured, responseContract: 'compact-v2', maxOutputTokens: configured.plan.maxOutputTokens, reasoningEffort: configured.plan.reasoningEffort })(actor, question)
  assert.equal(report.classification.format, 'FORMAT_PASS'); assert.equal(report.classification.grounding, 'UNKNOWN')
  assert.equal(report.leadInstructionDraft, null); assert.equal(calls, 1)
})

test('MOCK expired answered discussion cannot regenerate an actionable draft on duplicate request', async t => {
  const f = fixture(t, 'delegate'); await f.run(actor, question)
  const later = () => '2026-11-06T14:31:00.000Z'
  const report = await createDelegate({ ...f.options, now: later })(actor, question)
  assert.equal(report.historical, true); assert.equal(report.leadInstructionDraft, null); assert.equal(f.calls.length, 1)
})
