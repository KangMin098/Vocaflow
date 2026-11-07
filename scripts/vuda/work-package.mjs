// scripts/vuda/work-package.mjs
import { randomUUID } from 'node:crypto'
import { hash } from './evidence.mjs'
import { failure } from './store.mjs'
import { localDiagnosticActor, redactDiagnostic } from './advice-diagnostics.mjs'
import { executionActions, executionDigest, executionGrant, assertExecutionCommand, planFilesAllowed } from './execution-policy.mjs'

const active = new Set(['DISPATCHING', 'QUEUED_REMOTE', 'DELIVERED', 'ACKED', 'STARTED', 'VERIFIED', 'TIMED_OUT', 'UNKNOWN'])
const concerns = (c, taskId) => {
  if (c.task === taskId || c.inquiryTask === taskId || c.verifiedFacts?.some(f => f.task === taskId)) return true
  try { return JSON.parse(c.response?.rawText || '{}').facts?.some(f => f.task_id === taskId) === true } catch { return false }
}
const packageOf = (state, actor, id) => {
  const item = state.workPackages?.find(p => p.id === id && p.principal === actor.principal)
  if (!item) throw failure('PACKAGE_NOT_FOUND')
  return item
}
const contractOf = grant => ({ packageId: grant.packageId, principal: grant.principal, target: grant.target,
  bindingContract: grant.bindingContract, tasks: grant.tasks, actions: grant.actions, expires: grant.expires,
  maxMessages: grant.maxMessages, apiBudgetUsd: grant.apiBudgetUsd, policyVersion: grant.policyVersion })

/** This proposal is inert. Only an explicit local decision on its exact digest activates it. */
export function assertPackageDelegation(state, command, at, { reserve = false } = {}) {
  if (command.executionGrant) return assertExecutionCommand(state, command, at, { reserve })
  const p = state.workPackages?.find(p => p.id === command.packageId && p.principal === command.principal)
  const g = p?.delegation
  if (!g || g.status !== 'ACTIVE' || g.digest !== hash(contractOf(g)) || g.digest !== command.approval?.delegationDigest ||
      g.id !== command.approval?.delegationId || g.target !== command.target || g.bindingContract !== command.bindingContract ||
      g.policyVersion !== 'VUDA_READ_ONLY_DELEGATION_V1' || g.apiBudgetUsd !== 0 || g.actions.length !== 1 || g.actions[0] !== 'READ_ONLY_STATUS' ||
      !Number.isFinite(Date.parse(at)) || !Number.isFinite(Date.parse(g.expires)) || Date.parse(g.expires) <= Date.parse(at) ||
      command.intent !== 'lead_status' || !g.tasks.some(t => t.id === command.inquiryTask && t.contract === command.inquiryContract) ||
      command.message !== packageInquiryMessage(command)) throw failure('PACKAGE_DELEGATION_INVALID')
  const reserved = g.reservations || []
  if (reserve && reserved.includes(command.id)) throw failure('DUPLICATE_SEND_BLOCKED')
  if (!reserved.includes(command.id) && reserved.length >= g.maxMessages) throw failure('PACKAGE_MESSAGE_LIMIT')
  if (reserve) g.reservations = [...reserved, command.id]
  return g
}

/** Fixed read-only template. Model output and goal prose cannot become executable instructions. */
export function packageInquiryMessage(c) {
  return [
    'VUDA delegated READ-ONLY status/evidence inquiry. No task execution or permission change is authorized.',
    `Request ID: ${c.requestId}; task: ${c.inquiryTask}; contract: ${c.inquiryContract}.`,
    'Read permitted existing VFC/Git evidence for this task only. Explain current state, unmet acceptance evidence, existing owner/contact availability, duplicate work and the next legitimate route. Separate independently checked facts from checkpoints and UNKNOWN.',
    'Do not modify files, Git, VFC, DB/Auth or permissions; do not run QA, start/reopen tasks, contact other agents, restore/resume sessions, deploy or call paid APIs. No new tasks, owners, sessions or servers.',
    `Reply with JSON ACK {"request_id":"${c.requestId}","lead_uuid":"${c.target}","status":"ACK"}.`,
    `Then JSON RESULT with the same request_id/lead_uuid, status:"RESULT", summary <=2000 UTF-16 units, facts:[{task_id:"${c.inquiryTask}",status,commit}], unknown:[], evidence_origin:"independent"|"checkpoint"|"unknown", evidence_refs:[].`,
    'facts contains TASK IDs only, never goal/criterion IDs. Each commit is one lowercase 7-40 hex SHA or null; multiple commits use separate fact entries. Maximum 50 facts and 20 unknown strings of <=500 units. Name consulted evidence/SHA/time; ACK and main inclusion do not prove product acceptance.',
  ].join('\n')
}

/** Bounded in-process continuation of Core, not a server, scheduler or replacement executor. */
export function createWorkPackages({ store, evidence, now, core, inspectLead, inspectTask, followup, nextActionPlanner = null }) {
  const busy = new Set()
  const get = (actor, id) => { localDiagnosticActor(actor); return structuredClone(packageOf(store.read(), actor, id)) }
  return {
    get,
    stop(actor, { id }) {
      get(actor, id)
      store.update(state => { const p = packageOf(state, actor, id); p.state = 'STOPPED'
        if (p.delegation) p.delegation.status = 'REVOKED'
        if (p.executionDelegation) p.executionDelegation.status = 'REVOKED' })
      return get(actor, id)
    },
    async proposeExecution(actor, { id, expires, maxMessages = 16, apiCalls = 3, operatingContext = '' }) {
      const p = get(actor, id), snapshot = await evidence(), lead = inspectLead()
      if (typeof operatingContext !== 'string' || operatingContext.length > 6000 || redactDiagnostic(operatingContext) !== operatingContext ||
          !Number.isInteger(maxMessages) || maxMessages < 1 || maxMessages > 30 || ![0, 1, 2, 3].includes(apiCalls) ||
          !Number.isFinite(Date.parse(expires)) || Date.parse(expires) <= Date.parse(now()) || Date.parse(expires) > Date.parse(now()) + 12 * 3600000) throw failure('EXECUTION_GRANT_BOUNDS')
      const reservations = store.read().usage, at = now()
      const sum = prefix => reservations.filter(r => r.at.startsWith(prefix)).reduce((n, r) => n + r.reservedUsd, 0)
      const api = apiCalls ? { model: 'gpt-6.1-terra', reasoningEffort: 'medium', maxInputTokens: 32000, maxOutputTokens: 8192,
        serviceTier: 'default', cacheTtl: '30m', priceBasis: { inputPerMillion: 1, cachedInputPerMillion: 0.05, cacheWritePerMillion: 1.25, outputPerMillion: 5 },
        perRequestUsd: 0.1, maxCalls: apiCalls, totalUsd: Number((apiCalls * 0.1).toFixed(9)),
        budgetClock: 'UTC', previousReservedDayUsd: sum(at.slice(0, 10)), previousReservedMonthUsd: sum(at.slice(0, 7)),
        dailyUsd: Number((sum(at.slice(0, 10)) + apiCalls * 0.1).toFixed(9)), monthlyUsd: Number((sum(at.slice(0, 7)) + apiCalls * 0.1).toFixed(9)),
        priceSource: 'https://developers.openai.com/api/docs/models/gpt-6.1-terra', worstRequestUsd: 0.08096 } : null
      const terms = { version: 'VUDA_EXECUTION_V2', packageId: id, principal: actor.principal, owner: lead.owner, target: lead.session,
        reviewRequestId: randomUUID(),
        operatingContext,
        bindingContract: lead.contract, tasks: p.taskIds.map(id => { const t = snapshot.tasks.find(t => t.id === id)
          if (!t) throw failure('PACKAGE_TASK_UNKNOWN'); return { id, contract: t.contract, owner: t.owner, session: t.session } }),
        actions: executionActions, expires, maxMessages, api, pcStartupChanges: false, newOwnersOrSessions: false,
        forbidden: ['DB/Auth/security/rights/deployment changes', 'owner/session rebinding', 'Root/Claude messages', 'VUDA Git writes, remote push or main-writer bypass', 'T-0002 handoff resend'],
        productGate: 'Verified local canon plan, exact existing owner, workspace, READY/dependencies, db_scope=none, no mandatory approval, no prior handoff; REWORK requires failed-result predecessor.' }
      store.update(state => { const item = packageOf(state, actor, id)
        if (item.executionDelegation?.status === 'ACTIVE') throw failure('EXECUTION_GRANT_ALREADY_ACTIVE')
        const grant = { id: randomUUID(), status: 'PENDING', terms, reservations: [], apiReservations: [] }
        grant.digest = executionDigest(grant); item.executionDelegation = grant })
      return get(actor, id)
    },
    async decideExecution(actor, { id, digest, decision }) {
      const p = get(actor, id), g = p.executionDelegation
      if (!g || digest !== g.digest || digest !== executionDigest(g) || !['approve', 'reject', 'revoke'].includes(decision)) throw failure('EXECUTION_APPROVAL_MISMATCH')
      if (decision === 'approve') {
        executionGrant(store.read(), id, now(), { pending: true })
        if (g.status !== 'PENDING' || inspectLead().contract !== g.terms.bindingContract) throw failure('EXECUTION_APPROVAL_STALE')
        const snapshot = await evidence()
        if (g.terms.tasks.some(t => snapshot.tasks.find(q => q.id === t.id)?.contract !== t.contract)) throw failure('PACKAGE_CONTRACT_CHANGED')
      }
      store.update(state => { const current = packageOf(state, actor, id).executionDelegation
        if (current.digest !== digest || current.status !== g.status) throw failure('PACKAGE_APPROVAL_CHANGED')
        current.status = decision === 'approve' ? 'ACTIVE' : decision === 'reject' ? 'REJECTED' : 'REVOKED'
        current.decidedBy = actor.principal; current.decidedAt = now() })
      return get(actor, id)
    },
    async reviewPlan(actor, { id, taskId, plan }) {
      const p = get(actor, id), snapshot = await evidence(), task = snapshot.tasks.find(t => t.id === taskId)
      if (!p.taskIds.includes(taskId) || !task || !plan || !planFilesAllowed(task, plan) || plan.taskContract !== task.contract || plan.head !== snapshot.head ||
          plan.owner !== task.owner || plan.session !== task.session || plan.workspace !== task.worktree ||
          !Array.isArray(plan.remainingAcceptance) || !plan.remainingAcceptance.length || !Array.isArray(plan.evidence) || !plan.evidence.length ||
          !Array.isArray(plan.steps) || !plan.steps.length || plan.unresolvedContractConflict !== false ||
          redactDiagnostic(plan.steps).join('') !== plan.steps.join('')) throw failure('EXECUTION_PLAN_INVALID')
      if (plan.remainingAcceptance.some(i => !Number.isInteger(i) || i < 0 || i >= (task.acceptance?.length || 0))) throw failure('EXECUTION_PLAN_ACCEPTANCE_UNKNOWN')
      const verified = await inspectTask(task, { snapshot, packageId: id, candidatePlan: plan })
      if (!verified?.verified || !verified.workspaceVerified || !verified.planEvidenceVerified) throw failure('EXECUTION_PLAN_EVIDENCE_UNVERIFIED')
      const reviewed = { ...plan, state: 'CANON_REVIEWED', provenance: 'LOCAL_CANON_REVIEW_NOT_MODEL_APPROVAL', workspaceVerified: true,
        reviewedBy: actor.principal, reviewerKind: 'VUDA_LOCAL_AGENT_CANON_REVIEW', humanApproval: false, reviewedAt: now() }
      reviewed.digest = hash(reviewed)
      store.update(state => { const item = packageOf(state, actor, id); item.executionPlans ||= {}; item.executionPlans[taskId] = reviewed })
      return get(actor, id)
    },
    async reviewOrganization(actor, { id, requestId, responseDigest }) {
      const p = get(actor, id), g = executionGrant(store.read(), id, now()), lead = inspectLead()
      const c = store.read().commands.find(c => c.id === requestId && c.principal === actor.principal && c.packageId === id && c.operationAction === 'OPERATIONS_REVIEW')
      if (!c?.deliveryProof || !c.ackProof || !c.evidence?.result?.protocolVerified || !c.response?.rawDigest || c.response.rawDigest !== responseDigest ||
          lead.contract !== g.terms.bindingContract || lead.owner !== g.terms.owner || c.approval.executionDigest !== g.digest) throw failure('OFFICIAL_REVIEW_EVIDENCE_REQUIRED')
      const snapshot = await evidence()
      if (g.terms.tasks.some(t => snapshot.tasks.find(q => q.id === t.id)?.contract !== t.contract)) throw failure('PACKAGE_CONTRACT_CHANGED')
      store.update(s => { packageOf(s, actor, id).executionDelegation.operatingReview = { state: 'DIRECT_OWNER_SCOPE_CONFIRMED', requestId,
        responseDigest, observedAt: now(), owner: lead.owner, target: lead.session,
        reviewerKind: 'VUDA_LOCAL_AGENT_CANON_REVIEW', humanApproval: false,
        interpretation: 'Canonical direct task ownership only; not Root authority, owner rebinding or global policy acceptance.' } })
      return get(actor, id)
    },
    async open(actor, { id = randomUUID(), goal, taskIds, adviceRequestId = null, sourceCommandIds = [] }) {
      localDiagnosticActor(actor)
      if (!/^[a-zA-Z0-9_-]{1,100}$/.test(id) || typeof goal !== 'string' || !goal.trim() || goal.length > 4000 || redactDiagnostic(goal) !== goal ||
          !Array.isArray(taskIds) || !taskIds.length || taskIds.length > 30 || new Set(taskIds).size !== taskIds.length ||
          taskIds.some(id => !/^T-\d+$/.test(id)) || !Array.isArray(sourceCommandIds) || sourceCommandIds.length > 30) throw failure('PACKAGE_INPUT_INVALID')
      const snapshot = await evidence()
      if (taskIds.some(id => !snapshot.tasks.some(t => t.id === id))) throw failure('PACKAGE_TASK_UNKNOWN')
      const key = hash({ goal, taskIds, adviceRequestId, sourceCommandIds })
      store.update(state => {
        state.workPackages ||= []
        const prior = state.workPackages.find(p => p.id === id)
        if (prior) { if (prior.principal !== actor.principal || prior.key !== key) throw failure('PACKAGE_ID_CONFLICT'); return }
        if (sourceCommandIds.some(id => !state.commands.some(c => c.id === id && c.principal === actor.principal))) throw failure('PACKAGE_SOURCE_UNKNOWN')
        state.workPackages.push({ id, principal: actor.principal, goal, taskIds, adviceRequestId, sourceCommandIds, key,
          state: 'PLANNED', createdAt: now(), cycles: 0, actions: [], portfolio: [], delegation: null,
          policy: { apiBudgetUsd: 0, productExecution: false, modelDecisionIsApproval: false } })
      })
      return get(actor, id)
    },
    async propose(actor, { id, expires, maxMessages = 8 }) {
      const p = get(actor, id), snapshot = await evidence(), lead = inspectLead()
      if (!Number.isInteger(maxMessages) || maxMessages < 0 || maxMessages > 20 || !Number.isFinite(Date.parse(expires)) ||
          Date.parse(expires) <= Date.parse(now()) || Date.parse(expires) > Date.parse(now()) + 12 * 3600000) throw failure('PACKAGE_DELEGATION_BOUNDS')
      const tasks = p.taskIds.map(id => { const t = snapshot.tasks.find(t => t.id === id); if (!t) throw failure('PACKAGE_TASK_UNKNOWN'); return { id, contract: t.contract } })
      store.update(state => {
        const item = packageOf(state, actor, id)
        if (item.delegation?.status === 'ACTIVE') throw failure('PACKAGE_DELEGATION_ACTIVE')
        const grant = { id: randomUUID(), packageId: id, principal: actor.principal, target: lead.session, bindingContract: lead.contract,
          tasks, actions: ['READ_ONLY_STATUS'], expires, maxMessages, apiBudgetUsd: 0, policyVersion: 'VUDA_READ_ONLY_DELEGATION_V1',
          status: 'PENDING', reservations: [], revocation: 'package-decision with decision=revoke; immediately blocks unsent requests' }
        grant.digest = hash(contractOf(grant)); item.delegation = grant
      })
      return get(actor, id)
    },
    async decide(actor, { id, digest, decision }) {
      const p = get(actor, id), g = p.delegation
      if (!g || digest !== g.digest || digest !== hash(contractOf(g)) || !['approve', 'reject', 'revoke'].includes(decision)) throw failure('PACKAGE_APPROVAL_MISMATCH')
      if (decision === 'approve') {
        if (g.status !== 'PENDING' || Date.parse(g.expires) <= Date.parse(now()) || inspectLead().contract !== g.bindingContract) throw failure('PACKAGE_APPROVAL_STALE')
        const s = await evidence()
        if (g.tasks.some(t => s.tasks.find(q => q.id === t.id)?.contract !== t.contract)) throw failure('PACKAGE_CONTRACT_CHANGED')
      }
      store.update(state => {
        const item = packageOf(state, actor, id)
        if (item.delegation.digest !== digest || item.delegation.status !== g.status) throw failure('PACKAGE_APPROVAL_CHANGED')
        item.delegation.status = decision === 'approve' ? 'ACTIVE' : decision === 'revoke' ? 'REVOKED' : 'REJECTED'
        item.delegation.decidedBy = actor.principal; item.delegation.decidedAt = now()
      })
      return get(actor, id)
    },
    async run(actor, { id, requestEvidence = false, gptRequest = null, collect = true, observeOnly = false } = {}) {
      localDiagnosticActor(actor)
      if (typeof observeOnly !== 'boolean' || observeOnly && (requestEvidence || gptRequest)) throw failure('OBSERVATION_ARGUMENTS_INVALID')
      const lockKey = `${actor.principal}:${id}`
      if (busy.has(lockKey)) throw failure('PACKAGE_BUSY')
      busy.add(lockKey)
      try {
        let p = get(actor, id)
        if (p.state === 'STOPPED') return { kind: 'work_package', ...p }
        // Only attached, already sent requests are collected. A timed-out send is never retransmitted.
        const linkedToPackage = c => c.principal === actor.principal &&
          (c.packageId === id || p.sourceCommandIds.includes(c.id) || p.taskIds.includes(c.task) && c.sendAttempts)
        const linked = store.read().commands.filter(linkedToPackage)
        if (!observeOnly) for (const c of linked.filter(c => c.state === 'QUEUED' && c.approval?.status === 'APPROVED' && !c.sendAttempts)) await core.dispatch(actor, c.id)
        if (collect) for (const c of linked.filter(c => active.has(c.state) && (!observeOnly || c.sendAttempts))) await core.poll(actor, { commandId: c.id })
        const operatingResult = store.read().commands.find(c => c.packageId === id && c.operationAction === 'OPERATIONS_REVIEW' && c.response?.rawDigest)
        if (!observeOnly && !gptRequest && p.executionDelegation?.status === 'ACTIVE' && p.executionDelegation.terms.api && operatingResult &&
            !p.gptRequests?.some(r => r.sourceDigest === operatingResult.response.rawDigest)) {
          gptRequest = { requestId: randomUUID(), taskId: p.taskIds.includes('T-0020') ? 'T-0020' : p.taskIds[0], executionPackageId: id,
            sourceDigest: operatingResult.response.rawDigest, sourceCommandId: operatingResult.id,
            text: 'Analyze the newly received official operating review against existing goals, exact task contracts, existing implementations and approval boundaries. Separate facts, unknown authority, genuine remaining work and a concrete safe next action. No model output grants execution permission.' }
        }
        if (gptRequest) {
          if (!core.delegate || !p.taskIds.includes(gptRequest.taskId) || !gptRequest.requestId) throw failure('PACKAGE_GPT_SCOPE_INVALID')
          // Reserve before I/O; existing delegate enforces its own exact paid-call approval and budget.
          const key = hash(gptRequest)
          const reserved = store.update(state => { const item = packageOf(state, actor, id); item.gptRequests ||= []
            if (item.gptRequests.some(r => r.key === key || r.requestId === gptRequest.requestId)) return false
            item.gptRequests.push({ key, requestId: gptRequest.requestId, sourceDigest: gptRequest.sourceDigest || null, state: 'RESERVED', at: now() }); return true })
          if (reserved) {
            let result
            try { result = await core.delegate(actor, gptRequest) } catch (e) { result = { state: 'BLOCKED', reason: e.code || 'GPT_OUTCOME_UNKNOWN' } }
            store.update(state => { const item = packageOf(state, actor, id), r = item.gptRequests.find(r => r.key === key)
              r.state = result.state || 'UNKNOWN'; r.reason = result.reason || null
              if (result.state === 'ANSWERED') item.adviceRequestId = gptRequest.requestId })
          }
        }
        p = get(actor, id)
        const snapshot = await evidence(), state = store.read()
        if (p.executionDelegation?.status === 'ACTIVE' && requestEvidence) {
          try { const review = await core.preparePackageOperation(actor, { packageId: id, action: 'OPERATIONS_REVIEW' }); await core.dispatch(actor, review.id) }
          catch (e) { store.update(s => { packageOf(s, actor, id).operatingReviewBlocker = e.code || 'OPERATING_REVIEW_BLOCKED' }) }
        }
        const fingerprint = hash([snapshot.head, snapshot.tasks.filter(t => p.taskIds.includes(t.id)),
          state.commands.filter(linkedToPackage).map(c => [c.id, c.state, c.response?.rawDigest]), p.adviceRequestId])
        let advice = p.advice || { state: 'BLOCKED', reason: 'NO_APPROVED_GPT_RESULT', modelActionQuality: 'UNKNOWN' }
        if (p.adviceRequestId && (p.fingerprint !== fingerprint || !p.advice)) {
          try { const plan = await followup(actor, { requestId: p.adviceRequestId }); advice = { state: plan.stage4A, source: p.adviceRequestId,
            modelActionQuality: plan.source.modelActionQuality, provenance: plan.provenance, plans: plan.plans } }
          catch (e) { advice = { state: 'BLOCKED', reason: e.code || 'ADVICE_VERIFICATION_FAILED', modelActionQuality: 'UNKNOWN' } }
        }
        const portfolio = []
        for (const taskId of p.taskIds) {
          const t = snapshot.tasks.find(t => t.id === taskId)
          const reasons = []
          if (!t) { portfolio.push({ taskId, state: 'BLOCKED', reasons: ['TASK_MISSING'] }); continue }
          const commands = state.commands.filter(c => c.principal === actor.principal && concerns(c, taskId))
          if (t.status !== 'READY') reasons.push(`CANONICAL_${t.status}`)
          if (t.approvalRequired) reasons.push('OFFICIAL_APPROVAL_REQUIRED')
          if (!['none', 'read'].includes(t.dbMode)) reasons.push('DB_SCOPE_NOT_ELIGIBLE')
          if (t.dependencies.some(dep => snapshot.tasks.find(t => t.id === dep)?.status !== 'COMPLETED')) reasons.push('DEPENDENCY_NOT_COMPLETED')
          if (t.started || commands.some(c => c.intent === 'task_handoff' && c.sendAttempts)) reasons.push('EXISTING_RUN_OR_HANDOFF_RECONCILE_ONLY')
          let executor
          try { executor = await inspectTask(t, { snapshot, packageId: id }); if (!executor?.verified || !executor.workspaceVerified) reasons.push('EXECUTOR_OR_WORKSPACE_UNVERIFIED')
            if (!executor?.remainingScopeVerified) reasons.push('REMAINING_PRODUCT_SCOPE_UNVERIFIED') }
          catch { reasons.push('EXECUTOR_OR_WORKSPACE_UNVERIFIED') }
          const newRun = Number.isFinite(Date.parse(t.runStartedAt)) && Date.parse(t.runStartedAt) >= Date.parse(p.createdAt)
          const linkedHandoff = commands.some(c => c.intent === 'task_handoff' && c.sendAttempts && c.ackProof && Date.parse(c.sentAt) >= Date.parse(p.createdAt))
          portfolio.push({ taskId, owner: t.owner, contract: t.contract, canonicalStatus: t.status, observedAt: snapshot.at,
            state: reasons.length ? 'BLOCKED' : 'READY_FOR_HANDOFF', reasons,
            inquiryEligible: t.status === 'READY' && !t.approvalRequired && !!executor?.verified && !!executor?.workspaceVerified &&
              !reasons.includes('DEPENDENCY_NOT_COMPLETED') && !reasons.includes('EXISTING_RUN_OR_HANDOFF_RECONCILE_ONLY'),
            productStarted: newRun && linkedHandoff, currentlyRunning: t.started === true, productAccepted: false,
            taskCompletionVerified: newRun && linkedHandoff && t.status === 'COMPLETED' && t.integrated === true && t.evidenceCount > 0 &&
              commands.some(c => c.intent === 'task_handoff' && c.state === 'COMPLETED' && c.validation?.state === 'VERIFIED'),
            evidence: commands.map(c => ({ requestId: c.id, state: c.state, received: !!c.deliveryProof, ack: !!c.ackProof,
              result: !!c.response, validation: c.validation?.state || 'UNKNOWN', digest: c.response?.rawDigest || null })),
            nextAction: reasons.length ? 'PRESERVE_BLOCKER_AND_CONTINUE_INDEPENDENT_TASK' : 'PREPARE_EXISTING_CONTRACT_HANDOFF_WITH_REQUIRED_AUTHORITY',
            executor: executor?.verified ? { owner: executor.owner, session: executor.session } : null })
        }
        store.update(s => { const item = packageOf(s, actor, id)
          item.cycles++; item.fingerprint = fingerprint; item.observedAt = snapshot.at; item.head = snapshot.head
          item.portfolio = portfolio; item.advice = advice; item.state = portfolio.some(t => t.state === 'READY_FOR_HANDOFF') ? 'READY_FOR_HANDOFF' : 'BLOCKED'
          item.selectedNextTask = portfolio.find(t => t.state === 'READY_FOR_HANDOFF')?.taskId || null
          item.actions = portfolio.map(t => ({ taskId: t.taskId, permission: 'AUTO', action: t.nextAction, result: t.state }))
          item.report = { productStartsObserved: portfolio.filter(t => t.productStarted).length, productAcceptance: 'NOT_GRANTED',
            actualE2E: portfolio.some(t => t.taskCompletionVerified) ? 'TASK_COMPLETION_VERIFIED_PRODUCT_ACCEPTANCE_SEPARATE' : 'NOT_ACCEPTED',
            apiAuthority: item.executionDelegation?.status === 'ACTIVE' && item.executionDelegation.terms.api ? 'BOUNDED_EXECUTION_DELEGATION' : 'EXISTING_EXACT_APPROVAL_ONLY',
            delegation: item.delegation?.status || 'NOT_GRANTED', executionDelegation: item.executionDelegation?.status || 'NOT_GRANTED' }
        })
        if (requestEvidence) {
          for (const t of portfolio) {
            if (p.executionDelegation?.status === 'ACTIVE') {
              if (p.executionDelegation.operatingReview?.state !== 'DIRECT_OWNER_SCOPE_CONFIRMED') continue
              const source = store.read().commands.findLast(c => c.packageId === id && c.executionGrant && concerns(c, t.taskId) && c.response)
              const action = source?.verification?.independentReview?.state === 'FAILED' ? 'REWORK'
                : source?.validation?.issues?.length ? 'EVIDENCE_FOLLOWUP' : null
              if (action) {
                try { const command = await core.preparePackageOperation(actor, { packageId: id, action, taskId: t.taskId, predecessorId: source.id }); await core.dispatch(actor, command.id) }
                catch (e) { store.update(s => packageOf(s, actor, id).actions.push({ taskId: t.taskId, action, result: 'BLOCKED', reason: e.code || 'FOLLOWUP_BLOCKED' })) }
                continue
              }
            }
            if (p.executionDelegation?.status === 'ACTIVE' && t.state === 'READY_FOR_HANDOFF') {
              try { const command = await core.preparePackageOperation(actor, { packageId: id, action: 'TASK_HANDOFF', taskId: t.taskId }); await core.dispatch(actor, command.id) }
              catch (e) { store.update(s => packageOf(s, actor, id).actions.push({ taskId: t.taskId, action: 'TASK_HANDOFF', result: 'BLOCKED', reason: e.code || 'HANDOFF_BLOCKED' })) }
              continue
            }
            if (t.evidence.some(e => e.result)) {
              store.update(s => packageOf(s, actor, id).actions.push({ taskId: t.taskId, permission: 'AUTO', action: 'REUSE_EXISTING_ANSWER', result: 'NO_NEW_MESSAGE' }))
              continue
            }
            if (!t.inquiryEligible) continue
            try {
              const command = p.executionDelegation?.status === 'ACTIVE'
                ? await core.preparePackageOperation(actor, { packageId: id, action: 'PREPARE_WORK', taskId: t.taskId })
                : await core.preparePackageInquiry(actor, { packageId: id, taskId: t.taskId, taskContract: t.contract })
              await core.dispatch(actor, command.id)
            } catch (e) { store.update(s => { const item = packageOf(s, actor, id)
              item.actions.push({ taskId: t.taskId, permission: 'DELEGATED_EXECUTION', action: 'READ_ONLY_STATUS', result: 'BLOCKED', reason: e.code || 'INQUIRY_BLOCKED' }) }) }
          }
        }
        let nextAction = null
        if (nextActionPlanner) {
          try { nextAction = await nextActionPlanner({ state: store.read(), principal: actor.principal }) }
          catch (error) { nextAction = { state: 'BLOCKED', readOnly: true, reason: error.code || 'FOLLOWUP_PREPARATION_UNAVAILABLE', executionAuthorized: false } }
        }
        return { kind: 'work_package', ...get(actor, id), ...(nextAction ? { nextAction } : {}) }
      } finally { busy.delete(lockKey) }
    },
  }
}
