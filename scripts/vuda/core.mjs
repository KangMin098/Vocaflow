// scripts/vuda/core.mjs
import { randomUUID } from 'node:crypto'
import { hash } from './evidence.mjs'
import { failure } from './store.mjs'
import { messageDigest } from './history.mjs'
import { assertPackageDelegation, packageInquiryMessage } from './work-package.mjs'
import { executionGrant, executionTask, operationMessage, productActions, executionConflict } from './execution-policy.mjs'

const sensitive = /sk-[\w-]{12,}|gh[pousr]_[\w]{12,}|\beyJ[\w-]+\.[\w-]+\.[\w-]+|(?:postgres(?:ql)?|mysql):\/\/|(?:api[_ -]?key|password|secret|token)\s*[:=]\s*\S+/i
const dangerous = /\b(?:DB|SQL|DROP|TRUNCATE|DELETE|Auth)\b|데이터.*삭제|마이그레이션|권한|보안|인증|배포|공개|유료|결제|권리|HOLD/i
const goalChange = /목표.*변경|교육.*철학|사업.*방향|고위험.*예외/
const terminal = new Set(['COMPLETED', 'CANCELLED', 'FAILED'])
const intents = ['analyze', 'prioritize', 'pause', 'resume', 'next', 'review']

/** Wire-shape failures stay separate from factual/semantic acceptance. Never repair a received reply. */
export function leadResponseIssues(response) {
  const issues = []
  if (typeof response?.summary !== 'string') issues.push({ code: 'SUMMARY_REQUIRED', field: 'summary' })
  else {
    if (response.summary.length > 2000) issues.push({ code: 'SUMMARY_LIMIT_EXCEEDED', field: 'summary', actual: response.summary.length, max: 2000 })
    if (sensitive.test(response.summary)) issues.push({ code: 'SENSITIVE_SUMMARY', field: 'summary' })
  }
  if (!Array.isArray(response?.facts) || response.facts.length > 50) issues.push({ code: 'FACTS_ARRAY_INVALID', field: 'facts' })
  else response.facts.forEach((f, i) => {
    if (!f || typeof f !== 'object' || !/^T-\d+$/.test(f.task_id || '') || typeof f.status !== 'string' || sensitive.test(f.status)) issues.push({ code: 'FACT_INVALID', field: `facts[${i}]` })
    else if (f.commit != null && (typeof f.commit !== 'string' || !/^[a-f0-9]{7,40}$/.test(f.commit))) issues.push({ code: 'SINGLE_COMMIT_REQUIRED', field: `facts[${i}].commit` })
  })
  if (!Array.isArray(response?.unknown) || response.unknown.length > 20 || response.unknown.some(s => typeof s !== 'string' || s.length > 500 || sensitive.test(s))) issues.push({ code: 'UNKNOWN_ARRAY_INVALID', field: 'unknown' })
  return issues
}

/** Claim validation is separate from transport/lifecycle state and never grants execution authority. */
export function judgeLeadAnswer(response, protocolVerified, snapshot, { pointVerified = false } = {}) {
  const defects = protocolVerified ? [] : ['RESULT_MARKER_MISSING']
  const authorityAvailable = Array.isArray(snapshot?.tasks) && snapshot.sources?.some(s => /VFC/.test(s)) && snapshot.sources.some(s => /Git/.test(s))
  if (!authorityAvailable) return { state: 'BLOCKED', defects: [...defects, 'AUTHORITY_UNAVAILABLE'], facts: [], leadLookup: 'UNPROVEN' }
  const checkpoint = response.evidence_origin === 'checkpoint' || /supplied|checkpoint|no live|not independently|재진술/i.test([response.summary, ...(response.unknown || [])].join(' ')) ||
    response.facts.some(fact => /\(supplied\)/i.test(fact.status))
  const independentRefs = response.evidence_origin === 'independent' && Array.isArray(response.evidence_refs) &&
    response.evidence_refs.includes(`Git:${snapshot.head}`) && response.facts.every(fact => response.evidence_refs.includes(`VFC:${fact.task_id}`))
  if (checkpoint || !independentRefs) defects.push('INDEPENDENT_EVIDENCE_MISSING')
  // Git refs alone do not date VFC state: a TASK can advance without any Git commit.
  const samePoint = pointVerified
  const facts = response.facts.map(fact => {
    const task = snapshot.tasks.find(task => task.id === fact.task_id)
    const claimedStatus = fact.status.replace(/\s*\(supplied\)$/i, '')
    const knownStatus = ['DRAFT', 'READY', 'IN_PROGRESS', 'RUNNING', 'REVIEW', 'BLOCKED', 'COMPLETED', 'CANCELLED', 'FAILED'].includes(claimedStatus)
    const statusDiffers = !!task && knownStatus && claimedStatus !== task.status
    const statusConflict = statusDiffers && samePoint
    const expected = task?.commit
    const commitMatches = !fact.commit || (typeof fact.commit === 'string' && /^[a-f0-9]{7,40}$/.test(fact.commit) &&
      ((expected && (expected.startsWith(fact.commit) || fact.commit === expected)) || fact.commit === snapshot.head))
    // A main-status fact names its observation HEAD, not the TASK's product commit.
    const mainAbsent = claimedStatus === 'MAIN_NOT_INTEGRATED'
    const mainPoint = mainAbsent && fact.commit === snapshot.head
    const commitConflict = knownStatus && samePoint && typeof fact.commit === 'string' && /^[a-f0-9]{7,40}$/.test(fact.commit) && !!expected && !commitMatches
    if (statusDiffers && !samePoint) defects.push('COMPARISON_TIME_UNCONFIRMED')
    return { task: fact.task_id, status: fact.status, authorityStatus: task?.status || null,
      contradicted: statusConflict || commitConflict || !!(mainPoint && task?.integrated),
      vfcState: !task || !knownStatus || statusDiffers && !samePoint ? 'UNKNOWN' : statusConflict ? 'CONTRADICTED' : 'VERIFIED',
      gitIntegration: mainAbsent ? mainPoint && task?.commit && task.commitResolution === 'RESOLVED' && task.integrated === false ? 'VERIFIED_ABSENT' : 'UNKNOWN'
        : fact.commit && commitMatches && (task?.integrated || fact.commit === snapshot.head) ? 'VERIFIED' : 'UNKNOWN',
      qa: 'UNKNOWN', productAcceptance: 'UNKNOWN',
      verified: !!task && knownStatus && !statusDiffers && !commitConflict && commitMatches && (!fact.commit || task.integrated || fact.commit === snapshot.head) && !checkpoint && independentRefs }
  })
  if (facts.some(fact => fact.contradicted)) defects.push('CLAIMS_CONTRADICT_AUTHORITY')
  const state = facts.some(fact => fact.contradicted) ? 'CONTRADICTED' : protocolVerified && facts.length > 0 && facts.every(fact => fact.verified) ? 'VERIFIED' : 'ANSWERED_UNVERIFIED'
  return { state, defects, facts, leadLookup: 'UNPROVEN', authorityAt: snapshot.at, authorityHead: snapshot.head }
}

/** A locally captured authority point is bound to the exact received text, never model-supplied time metadata. */
export function reconcileLeadAnswer(response, protocolVerified, snapshot, { rawDigest, baseline = null } = {}) {
  const ids = new Set((response.facts || []).map(f => f.task_id))
  const compact = s => ({ at: s.at, head: s.head, sources: s.sources,
    tasks: s.tasks?.filter(t => ids.has(t.id)).map(t => ({ id: t.id, status: t.status, commit: t.commit || null,
      commitResolution: t.commitResolution || 'UNKNOWN', integrated: typeof t.integrated === 'boolean' ? t.integrated : null })).sort((a, b) => a.id.localeCompare(b.id)) })
  const latest = compact(snapshot), invalid = reason => ({ state: 'BLOCKED', defects: [reason], facts: [], leadLookup: 'UNPROVEN' })
  if (!/^[a-f0-9]{64}$/.test(rawDigest || '') || !/^[a-f0-9]{40}$/.test(latest.head || '') || !Number.isFinite(Date.parse(latest.at))) return invalid('RESPONSE_POINT_UNCONFIRMED')
  if (baseline && (baseline.rawDigest !== rawDigest || baseline.authorityDigest !== hash(baseline.snapshot) ||
      !/^[a-f0-9]{40}$/.test(baseline.snapshot?.head || '') || !Number.isFinite(Date.parse(baseline.snapshot?.at)) ||
      Date.parse(baseline.snapshot.at) > Date.parse(latest.at))) return invalid('HISTORICAL_BASIS_INVALID')
  const basis = baseline || { rawDigest, snapshot: latest, authorityDigest: hash(latest) }
  const historical = judgeLeadAnswer(response, protocolVerified, basis.snapshot)
  const contents = s => hash({ head: s.head, tasks: s.tasks })
  const changed = contents(basis.snapshot) !== contents(latest)
  const simultaneousConflict = changed && Date.parse(basis.snapshot.at) === Date.parse(latest.at)
  const currentAvailable = Array.isArray(latest.tasks) && latest.sources?.some(s => /VFC/.test(s)) && latest.sources.some(s => /Git/.test(s)) &&
    [...ids].every(id => latest.tasks.some(t => t.id === id))
  return { ...historical,
    state: simultaneousConflict ? 'CONTRADICTED' : !currentAvailable ? 'BLOCKED' : historical.state,
    defects: [...historical.defects, ...(simultaneousConflict ? ['SAME_POINT_AUTHORITY_CONFLICT'] : []), ...(!currentAvailable ? ['LATEST_AUTHORITY_UNAVAILABLE'] : [])],
    basis, temporal: { state: simultaneousConflict ? 'AUTHORITY_CONFLICT' : !currentAvailable ? 'UNKNOWN' : changed ? 'STATE_ADVANCED' : 'UNCHANGED',
      basisAt: basis.snapshot.at, basisHead: basis.snapshot.head, latestAt: latest.at, latestHead: latest.head,
      latestFacts: latest.tasks || [], productAcceptance: 'UNKNOWN', executionAuthorized: false } }
}

/** Bounded read-only intent recognition; ambiguous/mixed instructions never become permission. */
export function leadStatusInstruction(text) {
  if (!/(?:Lead|리드)/i.test(text) || /연결\s*확인/.test(text)) return null
  if (/Root|루트|QA|\bDB\b|배포|코드\s*수정|제품\s*수정|강제\s*재개|테스트\s*실행/i.test(text) ||
      /보내지|전송하지|승인\s*없이/.test(text)) return { kind: 'question', readOnly: true,
    text: '현재 허용 가능한 요청은 기존 Lead의 읽기 전용 진행 상태 질의 1건입니다. 충돌하는 실행·전송 지시를 분리해 주세요. 새 전송은 별도 명시 승인 전에는 하지 않습니다.' }
  if (/진행\s*(?:상황|현황)|개발\s*상태|현재.*상태|상태.*(?:물어|알아)/.test(text) && /물어|확인|조회|알아|질문|보고|질의/.test(text)) return { kind: 'lead_status' }
  if (/처리|해줘|부탁|보고/.test(text)) return { kind: 'question', readOnly: true,
    text: 'Lead에게 무엇을 확인할지 구체적으로 알려 주세요. 예: 현재 진행 상황을 확인해서 보고해. 모호한 지시는 전송하거나 실행하지 않습니다.' }
  return null
}

export function classify(text) {
  if (goalChange.test(text)) return { kind: 'decision', reason: 'PRODUCT_DECISION' }
  // A risky question remains read-only; an approval word never grants execution authority.
  if (/[?？]$|알려|왜|어디까지|상태|상황|이유|결과|근거/.test(text) && !/진행해|실행해|변경해|삭제해/.test(text)) return { kind: 'question' }
  if (dangerous.test(text)) return { kind: 'approval', reason: 'PROTECTED_ACTION' }
  if (/다음|READY/.test(text)) return { kind: 'command', intent: 'next' }
  if (/중단|보류|멈춰/.test(text)) return { kind: 'command', intent: 'pause' }
  if (/재개|이어.*진행/.test(text)) return { kind: 'command', intent: 'resume' }
  if (/우선|최우선/.test(text)) return { kind: 'command', intent: 'prioritize' }
  if (/재검토|다시.*검토/.test(text)) return { kind: 'command', intent: 'review' }
  if (/분석|수정.*진행/.test(text)) return { kind: 'command', intent: 'analyze' }
  return { kind: 'clarify', reason: 'INTENT_UNCONFIRMED' }
}

export function createCore({ store, evidence, now, transport = null, interpreter = null, apiStatus = { state: 'DISABLED' }, responseTimeoutMs = 120000, readOnlyConversation = null, nextActionPlanner = null }) {
  const authenticate = actor => {
    if (!actor?.principal || !['local', 'telegram', 'mcp'].includes(actor.channel) || !['operator', 'approver'].includes(actor.role)) throw failure('UNAUTHENTICATED')
  }
  const notice = (state, principal, type, text, context) => {
    const key = hash([principal, type, text, context])
    if (!state.notices.some(n => n.key === key)) state.notices.push({ id: randomUUID(), key, principal, type, text, context, at: now(), seen: [] })
  }
  const view = command => ({ id: command.id, task: command.task, intent: command.intent, state: command.state, reason: command.reason,
    contract: command.contract, approval: command.approval, history: command.history, result: command.result, evidence: command.evidence,
    ...(command.requestId ? { requestId: command.requestId, sendAttempts: command.sendAttempts || 0, response: command.response, verifiedFacts: command.verifiedFacts,
      transportState: command.ackProof ? 'TRANSPORT_ACKED' : command.state,
      ackState: command.ackProof ? 'ACK_RECEIVED' : 'ACK_PENDING',
      validation: command.validation || (command.response ? { state: 'ANSWERED_UNVERIFIED', defects: [
        ...(command.evidence?.result?.protocolVerified === false ? ['RESULT_MARKER_MISSING'] : []), 'INDEPENDENT_EVIDENCE_MISSING'], leadLookup: 'UNPROVEN' } : null) } : {}) })
  const step = (command, state, detail = {}) => {
    command.state = state
    Object.assign(command, detail)
    command.history.push({ state, at: now() })
  }
  const checkHandoff = (command, snapshot, binding) => {
    const task = snapshot.tasks.find(task => task.id === command.task)
    if (command.executionGrant) {
      const grant = assertPackageDelegation(store.read(), command, now())
      executionTask(task, command.executionPlan, snapshot, grant, command.operationAction)
      if (executionConflict(task, command.executionPlan, snapshot, store.read().commands, command.id)) throw failure('WORKSPACE_WRITE_CONFLICT')
      if (binding.contract !== grant.terms.bindingContract || store.read().commands.some(c => c.id !== command.id && c.task === command.task &&
          c.intent === 'task_handoff' && c.sendAttempts && command.operationAction === 'TASK_HANDOFF')) throw failure('DUPLICATE_HANDOFF_BLOCKED')
      return
    }
    if (!task || task.contract !== command.contract || task.status !== 'READY' || task.hasRun || task.started || task.approvalRequired ||
        task.dbMode !== 'read' || !task.allowedPaths?.length || task.allowedPaths.some(p => !p.startsWith('docs/')) ||
        task.owner !== binding.owner || task.session !== binding.session || !task.processLive ||
        task.dependencies.some(id => snapshot.tasks.find(other => other.id === id)?.status !== 'COMPLETED')) throw failure('HANDOFF_CONTRACT_OR_READINESS_CHANGED')
  }
  const checkEvidenceQuestion = (command, snapshot, binding) => {
    if (!command.focusTopic) return
    const task = snapshot.tasks.find(t => t.id === command.task)
    if (command.focusTopic !== 'T0006_AC1_PARTIAL' || task?.id !== 'T-0006' || task.status !== 'COMPLETED' ||
        task.contract !== command.taskContract || task.owner !== binding?.owner || task.session !== binding?.session ||
        !task.processLive) throw failure('EVIDENCE_QUESTION_CONTRACT_CHANGED')
  }
  const core = {
    inspectLead() { return transport?.inspect() || null },
    async preparePackageOperation(actor, { packageId, action, taskId = null, predecessorId = null }) {
      authenticate(actor)
      if (actor.channel !== 'local' || actor.role !== 'approver') throw failure('PACKAGE_LOCAL_APPROVER_REQUIRED')
      const snapshot = await evidence(), binding = transport?.inspect()
      const state = store.read(), grant = executionGrant(state, packageId, now())
      const p = state.workPackages.find(p => p.id === packageId && p.principal === actor.principal)
      if (!p || binding?.contract !== grant.terms.bindingContract || !grant.terms.actions.includes(action) ||
          grant.terms.tasks.some(t => snapshot.tasks.find(q => q.id === t.id)?.contract !== t.contract)) throw failure('PACKAGE_CONTRACT_CHANGED')
      const task = snapshot.tasks.find(t => t.id === taskId), plan = p.executionPlans?.[taskId] || null
      if (action !== 'OPERATIONS_REVIEW' && (!task || !p.taskIds.includes(taskId))) throw failure('PACKAGE_TASK_UNKNOWN')
      const predecessor = predecessorId ? state.commands.find(c => c.id === predecessorId && c.principal === actor.principal &&
        (c.inquiryTask === taskId || c.packageId === packageId && c.operationAction === 'OPERATIONS_REVIEW')) : null
      if (['EVIDENCE_FOLLOWUP', 'REWORK'].includes(action) && (!predecessor?.response?.rawDigest || predecessor.validation?.state === 'VERIFIED')) throw failure('OPERATION_PREDECESSOR_INVALID')
      if (action === 'REWORK' && predecessor.verification?.independentReview?.state !== 'FAILED') throw failure('REWORK_FAILURE_EVIDENCE_REQUIRED')
      if (action === 'EVIDENCE_FOLLOWUP' && state.commands.some(c => c.packageId === packageId && c.operationAction === action && c.inquiryTask === taskId && c.sendAttempts)) throw failure('FOLLOWUP_ALREADY_SENT_REVIEW_NEW_EVIDENCE')
      if (productActions.has(action)) executionTask(task, plan, snapshot, grant, action)
      if (productActions.has(action) && executionConflict(task, plan, snapshot, state.commands)) throw failure('WORKSPACE_WRITE_CONFLICT')
      if (action === 'TASK_HANDOFF' && state.commands.some(c => c.task === taskId && c.intent === 'task_handoff' && c.sendAttempts)) throw failure('DUPLICATE_HANDOFF_BLOCKED')
      return store.update(s => {
        const current = s.workPackages.find(p => p.id === packageId)
        const key = hash([packageId, grant.digest, action, taskId, task?.contract, predecessor?.response?.rawDigest, plan?.digest])
        const prior = s.commands.find(c => c.operationKey === key && c.principal === actor.principal)
        if (prior) return { ...prior }
        const requestId = action === 'OPERATIONS_REVIEW' ? grant.terms.reviewRequestId : randomUUID(), product = productActions.has(action)
        const c = { id: requestId, requestId, packageId, operationKey: key, executionGrant: true, operationAction: action,
          principal: actor.principal, task: product ? taskId : null, inquiryTask: taskId, inquiryContract: task?.contract || null,
          target: binding.session, bindingContract: binding.contract, intent: product ? 'task_handoff' : 'lead_status',
          executionPlan: product ? structuredClone(current.executionPlans?.[taskId]) : null, predecessorDigest: predecessor?.response?.rawDigest || null,
          followupIssues: action === 'EVIDENCE_FOLLOWUP' ? predecessor.validation?.issues || predecessor.validation?.defects || [] : null,
          state: 'QUEUED', sendAttempts: 0, history: [{ state: 'QUEUED', at: now() }],
          approval: { id: randomUUID(), status: 'APPROVED', source: 'EXECUTION_DELEGATION', executionGrantId: grant.id, executionDigest: grant.digest,
            scope: product ? 'ONE_DELEGATED_EXISTING_TASK_ACTION' : 'ONE_READ_ONLY_LEAD_STATUS_MESSAGE', expires: grant.terms.expires,
            task: product ? taskId : null, taskContract: product ? task.contract : null, decidedBy: `delegation:${grant.id}` } }
        c.message = operationMessage(c, grant); c.messageHash = messageDigest(c.message)
        c.approval.messageHash = c.messageHash; c.approval.digest = hash(c.approval)
        c.contract = product ? task.contract : c.approval.digest
        assertPackageDelegation(s, c, now()); s.commands.push(c); return { ...c }
      })
    },
    async preparePackageInquiry(actor, { packageId, taskId, taskContract }) {
      authenticate(actor)
      if (actor.channel !== 'local' || actor.role !== 'approver') throw failure('PACKAGE_LOCAL_APPROVER_REQUIRED')
      const snapshot = await evidence(), binding = transport?.inspect()
      if (!binding || snapshot.tasks.find(t => t.id === taskId)?.contract !== taskContract) throw failure('PACKAGE_CONTRACT_CHANGED')
      return store.update(state => {
        const p = state.workPackages?.find(p => p.id === packageId && p.principal === actor.principal)
        const g = p?.delegation
        const task = snapshot.tasks.find(t => t.id === taskId)
        const key = hash([packageId, taskId, taskContract, task?.status, task?.session, task?.recordedCommit, task?.evidenceCount, task?.blocker, task?.started])
        const prior = state.commands.find(c => c.packageKey === key && c.principal === actor.principal)
        if (prior) return { ...prior }
        const requestId = randomUUID()
        const command = { id: requestId, requestId, packageId, packageKey: key, principal: actor.principal,
          task: null, inquiryTask: taskId, inquiryContract: taskContract, intent: 'lead_status', target: binding.session,
          bindingContract: binding.contract, state: 'QUEUED', sendAttempts: 0, history: [{ state: 'QUEUED', at: now() }],
          approval: { id: randomUUID(), status: 'APPROVED', source: 'DELEGATION', scope: 'ONE_READ_ONLY_LEAD_STATUS_MESSAGE',
            delegationId: g?.id, delegationDigest: g?.digest, expires: g?.expires, decidedBy: `delegation:${g?.id}` } }
        command.message = packageInquiryMessage(command)
        command.messageHash = messageDigest(command.message)
        command.approval.messageHash = command.messageHash
        command.approval.digest = hash(command.approval)
        command.contract = command.approval.digest
        assertPackageDelegation(state, command, now())
        state.commands.push(command)
        return { ...command }
      })
    },
    async prepareTaskHandoff(actor, { requestId, taskId, taskContract, message, messageHash }) {
      authenticate(actor)
      if (actor.channel !== 'local' || actor.role !== 'approver' || !/^[a-f0-9-]{36}$/.test(requestId || '') ||
          !/^T-\d+$/.test(taskId || '') || typeof message !== 'string' || message.length > 12000 || sensitive.test(message) ||
          !message.includes(requestId) || !message.includes(taskId) || messageDigest(message) !== messageHash) throw failure('HANDOFF_INPUT_INVALID')
      const snapshot = await evidence()
      const binding = transport?.inspect()
      if (!binding) throw failure('LEAD_TARGET_NOT_CONFIGURED')
      checkHandoff({ task: taskId, contract: taskContract }, snapshot, binding)
      return store.update(state => {
        const prior = state.commands.find(command => command.id === requestId)
        if (prior) {
          if (prior.principal !== actor.principal || prior.intent !== 'task_handoff' || prior.messageHash !== messageHash || prior.contract !== taskContract) throw failure('REQUEST_ID_CONFLICT')
          return { kind: 'handoff_request', duplicate: true, command: view(prior), preview: prior.message }
        }
        if (state.commands.some(command => command.task === taskId && !['BLOCKED', 'REJECTED', 'COMPLETED', 'ANSWERED_UNVERIFIED'].includes(command.state))) throw failure('INSTRUCTION_CONFLICT')
        const approval = { id: randomUUID(), requestId, task: taskId, taskContract, target: binding.session, owner: binding.owner,
          scope: 'ONE_EXISTING_READ_ONLY_TASK_HANDOFF', bindingContract: binding.contract, messageHash,
          expires: new Date(Date.parse(now()) + 30 * 60000).toISOString(), status: 'PENDING' }
        approval.digest = hash(approval)
        const command = { id: requestId, requestId, principal: actor.principal, task: taskId, intent: 'task_handoff',
          target: binding.session, contract: taskContract, bindingContract: binding.contract, message, messageHash, approval,
          state: 'AWAITING_APPROVAL', sendAttempts: 0, history: [{ state: 'RECEIVED', at: now() }, { state: 'AWAITING_APPROVAL', at: now() }] }
        state.commands.push(command)
        return { kind: 'handoff_request', command: view(command), preview: message }
      })
    },
    async receive(actor, { text, context = {}, requestId = randomUUID() }) {
      authenticate(actor)
      if (typeof text !== 'string' || !text.trim() || text.length > 8000 || sensitive.test(text)) throw failure('INVALID_OR_SENSITIVE_INPUT')
      if (typeof requestId !== 'string' || requestId.length > 160) throw failure('INVALID_REQUEST_ID')
      if (actor.channel === 'local' && readOnlyConversation) {
        const answer = await readOnlyConversation(text)
        if (answer) return answer
      }
      const leadInstruction = leadStatusInstruction(text)
      if (leadInstruction?.kind === 'question') return leadInstruction
      const existing = store.read().messages.find(m => m.principal === actor.principal && m.requestId === requestId)
      if (existing) {
        if (existing.inputHash !== hash([text, context])) throw failure('REQUEST_ID_CONFLICT')
        return existing.answer
      }
      if (leadInstruction?.kind === 'lead_status') return core.prepareLeadStatus(actor, requestId)
      if (/^(?:Lead|리드|VUDA).*연결.*확인/i.test(text)) {
        const answer = await core.ping(actor)
        store.update(state => state.messages.push({ principal: actor.principal, channel: actor.channel, requestId,
          inputHash: hash([text, context]), context: { task: null }, answer, at: now() }))
        return answer
      }
      const snapshot = await evidence()
      let parsed = classify(text.trim())
      let interpreted = null
      let api = apiStatus
      if (parsed.kind === 'clarify' && interpreter) {
        let result
        try { result = await interpreter({ text, snapshot, principal: actor.principal }); api = { state: 'VERIFIED_RESPONSE' } }
        catch (error) { api = { state: 'BLOCKED', reason: error.code || 'API_UNAVAILABLE' } }
        // Model interpretation can propose a target/intent, never approve or send freeform commands.
        if (intents.includes(result?.intent) && /^T-\d+$/.test(result.task || '') &&
            (text.includes(result.task) || context.task === result.task)) parsed = { kind: 'command', intent: result.intent, task: result.task }
        if (result?.risk === 'HUMAN_APPROVAL') parsed = { kind: 'approval', reason: 'API_RISK_ESCALATION' }
        if (result?.risk === 'HUMAN_DECISION') parsed = { kind: 'decision', reason: 'API_DECISION_ESCALATION' }
        if (result?.intent === 'question') { parsed = { kind: 'question' }; interpreted = result }
      }
      const historyTask = store.read().messages.filter(m => m.principal === actor.principal).at(-1)?.context?.task
      const taskId = /\bT-\d+\b/.exec(text)?.[0] || context.task || parsed.task || historyTask
      let answer
      if (parsed.kind === 'question') {
        const instructionId = /[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}/i.exec(text)?.[0]
        const priorMessage = store.read().messages.filter(m => m.principal === actor.principal).at(-1)
        const priorCommandId = priorMessage?.answer?.command?.id
        if (instructionId || (priorCommandId && /지시|수신|실행|결과/.test(text))) await core.poll(actor)
        const command = store.read().commands.find(c => c.principal === actor.principal && c.id === (instructionId || (/지시|수신|실행|결과/.test(text) ? priorCommandId : null)))
        if (instructionId && !command) throw failure('COMMAND_NOT_FOUND')
        const tasks = taskId ? snapshot.tasks.filter(t => t.id === taskId) : snapshot.tasks.filter(t => !terminal.has(t.status))
        if (interpreter && !interpreted) {
          try { interpreted = await interpreter({ text, snapshot: { ...snapshot, tasks }, principal: actor.principal }); api = { state: 'VERIFIED_RESPONSE' } }
          catch (error) { api = { state: 'BLOCKED', reason: error.code || 'API_UNAVAILABLE' } }
        }
        answer = { kind: 'answer', facts: { at: snapshot.at, head: snapshot.head, policy: snapshot.policy,
          totalMatched: tasks.length, tasks: tasks.slice(0, 20), ...(/오늘.*(?:main|통합)/i.test(text) ? { today: snapshot.today || [] } : {}) }, sources: snapshot.sources,
          inference: interpreted?.answer ? [interpreted.answer] : [], unknown: snapshot.unknown, api, ...(command ? { command: view(command) } : {}) }
      } else if (parsed.kind === 'clarify' || !taskId) {
        answer = { kind: 'question', reason: 'EXACT_TASK_REQUIRED', text: '대상 TASK ID와 원하는 행동을 알려 주세요. 예: T-0123 원인을 분석해.', context: { task: taskId || null }, api }
      } else {
        const task = snapshot.tasks.find(t => t.id === taskId)
        if (!task) throw failure('TASK_NOT_FOUND')
        // Contract/intent dedupe is shared by every channel, independent of delivery request IDs.
        answer = store.update(state => {
          const key = hash([actor.principal, taskId, task.contract, parsed.intent || parsed.kind])
          const prior = state.commands.find(c => c.key === key)
          if (prior) return { kind: 'command', duplicate: true, command: view(prior) }
          const command = { id: randomUUID(), key, principal: actor.principal, task: taskId, contract: task.contract,
            intent: parsed.intent || parsed.kind, state: 'RECEIVED', history: [{ state: 'RECEIVED', at: now() }], target: task.session }
          state.commands.push(command)
          if (terminal.has(task.status)) step(command, 'BLOCKED', { reason: 'TASK_TERMINAL' })
          else if (parsed.kind === 'decision' || parsed.kind === 'approval' || task.approvalRequired) {
            const approval = { id: randomUUID(), task: taskId, contract: task.contract, action: command.intent, risk: parsed.reason || 'TASK_APPROVAL',
              scope: '이 요청의 검토만 승인합니다. DB·권한·배포 적용은 기존 공식 승인 게이트에서 별도 처리합니다.',
              expires: new Date(Date.parse(now()) + 30 * 60000).toISOString(), status: 'PENDING' }
            approval.digest = hash(approval)
            step(command, 'AWAITING_APPROVAL', { approval })
          } else {
            step(command, 'VALIDATED')
            const conflicts = state.commands.some(c => c.id !== command.id && c.task === taskId && !['BLOCKED', 'COMPLETED', 'REJECTED'].includes(c.state))
            if (conflicts) step(command, 'BLOCKED', { reason: 'INSTRUCTION_CONFLICT' })
            else step(command, 'QUEUED')
          }
          return { kind: 'command', command: view(command) }
        })
      }
      store.update(state => {
        state.messages.push({ principal: actor.principal, channel: actor.channel, requestId, inputHash: hash([text, context]), context: { task: taskId || null }, answer, at: now() })
        if (answer.kind === 'question') notice(state, actor.principal, 'QUESTION', answer.text, answer.context)
        if (answer.command?.approval) notice(state, actor.principal, 'APPROVAL', '정확한 대상·계약·만료·위험을 확인하고 응답해 주세요.', { command: answer.command.id, approval: answer.command.approval })
      })
      return answer
    },
    trackReceipt(actor, receipt) {
      authenticate(actor)
      if (!receipt?.requestId || receipt.expectedAck?.request_id !== receipt.requestId || receipt.expectedAck?.lead_uuid !== receipt.target ||
          !Number.isFinite(Date.parse(receipt.sentAt)) || receipt.attempts !== 1 || typeof receipt.message !== 'string') throw failure('RECEIPT_INVALID')
      return store.update(state => {
        const prior = state.commands.find(c => c.id === receipt.requestId)
        const digest = messageDigest(receipt.message)
        if (prior) {
          if (prior.principal !== actor.principal || prior.target !== receipt.target || prior.messageHash !== digest) throw failure('REQUEST_ID_CONFLICT')
          return view(prior)
        }
        const command = { id: receipt.requestId, requestId: receipt.requestId, principal: actor.principal, task: null,
          intent: 'historical_ping', target: receipt.target, sentAt: receipt.sentAt, receipt: receipt.queueId,
          messageHash: digest, sendAttempts: 1, state: 'QUEUED_REMOTE', historicalReadOnly: true,
          history: [{ state: 'QUEUED_REMOTE', at: receipt.sentAt }] }
        state.commands.push(command)
        return view(command)
      })
    },
    async prepareLeadStatus(actor, requestId = randomUUID(), focus = null) {
      authenticate(actor)
      if (focus && (actor.channel !== 'local' || actor.role !== 'approver' || focus !== 'T0006_AC1_PARTIAL')) throw failure('EVIDENCE_QUESTION_SCOPE_INVALID')
      const snapshot = await evidence()
      const binding = transport?.inspect()
      if (!binding) throw failure('LEAD_TARGET_NOT_CONFIGURED')
      const focusedTask = focus ? snapshot.tasks.find(t => t.id === 'T-0006') : null
      const focused = focus ? { focusTopic: focus, task: 'T-0006', taskContract: focusedTask?.contract } : {}
      checkEvidenceQuestion(focused, snapshot, binding)
      return store.update(state => {
        const prior = state.commands.find(c => c.id === requestId)
        if (prior) {
          if (prior.principal !== actor.principal || prior.intent !== 'lead_status' || (prior.focusTopic || null) !== focus) throw failure('REQUEST_ID_CONFLICT')
          return { kind: 'lead_request', duplicate: true, command: view(prior), preview: prior.message }
        }
        const pending = state.commands.find(command => command.principal === actor.principal && command.intent === 'lead_status' &&
          (command.focusTopic || null) === focus &&
          command.target === binding.session && command.bindingContract === binding.contract && command.state === 'AWAITING_APPROVAL' &&
          command.approval?.status === 'PENDING' && Date.parse(command.approval.expires) > Date.parse(now()))
        if (pending) return { kind: 'lead_request', duplicate: true, command: view(pending), preview: pending.message }
        if (focus && state.commands.some(c => c.principal === actor.principal && c.focusTopic === focus && c.sendAttempts)) throw failure('EVIDENCE_QUESTION_ALREADY_SENT')
        const message = [
          'One read-only development status question for the existing Execution Lead. No general work execution permission is granted.',
          `Request ID: ${requestId}`,
          'First reply with a JSON ACK line: ' + JSON.stringify({ request_id: requestId, lead_uuid: binding.session, status: 'ACK' }),
          'Then reply with a JSON RESULT line using the same request_id and lead_uuid, a brief summary, facts as [{task_id,status,commit}], and unknown as an array.',
          'Wire limits: summary <= 2000 UTF-16 code units, facts <= 50, unknown <= 20 strings of <= 500 code units. Keep summary short and put missing proof in unknown. Each commit is one 7-40 character lowercase hexadecimal SHA or null. For multiple commits, use separate fact entries (same task_id allowed) or separate Git:<SHA> evidence_refs; never concatenate SHAs or add a new commits field. Omitting a commit does not verify integration.',
          'The RESULT object must include status:"RESULT", evidence_origin:"independent"|"checkpoint"|"unknown", and evidence_refs:["VFC:<task_id>","Git:<full HEAD>"]. Use canonical task statuses. Set evidence_origin to checkpoint if you only repeat supplied facts; list missing verification in unknown. Claimed references alone do not prove lookup.',
          'Use existing context or read-only VFC/Git evidence. Do not change code, Git, VFC or DB; do not run QA, deploy, create/continue tasks, change permissions or contact Root.',
          'Focus on these existing assigned tasks; do not start them: ' + JSON.stringify(snapshot.tasks.filter(task => task.session === binding.session && task.owner === binding.owner && (!focus || task.id === 'T-0006')).map(task => ({ task_id: task.id, status: task.status, contract: task.contract }))),
          ...(focus ? [
            'Only T-0006 / VG-L3-D1-02-AC1 PARTIAL evidence clarification. Do not contact or resend T-0002.',
            'Reuse accepted T-0006 COMPLETED, main inclusion of cfc1833b9 and 6165b7160, and independent APPROVE; do not recheck those accepted facts.',
            'Read existing verification/audits/T-0006-metric-contamination-audit.md and verification/reports/T-0006-claude-run.md plus the current canonical AC1 criterion. The historical audit concerns metrics outside retention; do not assume its old findings still describe current code.',
            'Check the existing metric-separation follow-up if present in VFC: ' + JSON.stringify(snapshot.tasks.filter(t => t.id === 'T-0084').map(t => ({ task: t.id, status: t.status, owner: t.owner }))) + '. Inspect existing acceptance/evidence for overlap before recommending work; do not reopen it or contact its owner. Distinguish canonical criterion status from historical T-0006 PARTIAL reporting; do not overwrite either.',
            'Explain the exact remaining unmet AC1 condition, original acceptance criterion, additional evidence needed, whether product work is actually necessary, and which existing TASK already covers it. Use current VFC records before proposing any next action; do not create or start a TASK.',
            'Return criterion ID and verbatim bounded criterion excerpt, artifact/evidence IDs, SHA-256 and observation times for material conclusions. Include these details in summary (max 2000 characters) / unknown (max 20 strings, 500 characters each) within the existing RESULT shape. Distinguish historical findings, currently supported conclusions and UNKNOWN. A missing reference must stay UNKNOWN.',
            'AC1 PARTIAL must not be marked complete. This is evidence inquiry only, not task handoff or work execution approval.',
          ] : []),
          'Report only established facts; mark unavailable information unknown. This question grants no follow-up execution authority.',
          JSON.stringify({ observedHead: snapshot.head, observedAt: snapshot.at }),
        ].join('\n')
        const approval = { id: randomUUID(), requestId, target: binding.session, owner: binding.owner,
          ...focused,
          scope: 'ONE_READ_ONLY_LEAD_STATUS_MESSAGE', bindingContract: binding.contract, messageHash: messageDigest(message),
          expires: new Date(Date.parse(now()) + 30 * 60000).toISOString(), status: 'PENDING' }
        approval.digest = hash(approval)
        const command = { id: requestId, requestId, principal: actor.principal, task: null, ...focused, intent: 'lead_status', target: binding.session,
          bindingContract: binding.contract, message, messageHash: approval.messageHash, approval, contract: approval.digest,
          state: 'AWAITING_APPROVAL', sendAttempts: 0, history: [{ state: 'RECEIVED', at: now() }, { state: 'AWAITING_APPROVAL', at: now() }] }
        state.commands.push(command)
        notice(state, actor.principal, 'APPROVAL', 'Lead 읽기 전용 상태 질문 1건의 새 전송 승인이 필요합니다. 기존 Ping 승인은 재사용하지 않습니다.', { command: command.id, approval })
        return { kind: 'lead_request', command: view(command), preview: message }
      })
    },
    async ping(actor) {
      authenticate(actor)
      let grant
      try { grant = transport?.binding() } catch (error) { return { kind: 'connection', state: 'BLOCKED', reason: error.code || 'LEAD_CONNECTION_NOT_APPROVED' } }
      if (!grant) return { kind: 'connection', state: 'BLOCKED', reason: 'LEAD_CONNECTION_NOT_APPROVED' }
      const command = store.update(state => {
        const key = hash([actor.principal, grant.id, 'ping'])
        const prior = state.commands.find(c => c.key === key)
        if (prior) return { ...prior, duplicate: true }
        const item = { id: randomUUID(), key, principal: actor.principal, task: null, intent: 'ping', target: grant.session,
          bindingId: grant.id, nonce: randomUUID(), contract: hash([grant.id, grant.owner, grant.session, grant.expires]), state: 'VALIDATED', history: [{ state: 'RECEIVED', at: now() }, { state: 'VALIDATED', at: now() }] }
        state.commands.push(item)
        return { ...item }
      })
      if (command.duplicate) return { kind: 'connection', duplicate: true, command: view(command) }
      try {
        await transport.probe({ session: grant.session, agent: 'codex', processLive: true })
        // Probe success does not authorize execution. This grant allows only one read-only ACK exchange.
        store.update(state => step(state.commands.find(c => c.id === command.id), 'DISPATCHING'))
        const receipt = await transport.send(command)
        store.update(state => step(state.commands.find(c => c.id === command.id), receipt?.queued ? 'QUEUED_REMOTE' : 'UNKNOWN', { receipt: receipt?.id || null }))
      } catch (error) {
        store.update(state => {
          const item = state.commands.find(c => c.id === command.id)
          step(item, item.state === 'DISPATCHING' ? 'UNKNOWN' : 'BLOCKED', { reason: error.code || 'LEAD_UNAVAILABLE' })
        })
      }
      return { kind: 'connection', command: core.command(actor, command.id) }
    },
    async decide(actor, { commandId, approvalId, digest, decision }) {
      authenticate(actor)
      if (actor.role !== 'approver' || !['approve', 'reject', 'hold', 'revise'].includes(decision)) throw failure('APPROVAL_FORBIDDEN')
      const snapshot = await evidence()
      const pending = store.read().commands.find(c => c.id === commandId && c.principal === actor.principal)
      const leadBinding = ['lead_status', 'task_handoff'].includes(pending?.intent) ? transport?.inspect() : null
      if (pending?.focusTopic) checkEvidenceQuestion(pending, snapshot, leadBinding)
      if (pending?.intent === 'task_handoff') {
        if (leadBinding?.contract !== pending.bindingContract) throw failure('LEAD_BINDING_CHANGED')
        checkHandoff(pending, snapshot, leadBinding)
      }
      return store.update(state => {
        const command = state.commands.find(c => c.id === commandId && c.principal === actor.principal)
        const approval = command?.approval
        if (!approval || approval.id !== approvalId || approval.digest !== digest) throw failure('APPROVAL_TARGET_MISMATCH')
        if (approval.status !== 'PENDING' || command.state !== 'AWAITING_APPROVAL') throw failure('APPROVAL_ALREADY_DECIDED')
        if (Date.parse(approval.expires) <= Date.parse(now())) throw failure('APPROVAL_EXPIRED')
        if (command.intent === 'lead_status' ? leadBinding?.contract !== command.bindingContract : snapshot.tasks.find(t => t.id === command.task)?.contract !== command.contract) throw failure('CONTRACT_CHANGED')
        approval.status = decision.toUpperCase()
        if (decision === 'approve') approval.status = 'APPROVED'
        approval.decidedBy = actor.principal
        step(command, ['lead_status', 'task_handoff'].includes(command.intent) && decision === 'approve' ? 'QUEUED' : decision === 'reject' ? 'REJECTED' : decision === 'hold' ? 'HELD' : 'BLOCKED',
          { reason: decision === 'approve' ? ['lead_status', 'task_handoff'].includes(command.intent) ? 'ONE_SCOPED_MESSAGE_APPROVED' : 'OFFICIAL_APPROVAL_GATE_REQUIRED' : decision === 'revise' ? 'REVISION_REQUIRED' : decision.toUpperCase() })
        notice(state, actor.principal, 'DECISION', `승인 요청 처리: ${decision}`, { command: command.id })
        return view(command)
      })
    },
    async dispatch(actor, commandId) {
      authenticate(actor)
      const leadRequest = store.read().commands.find(c => c.id === commandId && c.principal === actor.principal && ['lead_status', 'task_handoff'].includes(c.intent))
      if (leadRequest) {
        if (leadRequest.state !== 'QUEUED') return view(leadRequest)
        let binding
        try {
          binding = transport.inspect()
          if (binding.contract !== leadRequest.bindingContract) throw failure('LEAD_BINDING_CHANGED')
          if (leadRequest.focusTopic) checkEvidenceQuestion(leadRequest, await evidence(), binding)
          if (leadRequest.packageId) {
            assertPackageDelegation(store.read(), leadRequest, now())
            if (leadRequest.inquiryTask && (await evidence()).tasks.find(t => t.id === leadRequest.inquiryTask)?.contract !== leadRequest.inquiryContract) throw failure('PACKAGE_CONTRACT_CHANGED')
          }
          if (leadRequest.intent === 'task_handoff') checkHandoff(leadRequest, await evidence(), binding)
          await transport.probe({ session: binding.session, agent: 'codex', processLive: true })
          if (leadRequest.focusTopic) checkEvidenceQuestion(leadRequest, await evidence(), transport.inspect())
          if (leadRequest.packageId) {
            assertPackageDelegation(store.read(), leadRequest, now())
            if (leadRequest.inquiryTask && (await evidence()).tasks.find(t => t.id === leadRequest.inquiryTask)?.contract !== leadRequest.inquiryContract) throw failure('PACKAGE_CONTRACT_CHANGED')
          }
          if (leadRequest.intent === 'task_handoff') checkHandoff(leadRequest, await evidence(), transport.inspect())
        } catch (error) {
          store.update(state => step(state.commands.find(c => c.id === commandId), 'BLOCKED', { reason: error.code || 'LEAD_UNAVAILABLE' }))
          return core.command(actor, commandId)
        }
        const reserved = store.update(state => {
          const command = state.commands.find(c => c.id === commandId)
          if (command.state !== 'QUEUED' || command.sendAttempts) return null
          if (command.approval?.status !== 'APPROVED' || Date.parse(command.approval.expires) <= Date.parse(now())) throw failure('OUTBOUND_APPROVAL_REQUIRED')
          step(command, 'DISPATCHING')
          return { ...command }
        })
        if (reserved) {
          let receipt
          let reason = null
          try { receipt = await transport.send(reserved) } catch (error) { reason = error.code || 'CLI_QUEUE_OUTCOME_UNKNOWN' }
          store.update(state => {
            const command = state.commands.find(c => c.id === commandId)
            step(command, receipt?.queued ? 'QUEUED_REMOTE' : command.sendAttempts ? 'UNKNOWN' : 'BLOCKED', { receipt: receipt?.id || null, reason })
          })
        }
        return core.command(actor, commandId)
      }
      let snapshot = await evidence()
      const pending = store.read().commands.find(c => c.id === commandId && c.principal === actor.principal)
      const candidate = snapshot.tasks.find(t => t.id === pending?.task)
      if (pending?.state === 'QUEUED' && transport?.probe && candidate) {
        try { await transport.probe(candidate) } catch { /* unavailable executor stays blocked */ }
        snapshot = await evidence()
      }
      const reserved = store.update(state => {
        const command = state.commands.find(c => c.id === commandId && c.principal === actor.principal)
        if (!command) throw failure('COMMAND_NOT_FOUND')
        if (command.state !== 'QUEUED') return null
        const task = snapshot.tasks.find(t => t.id === command.task)
        if (!task || task.contract !== command.contract || task.session !== command.target || terminal.has(task.status) || task.approvalRequired ||
            (command.intent === 'next' && (task.status !== 'READY' || task.dependencies.some(id => snapshot.tasks.find(t => t.id === id)?.status !== 'COMPLETED')))) {
          step(command, 'BLOCKED', { reason: 'AUTHORITY_CHANGED' }); return null
        }
        if (!transport || !transport.verified(task)) {
          step(command, 'BLOCKED', { reason: 'EXECUTOR_CONNECTION_UNVERIFIED' }); return null
        }
        if (transport.supports && !transport.supports(command.intent)) {
          step(command, 'BLOCKED', { reason: 'CONNECTION_SCOPE_FORBIDDEN' }); return null
        }
        // Durable reservation BEFORE I/O: lost response/restart requires reconciliation, never resend.
        step(command, 'DISPATCHING')
        return { ...command }
      })
      if (reserved) {
        let receipt
        try { receipt = await transport.send(reserved) } catch { receipt = { unknown: true } }
        store.update(state => {
          const command = state.commands.find(c => c.id === commandId)
          if (receipt?.ack === true && receipt.id) step(command, 'ACKED', { receipt: receipt.id })
          else if (receipt?.queued === true && receipt.id) step(command, 'QUEUED_REMOTE', { receipt: receipt.id })
          else step(command, 'UNKNOWN', { reason: 'EXECUTOR_ACK_UNCONFIRMED', receipt: receipt?.id || null })
        })
      }
      return core.command(actor, commandId)
    },
    command(actor, id) {
      authenticate(actor)
      const command = store.read().commands.find(c => c.id === id && c.principal === actor.principal)
      if (!command) throw failure('COMMAND_NOT_FOUND')
      return view(command)
    },
    async poll(actor, { commandId = null } = {}) {
      authenticate(actor)
      let snapshot = await evidence()
      const observations = new Map()
      if (transport?.observe) {
          for (const command of store.read().commands.filter(c => c.intent !== 'root_coordination' && c.principal === actor.principal && (!commandId || c.id === commandId) && !(c.intent === 'historical_ping' && c.state === 'ACKED') && ['DISPATCHING', 'QUEUED_REMOTE', 'DELIVERED', 'ACKED', 'STARTED', 'VERIFIED', 'UNKNOWN', 'TIMED_OUT'].includes(c.state))) {
          try {
              if (['lead_status', 'task_handoff'].includes(command.intent) && transport.inspect().contract !== command.bindingContract) throw failure('LEAD_BINDING_CHANGED')
            observations.set(command.id, await transport.observe(command))
          } catch (error) { observations.set(command.id, { state: 'UNKNOWN', reason: error.code || 'EXECUTOR_UNAVAILABLE' }) }
        }
      }
      if (observations.size) snapshot = await evidence()
      const notices = store.update(state => {
          for (const command of state.commands.filter(c => c.intent !== 'root_coordination' && c.principal === actor.principal && (!commandId || c.id === commandId))) {
          const task = snapshot.tasks.find(t => t.id === command.task)
          const observed = observations.get(command.id)
          if (command.requestId) {
            if (!observed) continue
            if (observed.state === 'UNKNOWN') {
              command.validation = { state: 'BLOCKED', defects: [observed.reason || 'OBSERVATION_UNAVAILABLE'], leadLookup: 'UNPROVEN' }
              if (command.state !== 'UNKNOWN') {
                step(command, 'UNKNOWN', { reason: observed.reason })
                notice(state, actor.principal, 'BLOCKER', 'Lead 응답 조회를 확인할 수 없습니다. 재전송하지 않습니다.', { command: command.id, reason: observed.reason })
              }
              continue
            }
            const previous = command.state
            if (observed.received && !command.deliveryProof) {
              command.deliveryProof = observed.received
              step(command, 'DELIVERED')
            }
            if (observed.ack && !command.ackProof) {
              command.ackProof = observed.ack
              step(command, 'ACKED')
              command.result = JSON.stringify(observed.ack.value)
            }
            command.evidence = { source: observed.source, received: command.deliveryProof || null, ack: command.ackProof || null,
              compatibility: observed.compatibility || null, officialApi: observed.officialApi || { state: 'AVAILABLE' } }
            if (command.intent === 'task_handoff' && observed.handoffReply) {
              const reply = observed.handoffReply
              if (reply.rawText && !sensitive.test(reply.rawText)) {
                command.response = { summary: typeof reply.value.summary === 'string' ? reply.value.summary.slice(0, 2000) : reply.rawText.slice(0, 2000),
                  unknown: ['작업 착수·산출물·완료는 VFC 실행 기록과 실제 파일 증거로 별도 확인해야 합니다.'], rawText: reply.rawText, rawDigest: messageDigest(reply.rawText) }
                command.evidence.handoff = { source: reply.source, turnId: reply.turnId, itemId: reply.itemId }
                command.validation = { state: 'ANSWERED_UNVERIFIED', defects: ['TASK_EXECUTION_EVIDENCE_PENDING'], leadLookup: 'UNPROVEN' }
                if (String(reply.value.status).toUpperCase() === 'BLOCKED' || reply.value.accepted === false) {
                  command.validation.state = 'BLOCKED'
                  if (command.state !== 'BLOCKED') step(command, 'BLOCKED', { reason: 'AGENT_HANDOFF_BLOCKED' })
                }
                if (command.executionGrant && command.ackProof?.turnId === reply.turnId && observed.result && !leadResponseIssues(reply.value).length &&
                    task?.contract === command.contract && task.session === command.target && task.owner === snapshot.executors?.find(e => e.session === command.target)?.owner &&
                    Date.parse(task.runStartedAt) >= Date.parse(command.sentAt)) {
                  if (task.started && command.state !== 'STARTED') step(command, 'STARTED')
                  const commitMatches = reply.value.facts.some(f => f.task_id === command.task && f.commit &&
                    (f.commit === task.commit || f.commit === task.recordedCommit || task.commit?.startsWith(f.commit)))
                  if (reply.value.execution_state === 'COMPLETED' && task.status === 'COMPLETED' && task.integrated && task.evidenceCount > 0 && commitMatches) {
                    command.validation = { state: 'VERIFIED', defects: [], scope: 'TASK_COMPLETION_ONLY_PRODUCT_EFFECT_SEPARATE',
                      evidence: { at: snapshot.at, contract: task.contract, commit: task.commit, runStartedAt: task.runStartedAt, source: observed.source } }
                    if (command.state !== 'COMPLETED') step(command, 'COMPLETED')
                  }
                }
              }
            }
            const reply = observed.result || observed.unverifiedReply
            if (command.intent === 'lead_status' && observed.ack && reply) {
              const response = reply.value
              const issues = leadResponseIssues(response)
              if (command.response?.rawDigest && reply.rawText && command.response.rawDigest !== messageDigest(reply.rawText)) {
                command.responseHistory ||= []
                command.responseHistory.push(command.response)
              }
              command.evidence.result = { source: reply.source, turnId: reply.turnId, itemId: reply.itemId, protocolVerified: !!observed.result }
              if (issues.length) {
                command.validation = { state: 'ANSWERED_UNVERIFIED', defects: ['LEAD_RESPONSE_INVALID', ...(!observed.result ? ['RESULT_MARKER_MISSING'] : [])], issues, leadLookup: 'UNPROVEN' }
                command.response = { summary: 'Lead 답변 형식이 유효하지 않습니다.', unknown: ['원문 항목과 형식 결함을 확인해야 합니다.'],
                  rawText: reply.rawText && !sensitive.test(reply.rawText) ? reply.rawText : null, rawDigest: reply.rawText ? messageDigest(reply.rawText) : null }
                step(command, 'ANSWERED_UNVERIFIED', { reason: 'LEAD_RESPONSE_INVALID' })
              } else {
                const rawDigest = reply.rawText ? messageDigest(reply.rawText) : hash(response)
                const validation = reconcileLeadAnswer(response, !!observed.result, snapshot, { rawDigest,
                  baseline: command.response?.rawDigest === rawDigest ? command.validation?.basis : null })
                if (command.focusTopic && validation.state === 'VERIFIED') {
                  validation.state = 'ANSWERED_UNVERIFIED'
                  validation.defects.push('AC1_SEMANTIC_EVIDENCE_REVIEW_REQUIRED')
                }
                if (command.packageId && validation.state === 'VERIFIED') {
                  validation.state = 'ANSWERED_UNVERIFIED'
                  validation.defects.push('PACKAGE_ACCEPTANCE_REVIEW_REQUIRED')
                }
                const old = command.validation
                if (old && hash([old.state, old.temporal?.latestHead, old.temporal?.latestFacts]) !== hash([validation.state, validation.temporal?.latestHead, validation.temporal?.latestFacts])) {
                  command.validationHistory ||= []
                  command.validationHistory.push(old)
                }
                command.validation = validation
                command.response = { summary: response.summary, unknown: response.unknown,
                  rawText: reply.rawText && !sensitive.test(reply.rawText) ? reply.rawText : null,
                  rawDigest: reply.rawText ? messageDigest(reply.rawText) : null }
                command.verifiedFacts = validation.facts
                command.evidence.result = { source: reply.source, turnId: reply.turnId, itemId: reply.itemId,
                  protocolVerified: !!observed.result }
                step(command, validation.state === 'VERIFIED' ? 'ANSWERED' : 'ANSWERED_UNVERIFIED', {
                  reason: !observed.result ? 'LEAD_RESULT_MARKER_MISSING' : validation.state === 'CONTRADICTED' ? 'LEAD_FACTS_MISMATCH'
                    : validation.defects.includes('COMPARISON_TIME_UNCONFIRMED') ? 'LEAD_COMPARISON_TIME_UNCONFIRMED'
                      : validation.state !== 'VERIFIED' ? 'INDEPENDENT_EVIDENCE_MISSING' : 'LEAD_RESPONSE_COLLECTED' })
              }
            }
            if (command.sentAt && Date.parse(now()) - Date.parse(command.sentAt) > responseTimeoutMs && !(command.intent === 'task_handoff' && command.ackProof) &&
                !['ANSWERED', 'ANSWERED_UNVERIFIED', 'TIMED_OUT', 'BLOCKED'].includes(command.state) && !(command.historicalReadOnly && command.ackProof)) {
              step(command, 'TIMED_OUT', { reason: 'LEAD_RESPONSE_TIMEOUT' })
            }
            if (command.state !== previous) notice(state, actor.principal, 'RESULT', `Lead 요청 ${command.id}: ${command.state}`, {
              command: command.id, state: command.state, response: command.response || command.result || null, verifiedFacts: command.verifiedFacts || [], source: observed.source,
            })
            continue
          }
          if (command.intent === 'ping') {
            if (observed?.state === 'ACKED' && observed.command === command.id && observed.contract === command.contract && observed.nonce === command.nonce &&
                observed.bindingId === command.bindingId && observed.summary === 'VUDA_PING_ACK' && command.state !== 'ACKED') {
              step(command, 'DELIVERED')
              step(command, 'ACKED', { result: observed.summary, evidence: { source: 'OFFICIAL_ASSISTANT_MESSAGE', queueId: command.receipt, bindingId: command.bindingId } })
              notice(state, actor.principal, 'RESULT', 'Lead의 비파괴 연결 확인 응답을 받았습니다. 작업 실행·완료는 요청하지 않았습니다.', { command: command.id })
            } else if (observed?.state === 'UNKNOWN' && !['ACKED', 'UNKNOWN'].includes(command.state)) {
              step(command, 'UNKNOWN', { reason: 'EXECUTOR_DISCONNECTED' })
              notice(state, actor.principal, 'BLOCKER', 'Lead 연결 결과를 확인할 수 없습니다. 재전송하지 않았습니다.', { command: command.id })
            }
            continue
          }
          if (observed?.state === 'UNKNOWN' || (task && (task.session !== command.target || task.contract !== command.contract) && ['QUEUED_REMOTE', 'ACKED', 'STARTED', 'VERIFIED', 'DISPATCHING'].includes(command.state))) {
            if (command.state !== 'UNKNOWN') {
              step(command, 'UNKNOWN', { reason: 'EXECUTOR_CONNECTION_UNCONFIRMED' })
              notice(state, actor.principal, 'BLOCKER', 'Agent 연결 또는 계약이 바뀌었습니다. 재전송하지 않았습니다.', { command: command.id, task: command.task })
            }
            continue
          }
          if (observed && task?.contract === command.contract) {
            const chain = ['QUEUED_REMOTE', 'DELIVERED', 'ACKED', 'STARTED', 'VERIFIED', 'COMPLETED']
            const index = chain.indexOf(observed.state)
            const current = chain.indexOf(command.state)
            const phases = observed.phases || [observed.state]
            const phaseEvidence = chain.slice(2, index + 1).every(phase => phases.includes(phase))
            if (index > current && index > 0 && phaseEvidence && observed.command === command.id && observed.contract === command.contract) {
              // Independent VFC/Git evidence is mandatory for verification and completion.
              if ((index < 3 || task.started || task.status === 'COMPLETED') &&
                  (index < 4 || (task.evidenceCount > 0 && task.commit && observed.commit === task.commit && (index < 5 || (task.status === 'COMPLETED' && task.integrated))))) {
                step(command, observed.state, { result: observed.summary || observed.state })
                notice(state, actor.principal, 'RESULT', `${command.task}: ${observed.state}`, { command: command.id, task: command.task })
              }
            }
          }
          // A task record alone cannot bind an execution result to this particular instruction.
          if (['DISPATCHING', 'QUEUED_REMOTE', 'ACKED', 'STARTED', 'VERIFIED'].includes(command.state) && (!task || !task.processLive)) {
            step(command, 'UNKNOWN', { reason: 'EXECUTOR_DISCONNECTED' })
          }
        }
        for (const task of commandId ? [] : snapshot.tasks) {
          const key = `${actor.principal}:${task.id}`
          const previous = state.observed[key]
          const next = hash([task.status, task.commit, task.integrated, task.blocker, task.processLive])
          if (previous && previous !== next && (task.blocker || task.status === 'COMPLETED' || !task.processLive)) {
            notice(state, actor.principal, task.blocker ? 'BLOCKER' : 'REPORT', `${task.id}: ${task.status}${task.integrated ? ' · Git 통합 확인' : ' · 통합 미확인'}`, { task: task.id, contract: task.contract })
          }
          state.observed[key] = next
        }
        return state.notices.filter(n => n.principal === actor.principal && !n.seen.includes(actor.channel))
      })
      // Preparation survives transport failure/expired grants; it never dispatches or edits the historical response.
      if (!nextActionPlanner) return notices
      const current = store.read()
      const plans = new Map()
      for (const n of notices.filter(n => ['RESULT', 'BLOCKER', 'REPORT'].includes(n.type))) {
        const command = current.commands.find(c => c.id === n.context?.command && c.principal === actor.principal)
        const key = command?.id || n.context?.task || 'goals'
        if (!plans.has(key)) {
          try { plans.set(key, await nextActionPlanner({ snapshot, sourceCommand: command, state: current, principal: actor.principal })) }
          catch (error) { plans.set(key, { kind: 'next_action_plan', readOnly: true, state: 'BLOCKED', reason: error.code || 'FOLLOWUP_PREPARATION_UNAVAILABLE', executionAuthorized: false }) }
        }
        n.context = { ...n.context, nextAction: plans.get(key) }
      }
      return notices
    },
    acknowledgeNotice(actor, id) {
      authenticate(actor)
      store.update(state => {
        const item = state.notices.find(n => n.id === id && n.principal === actor.principal)
        if (!item) throw failure('NOTICE_NOT_FOUND')
        if (!item.seen.includes(actor.channel)) item.seen.push(actor.channel)
      })
    },
  }
  return core
}
