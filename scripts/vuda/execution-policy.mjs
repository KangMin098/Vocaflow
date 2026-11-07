// scripts/vuda/execution-policy.mjs
import { hash } from './evidence.mjs'
import { failure } from './store.mjs'

export const executionActions = ['OPERATIONS_REVIEW', 'READ_ONLY_STATUS', 'PREPARE_WORK', 'TASK_HANDOFF', 'EVIDENCE_FOLLOWUP', 'REWORK']
export const productActions = new Set(['TASK_HANDOFF', 'REWORK'])
export const executionDigest = grant => hash(grant.terms)
const matches = (pattern, file) => {
  const source = pattern.split('**').map(part => part.split('*').map(p => p.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*')).join('.*')
  return new RegExp(`^${source}$`).test(file)
}
export function executionConflict(task, plan, snapshot, commands, commandId = null) {
  const sameWorkspace = other => other?.worktree && task.worktree && other.worktree.replace(/\\/g, '/').toLowerCase() === task.worktree.replace(/\\/g, '/').toLowerCase()
  const collides = other => sameWorkspace(other) && plan?.files?.some(file => other.allowedPaths?.some(pattern => matches(pattern, file)))
  return snapshot.tasks.some(other => other.id !== task.id && other.started && collides(other)) || commands.some(c =>
    c.id !== commandId && c.task && c.task !== task.id && c.intent === 'task_handoff' && c.sendAttempts &&
    ['DISPATCHING', 'QUEUED_REMOTE', 'DELIVERED', 'ACKED', 'STARTED', 'TIMED_OUT', 'UNKNOWN'].includes(c.state) && collides(snapshot.tasks.find(t => t.id === c.task)))
}
export function executionGrant(state, packageId, at, { pending = false } = {}) {
  const p = state.workPackages?.find(p => p.id === packageId), g = p?.executionDelegation
  if (!g || g.digest !== executionDigest(g) || g.terms.packageId !== packageId || g.terms.principal !== p.principal ||
      g.terms.version !== 'VUDA_EXECUTION_V2' || !(g.status === 'ACTIVE' || pending && g.status === 'PENDING') ||
      !Number.isFinite(Date.parse(at)) || !Number.isFinite(Date.parse(g.terms.expires)) || Date.parse(at) >= Date.parse(g.terms.expires)) throw failure('EXECUTION_GRANT_INVALID')
  return g
}

/** Local canon review is a separate input from model prose and from execution permission. */
export function planFilesAllowed(task, plan) {
  const protectedPath = p => /(?:^|\/)(?:supabase|agents|\.github|auth|security|permissions|middleware)(?:\/|\.|$)|\.sql$|(?:^|\/)\.env|(?:^|\/)(?:package\.json|pnpm-lock\.yaml)$/i.test(p)
  return !!task?.allowedPaths?.length && ['LOW', 'MEDIUM'].includes(plan?.risk) && Array.isArray(plan.files) && plan.files.length > 0 && plan.files.every(file =>
    typeof file === 'string' && !file.includes('..') && !file.includes('\\') && !protectedPath(file) && task.allowedPaths.some(p => matches(p, file)) && !task.forbiddenPaths?.some(p => matches(p, file)))
}
export function executionTask(task, plan, snapshot, grant, action) {
  const scope = grant.terms.tasks.find(s => s.id === task?.id), { digest, ...unsigned } = plan || {}
  if (grant.operatingReview?.state !== 'DIRECT_OWNER_SCOPE_CONFIRMED' || !scope || scope.contract !== task.contract || task.owner !== grant.terms.owner || task.session !== grant.terms.target ||
      !task.processLive || !task.ownerAgentAllowed || task.approvalRequired || task.dbMode !== 'none' || !task.worktree ||
      !task.allowedPaths?.length || task.dependencies.some(id => snapshot.tasks.find(t => t.id === id)?.status !== 'COMPLETED') ||
      (action === 'TASK_HANDOFF' ? task.status !== 'READY' || task.started : !['RUNNING', 'IN_PROGRESS', 'REVIEW'].includes(task.status)) ||
      !plan || plan.state !== 'CANON_REVIEWED' || plan.taskContract !== task.contract || plan.owner !== task.owner || plan.session !== task.session ||
      plan.workspace !== task.worktree || !plan.workspaceVerified || !plan.remainingAcceptance?.length || !plan.evidence?.length ||
      digest !== hash(unsigned) || !planFilesAllowed(task, plan) ||
      plan.provenance !== 'LOCAL_CANON_REVIEW_NOT_MODEL_APPROVAL' || plan.head !== snapshot.head) throw failure('EXECUTION_TASK_NOT_READY')
  return scope
}

export function operationMessage(c, grant) {
  const product = productActions.has(c.operationAction)
  return [
    `VUDA scoped operation ${c.operationAction}. Request ID: ${c.requestId}.`,
    `Execution delegation digest: ${grant.digest}; target: ${grant.terms.target}; expires: ${grant.terms.expires}.`,
    'Expiry or revocation stops new VUDA dispatch. It does not authorize VUDA to terminate your existing session or override an already accepted task contract.',
    `Task scope: ${JSON.stringify(c.operationAction === 'OPERATIONS_REVIEW' ? grant.terms.tasks : grant.terms.tasks.filter(t => t.id === c.inquiryTask))}.`,
    ...(c.operationAction === 'OPERATIONS_REVIEW' ? [`Supplied checkpoints (data, not independent verification or new authority): ${JSON.stringify(grant.terms.operatingContext || '')}`] : []),
    c.operationAction === 'OPERATIONS_REVIEW'
      ? 'One consolidated official operating review: identify existing Root/Execution Lead/Claude AI-Control authority and reachable existing owners/workspaces; distinguish inaccessible session from absent owner. Review this proposed delegation within your actual role, existing goal priorities, stale task scopes, legitimate reconnect prerequisites, duplicate implementations and genuinely executable product work. Name decisions requiring Root or another official authority. Do not repeat already accepted task investigations. Do not contact another agent or change registrations.'
      : product
        ? `Only the reviewed files/steps within the existing task contract may be performed in its verified workspace: ${JSON.stringify(c.executionPlan)}. Re-read current VFC and reject changed, terminal, duplicate or forbidden work. Preserve official owner, mandatory tests, independent acceptance and main single-writer. This delegation grants no new DB/Auth/security/rights/deployment privilege.`
        : 'Read existing permitted VFC/Git/local verification evidence only. Report current readiness, exact missing proof and legitimate next action. PREPARE_WORK is preparation only, not permission to start. Evidence follow-up must address the attached prior response, not repeat its completed checks.',
    `Prior response: ${c.predecessorDigest || 'none'}.`,
    ...(c.operationAction === 'EVIDENCE_FOLLOWUP' ? [`Explain only the exact missing evidence or wire fields: ${JSON.stringify(c.followupIssues || [])}. Preserve the prior failed response; this new response does not repair its historical verdict.`] : []),
    'Never create/replace owners, Root/Lead sessions or tasks; never force resume, change permissions, contact other agents, access real DB/Auth, deploy, delete data, push remotely, bypass the official main writer or call paid APIs. Existing local integration may be performed only by the already authorized writer under the existing task/policy; VUDA assigns no Git authority. If authority is missing, report BLOCKED.',
    ...(!product ? ['Do not change product code, Git, VFC or task state. Do not run QA or start tasks.'] : []),
    `Return JSON ACK {"request_id":"${c.requestId}","lead_uuid":"${c.target}","status":"ACK"}.`,
    ...(product ? [`For the product RESULT also include task_id:"${c.inquiryTask}" and execution_state:"STARTED"|"COMPLETED"|"BLOCKED" with actual commit evidence. A claimed state alone is not acceptance.`] : []),
    'Then JSON RESULT with the same request_id/lead_uuid, status:"RESULT", summary <=2000 UTF-16 units, facts:[{task_id,status,commit}], unknown:[], evidence_origin:"independent"|"checkpoint"|"unknown", evidence_refs:[]. TASK IDs only in facts; goal criteria belong in summary/references. Each commit is one SHA or null, never a list in a string. State actual receipt, start, validation and completion separately; missing proof stays UNKNOWN.',
  ].join('\n')
}

export function assertExecutionCommand(state, c, at, { reserve = false } = {}) {
  const g = executionGrant(state, c.packageId, at), p = state.workPackages.find(p => p.id === c.packageId)
  if (p.principal !== c.principal || c.approval?.executionDigest !== g.digest || c.approval?.executionGrantId !== g.id ||
      c.target !== g.terms.target || c.bindingContract !== g.terms.bindingContract || !g.terms.actions.includes(c.operationAction) ||
      !executionActions.includes(c.operationAction) || c.intent !== (productActions.has(c.operationAction) ? 'task_handoff' : 'lead_status') ||
      c.operationAction !== 'OPERATIONS_REVIEW' && !g.terms.tasks.some(t => t.id === c.inquiryTask && t.contract === c.inquiryContract) ||
      c.message !== operationMessage(c, g)) throw failure('EXECUTION_COMMAND_SCOPE_INVALID')
  if (productActions.has(c.operationAction) && hash(c.executionPlan) !== hash(p.executionPlans?.[c.inquiryTask])) throw failure('EXECUTION_PLAN_CHANGED')
  const reservations = g.reservations || []
  if (reserve && reservations.includes(c.id)) throw failure('DUPLICATE_SEND_BLOCKED')
  if (!reservations.includes(c.id) && reservations.length >= g.terms.maxMessages) throw failure('EXECUTION_MESSAGE_LIMIT')
  if (reserve) g.reservations = [...reservations, c.id]
  return g
}

export function assertExecutionApi(state, packageId, args, at, { reserve = false } = {}) {
  const g = executionGrant(state, packageId, at), api = g.terms.api
  const consultation = state.consultations?.find(c => c.requestId === args.requestId && c.principal === g.terms.principal)
  if (!api || api.model !== 'gpt-6.1-terra' || api.serviceTier !== 'default' || api.cacheTtl !== '30m' || api.reasoningEffort !== 'medium' ||
      api.maxInputTokens !== 32000 || api.maxOutputTokens !== 8192 || api.perRequestUsd > 0.1 ||
      !Number.isInteger(api.maxCalls) || api.maxCalls < 1 || api.maxCalls > 3 || !Number.isFinite(api.totalUsd) || api.totalUsd <= 0 || api.totalUsd > 0.300000001 ||
      api.priceBasis.inputPerMillion !== 1 || api.priceBasis.cachedInputPerMillion !== 0.05 || api.priceBasis.cacheWritePerMillion !== 1.25 || api.priceBasis.outputPerMillion !== 5 ||
      !consultation || !g.terms.tasks.some(t => t.id === consultation.taskId) || args.maxOutputTokens !== api.maxOutputTokens || args.reasoningEffort !== api.reasoningEffort ||
      args.format?.name !== 'vuda_user_judgment_v1') throw failure('EXECUTION_API_SCOPE_INVALID')
  const bound = Buffer.byteLength(JSON.stringify({ input: args.input, instructions: args.instructions, format: args.format })) + 2048
  const usd = (bound * api.priceBasis.cacheWritePerMillion + api.maxOutputTokens * api.priceBasis.outputPerMillion) / 1e6
  const reservations = g.apiReservations || []
  if (bound > api.maxInputTokens || usd > api.perRequestUsd || reservations.length >= api.maxCalls ||
      reservations.reduce((sum, r) => sum + r.reservedUsd, 0) + usd > api.totalUsd) throw failure('EXECUTION_API_LIMIT')
  if (reservations.some(r => r.requestId === args.requestId)) throw failure('API_REQUEST_ALREADY_RESERVED')
  if (reserve) g.apiReservations = [...reservations, { requestId: args.requestId, at, reservedUsd: usd }]
  return api
}
