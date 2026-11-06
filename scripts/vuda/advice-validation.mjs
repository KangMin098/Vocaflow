// scripts/vuda/advice-validation.mjs
import { hash } from './evidence.mjs'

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
    make(context.qa.path, context.qa.sha256, context.qa.ref, { 'qa.result': context.qa.result,
      'qa.commit': context.qa.commit, 'qa.observedAt': context.qa.observedAt }, true, context.qa.observedAt),
    make(context.goal.ref, context.goal.sha256, context.goal.sha256, {}, true),
    ...context.followupEvidence.map(e => make(`VFC evidence metadata:${e.ref}`, hash(e), e.ref,
      { 'followup.recordedResult': e.result }, false, e.observedAt)),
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
