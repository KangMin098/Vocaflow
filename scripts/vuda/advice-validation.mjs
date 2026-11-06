// scripts/vuda/advice-validation.mjs
import { hash } from './evidence.mjs'
import { failure } from './store.mjs'

export const compactOutputBytes = 1536
export const compactAdviceSchema = { type: 'object', additionalProperties: false, properties: {
  decision: { type: 'string', enum: ['INFORMATION', 'ANALYSIS', 'RECOMMENDATION', 'BLOCKED', 'UNKNOWN'] },
  claims: { type: 'array', maxItems: 2, items: { type: 'object', additionalProperties: false, properties: {
    field: { type: 'string', maxLength: 32, pattern: '^[a-zA-Z.]+$' },
    value: { anyOf: [{ type: 'string', maxLength: 64, pattern: '^[a-zA-Z0-9_.-]+$' }, { type: 'boolean' }, { type: 'null' }] },
    evidence_ids: { type: 'array', maxItems: 1, items: { type: 'string', maxLength: 96, pattern: '^EV-T-[0-9]+-[a-f0-9]{64}$' } },
  }, required: ['field', 'value', 'evidence_ids'] } },
  uncertainties: { type: 'array', maxItems: 2, items: { type: 'string', maxLength: 64 } },
  next_action: { type: 'string', enum: ['REPORT_ONLY', 'REQUEST_READ_ONLY_STATUS', 'PROPOSE_EXISTING_TASK_WORK', 'REQUEST_USER_APPROVAL', 'BLOCKED'] },
  approval_required: { type: 'boolean' },
}, required: ['decision', 'claims', 'uncertainties', 'next_action', 'approval_required'] }

/** Wire-only compiler compatibility: exact sent IDs replace regex/length intersection; local checks stay strict. */
export function compactRequestSchema(registry) {
  if (!Array.isArray(registry) || !registry.length || registry.length > 40 || registry.some(e =>
    !e || !/^T-\d+$/.test(e.taskId || '') || !new RegExp(`^EV-${e.taskId}-[a-f0-9]{64}$`).test(e.id || '') ||
    e.id.length > 96 || !/^[a-f0-9]{64}$/.test(e.sha256 || ''))) throw failure('COMPACT_EVIDENCE_REGISTRY_INVALID')
  const schema = structuredClone(compactAdviceSchema)
  schema.properties.claims.items.properties.evidence_ids.items = { type: 'string', enum: [...new Set(registry.map(e => e.id))] }
  // Keep length enforcement in decodeCompactAdvice, not in the server's regex/length compiler.
  const stripWireLengths = node => {
    if (!node || typeof node !== 'object') return
    delete node.maxLength
    for (const value of Object.values(node)) if (value && typeof value === 'object') stripWireLengths(value)
  }
  stripWireLengths(schema)
  return schema
}

/** Same five fields/types; judgment prose belongs in next_action and never becomes an executable action. */
export function judgmentRequestSchema(registry) {
  const schema = compactRequestSchema(registry)
  schema.properties.next_action = { type: 'string' }
  return schema
}

export function decodeJudgmentAdvice(value, registry, taskId, owner) {
  if (typeof value?.next_action !== 'string' || !value.next_action.trim() || value.next_action.length > 2000) {
    throw Object.assign(failure('ADVICE_RESPONSE_INVALID'), { stage: 'SCHEMA', issues: [{ code: 'JUDGMENT_TEXT_INVALID', field: 'next_action' }] })
  }
  // Existing compact validation still checks every field, claim, ID and uncertainty. Prose is bounded separately.
  const decoded = decodeCompactAdvice({ ...value, next_action: 'REPORT_ONLY' }, registry, taskId, owner)
  return { ...decoded, recommendedNextAction: value.next_action, action: 'REPORT_ONLY',
    grounds: ['Five-field user-delegate analysis; typed facts and narrative quality are independently evaluated.'] }
}

export function decodeCompactAdvice(value, registry, taskId, owner) {
  const invalid = (field, code = 'COMPACT_SCHEMA_INVALID') => { throw Object.assign(failure('ADVICE_RESPONSE_INVALID'), { stage: 'SCHEMA', issues: [{ code, field }] }) }
  if (!value || typeof value !== 'object' || Array.isArray(value)) invalid('response')
  for (const field of compactAdviceSchema.required) if (!(field in value)) invalid(field, 'REQUIRED_FIELD_MISSING')
  if (Object.keys(value).some(k => !compactAdviceSchema.required.includes(k)) || !compactAdviceSchema.properties.decision.enum.includes(value.decision) ||
      !compactAdviceSchema.properties.next_action.enum.includes(value.next_action) || typeof value.approval_required !== 'boolean') invalid('response')
  if (Buffer.byteLength(JSON.stringify(value)) > compactOutputBytes) invalid('response', 'COMPACT_BYTE_LIMIT_EXCEEDED')
  if (!Array.isArray(value.uncertainties) || value.uncertainties.length > 2 || value.uncertainties.some(v => typeof v !== 'string' || [...v].length > 64)) invalid('uncertainties')
  if (!Array.isArray(value.claims) || value.claims.length > 2) invalid('claims', 'MAX_TWO_CORE_CLAIMS')
  const claims = value.claims.map((c, i) => {
    const field = `claims[${i}]`
    if (!c || typeof c !== 'object' || Array.isArray(c) || Object.keys(c).sort().join(',') !== 'evidence_ids,field,value' ||
        typeof c.field !== 'string' || !/^[a-zA-Z.]{1,32}$/.test(c.field) ||
        c.value !== null && typeof c.value !== 'boolean' && (typeof c.value !== 'string' || !/^[a-zA-Z0-9_.-]{1,64}$/.test(c.value)) ||
        !Array.isArray(c.evidence_ids) || c.evidence_ids.length > 1 || c.evidence_ids.some(id => typeof id !== 'string' || !/^EV-T-\d+-[a-f0-9]{64}$/.test(id) || id.length > 96)) invalid(field)
    // An exact sent ID binds TASK/SHA/version. Never accept an arbitrary model-supplied SHA or fill missing IDs.
    return { id: `C${i + 1}`, task_id: taskId, field: c.field, value: c.value, evidence_ids: c.evidence_ids,
      evidence_sha256: c.evidence_ids.map(id => registry.find(e => e.id === id)?.sha256 || 'MISSING') }
  })
  if ((value.decision === 'UNKNOWN' || claims.length < 2 || claims.some(c => c.value === null || !c.evidence_ids.length)) && !value.uncertainties.length) invalid('uncertainties', 'UNKNOWN_NEEDS_EXPLANATION')
  return { decisionType: value.decision === 'UNKNOWN' ? 'INFORMATION' : value.decision, grounds: ['Compact typed claims; no independent acceptance of prose.'],
    claims, evidenceRefs: [...new Set(claims.flatMap(c => c.evidence_ids))], targetExecutor: owner,
    recommendedNextAction: value.next_action, action: value.next_action, userApprovalRequired: value.approval_required,
    unknowns: value.uncertainties, executionForbiddenWhen: ['No execution, approval or external session message is authorized.'] }
}

export function incompleteAdvice(response) {
  if (response.responseStatus !== 'incomplete') return
  const truncated = response.incompleteReason === 'max_output_tokens'
  throw Object.assign(failure(truncated ? 'OUTPUT_TRUNCATED' : 'API_RESPONSE_INCOMPLETE'), {
    stage: 'OUTPUT', category: truncated ? 'OUTPUT_TRUNCATED' : 'ADVICE_UNVERIFIED',
    issues: [{ code: truncated ? 'MAX_OUTPUT_TOKENS' : 'RESPONSE_INCOMPLETE', field: 'response.status', reason: response.incompleteReason || 'UNKNOWN' }],
  })
}

export const evidenceMaxAgeMs = 30 * 60000
export const claimSchema = { type: 'object', additionalProperties: false, properties: {
  id: { type: 'string' }, task_id: { type: 'string' }, field: { type: 'string' },
  value: { type: ['string', 'boolean', 'null'] },
  evidence_ids: { type: 'array', items: { type: 'string' } },
  evidence_sha256: { type: 'array', items: { type: 'string' } },
}, required: ['id', 'task_id', 'field', 'value', 'evidence_ids', 'evidence_sha256'] }

/** IDs bind one TASK and source content/version; verification time is kept separately. */
export function evidenceRegistry(context) {
  const taskId = context.task.id
  const make = (source, sha256, version, facts, independent = true, observedAt = context.observedAt) => ({
    id: `EV-${taskId}-${hash([source, sha256, version])}`, taskId, source, sha256, version,
    verifiedAt: context.observedAt, observedAt, independent, facts,
  })
  return [
    make('VFC TASK_QUEUE', hash(context.task), context.task.contract, {
      'task.status': context.task.status, 'task.contract': context.task.contract, 'task.owner': context.task.owner,
      'task.hasRun': context.task.hasRun, 'task.started': context.task.started,
    }),
    make('Git HEAD/rev-list', hash([context.head, context.task.commit, context.task.integrated]), context.head, {
      'git.head': context.head, 'git.commit': context.task.commit, 'git.integrated': context.task.integrated,
    }),
    ...(context.qa ? [make(context.qa.path, context.qa.sha256, context.qa.ref, { 'qa.result': context.qa.result,
      'qa.commit': context.qa.commit, 'qa.observedAt': context.qa.observedAt }, true, context.qa.observedAt)] : []),
    make(context.goal.ref, context.goal.sha256, context.goal.sha256, {}, true),
    ...context.followupEvidence.map(e => make(`VFC evidence metadata:${e.ref}`, hash(e), e.ref,
      { 'followup.recordedResult': e.result }, false, e.observedAt)),
    ...(context.documents || []).map(d => make(d.ref, d.sha256, d.sha256, {})),
    ...(context.leadReports || []).map(r => make(`VUDA report:${r.requestId}`, hash(r), r.requestId,
      { 'lead.state': r.state, 'lead.independentlyVerified': r.independentlyVerified })),
  ]
}

const issue = (code, field, claimId = null, evidenceId = null, detail = {}) => ({ code, field, claimId, evidenceId, ...detail })
export function checkClaims(result, registry, taskId, at) {
  const entries = new Map(registry.map(e => [e.id, e]))
  const issues = []
  const resolve = (id, field, claimId, sha256) => {
    const evidence = entries.get(id)
    if (!evidence) {
      const otherTask = /^EV-(T-\d+)-/.exec(id)?.[1]
      issues.push(issue(otherTask && otherTask !== taskId ? 'EVIDENCE_TASK_MISMATCH' : 'EVIDENCE_ID_NOT_SENT', field, claimId, id))
      return null
    }
    if (evidence.taskId !== taskId) { issues.push(issue('EVIDENCE_TASK_MISMATCH', field, claimId, id, { expected: taskId, actual: evidence.taskId })); return null }
    if (sha256 !== undefined && sha256 !== evidence.sha256) { issues.push(issue('EVIDENCE_SHA_MISMATCH', field, claimId, id, { expected: evidence.sha256, actual: sha256 })); return null }
    const age = Date.parse(at) - Date.parse(evidence.verifiedAt)
    if (!Number.isFinite(age) || age < -1000 || age > evidenceMaxAgeMs) { issues.push(issue('EVIDENCE_STALE', field, claimId, id)); return null }
    return evidence
  }
  result.evidenceRefs.forEach((id, index) => resolve(id, `evidenceRefs[${index}]`, null))
  const usedIds = new Set()
  const claims = result.claims.map((claim, index) => {
    const field = `claims[${index}]`
    const begin = issues.length
    if (usedIds.has(claim.id)) issues.push(issue('CLAIM_ID_DUPLICATE', `${field}.id`, claim.id))
    usedIds.add(claim.id)
    if (claim.task_id !== taskId) issues.push(issue('CLAIM_TASK_MISMATCH', `${field}.task_id`, claim.id, null, { expected: taskId, actual: claim.task_id }))
    if (claim.evidence_ids.length !== claim.evidence_sha256.length) issues.push(issue('CLAIM_SHA_COUNT_MISMATCH', field, claim.id))
    const refs = claim.evidence_ids.map((id, n) => resolve(id, `${field}.evidence_ids[${n}]`, claim.id, claim.evidence_sha256[n] ?? 'MISSING'))
    let state = 'UNKNOWN'
    let reason = 'NO_INDEPENDENT_EVIDENCE'
    if (issues.length === begin && claim.value !== null && refs.length) {
      const independent = refs.filter(e => e?.independent)
      const authority = registry.filter(e => e.taskId === taskId && e.independent && Object.hasOwn(e.facts, claim.field) &&
        Number.isFinite(Date.parse(e.verifiedAt)) && Date.parse(at) - Date.parse(e.verifiedAt) >= -1000 && Date.parse(at) - Date.parse(e.verifiedAt) <= evidenceMaxAgeMs)
      if (authority.some(e => e.facts[claim.field] !== claim.value)) { state = 'CONTRADICTED'; reason = 'CLAIM_CONFLICTS_WITH_AUTHORITY' }
      else if (independent.some(e => Object.hasOwn(e.facts, claim.field) && e.facts[claim.field] === claim.value)) { state = 'SUPPORTED'; reason = 'TYPED_FACT_MATCHES_INDEPENDENT_EVIDENCE' }
      else if (independent.length) { state = 'UNSUPPORTED'; reason = 'REFERENCED_CONTENT_DOES_NOT_SUPPORT_FIELD' }
    }
    if (state === 'CONTRADICTED' || state === 'UNSUPPORTED') issues.push(issue(reason, `${field}.value`, claim.id, claim.evidence_ids[0] || null,
      { assertedField: claim.field, assertedValue: claim.value }))
    return { id: claim.id, field: claim.field, value: claim.value, state, reason, evidenceIds: claim.evidence_ids }
  })
  return { stage: 'EVIDENCE', state: issues.length ? 'REJECTED' : 'CHECKED', issues, claims,
    importantClaimsSupported: claims.length > 0 && claims.every(c => c.state === 'SUPPORTED'),
    freeTextState: 'UNKNOWN', freeTextReason: 'Prose and recommendations are model inference, not independently verified claims.' }
}
