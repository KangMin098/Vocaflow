// scripts/vuda/work-package.mjs
import { randomUUID } from 'node:crypto'
import { hash } from './evidence.mjs'
import { failure } from './store.mjs'
import { localDiagnosticActor, redactDiagnostic } from './advice-diagnostics.mjs'

const active = new Set(['DISPATCHING', 'QUEUED_REMOTE', 'DELIVERED', 'ACKED', 'TIMED_OUT', 'UNKNOWN'])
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
export function createWorkPackages({ store, evidence, now, core, inspectLead, inspectTask, followup }) {
  const busy = new Set()
  const get = (actor, id) => { localDiagnosticActor(actor); return structuredClone(packageOf(store.read(), actor, id)) }
  return {
    get,
    stop(actor, { id }) {
      get(actor, id)
      store.update(state => { const p = packageOf(state, actor, id); p.state = 'STOPPED'
        if (p.delegation) p.delegation.status = 'REVOKED' })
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
      if (!Number.isInteger(maxMessages) || maxMessages < 1 || maxMessages > 20 || !Number.isFinite(Date.parse(expires)) ||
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
    async run(actor, { id, requestEvidence = false, gptRequest = null, collect = true } = {}) {
      localDiagnosticActor(actor)
      const lockKey = `${actor.principal}:${id}`
      if (busy.has(lockKey)) throw failure('PACKAGE_BUSY')
      busy.add(lockKey)
      try {
        let p = get(actor, id)
        if (p.state === 'STOPPED') return { kind: 'work_package', ...p }
        // Only attached, already sent requests are collected. A timed-out send is never retransmitted.
        const linked = store.read().commands.filter(c => c.principal === actor.principal &&
          (c.packageId === id || p.sourceCommandIds.includes(c.id)))
        for (const c of linked.filter(c => c.state === 'QUEUED' && c.approval?.status === 'APPROVED' && !c.sendAttempts)) await core.dispatch(actor, c.id)
        if (collect) for (const c of linked.filter(c => active.has(c.state))) await core.poll(actor, { commandId: c.id })
        if (gptRequest) {
          if (!core.delegate || !p.taskIds.includes(gptRequest.taskId) || !gptRequest.requestId) throw failure('PACKAGE_GPT_SCOPE_INVALID')
          // Reserve before I/O; existing delegate enforces its own exact paid-call approval and budget.
          const key = hash(gptRequest)
          const reserved = store.update(state => { const item = packageOf(state, actor, id); item.gptRequests ||= []
            if (item.gptRequests.some(r => r.key === key || r.requestId === gptRequest.requestId)) return false
            item.gptRequests.push({ key, requestId: gptRequest.requestId, state: 'RESERVED', at: now() }); return true })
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
        const fingerprint = hash([snapshot.head, snapshot.tasks.filter(t => p.taskIds.includes(t.id)),
          state.commands.filter(c => c.principal === actor.principal && (c.packageId === id || p.sourceCommandIds.includes(c.id))).map(c => [c.id, c.state, c.response?.rawDigest]), p.adviceRequestId])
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
          try { executor = await inspectTask(t); if (!executor?.verified || !executor.workspaceVerified) reasons.push('EXECUTOR_OR_WORKSPACE_UNVERIFIED')
            if (!executor?.remainingScopeVerified) reasons.push('REMAINING_PRODUCT_SCOPE_UNVERIFIED') }
          catch { reasons.push('EXECUTOR_OR_WORKSPACE_UNVERIFIED') }
          const newRun = Number.isFinite(Date.parse(t.runStartedAt)) && Date.parse(t.runStartedAt) >= Date.parse(p.createdAt)
          const linkedHandoff = commands.some(c => c.intent === 'task_handoff' && c.sendAttempts && c.ackProof && Date.parse(c.sentAt) >= Date.parse(p.createdAt))
          portfolio.push({ taskId, owner: t.owner, contract: t.contract, canonicalStatus: t.status, observedAt: snapshot.at,
            state: reasons.length ? 'BLOCKED' : 'READY_FOR_HANDOFF', reasons,
            inquiryEligible: t.status === 'READY' && !t.approvalRequired && !!executor?.verified && !!executor?.workspaceVerified &&
              !reasons.includes('DEPENDENCY_NOT_COMPLETED') && !reasons.includes('EXISTING_RUN_OR_HANDOFF_RECONCILE_ONLY'),
            productStarted: newRun && linkedHandoff, currentlyRunning: t.started === true, productAccepted: false,
            taskCompletionVerified: newRun && linkedHandoff && t.status === 'COMPLETED' && t.integrated === true && t.evidenceCount > 0,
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
            apiAuthority: 'EXISTING_EXACT_APPROVAL_ONLY', delegation: item.delegation?.status || 'NOT_GRANTED' }
        })
        if (requestEvidence) {
          for (const t of portfolio) {
            if (t.evidence.some(e => e.result)) {
              store.update(s => packageOf(s, actor, id).actions.push({ taskId: t.taskId, permission: 'AUTO', action: 'REUSE_EXISTING_ANSWER', result: 'NO_NEW_MESSAGE' }))
              continue
            }
            if (!t.inquiryEligible) continue
            try {
              const command = await core.preparePackageInquiry(actor, { packageId: id, taskId: t.taskId, taskContract: t.contract })
              await core.dispatch(actor, command.id)
            } catch (e) { store.update(s => { const item = packageOf(s, actor, id)
              item.actions.push({ taskId: t.taskId, permission: 'DELEGATED_EXECUTION', action: 'READ_ONLY_STATUS', result: 'BLOCKED', reason: e.code || 'INQUIRY_BLOCKED' }) }) }
          }
        }
        return { kind: 'work_package', ...get(actor, id) }
      } finally { busy.delete(lockKey) }
    },
  }
}
