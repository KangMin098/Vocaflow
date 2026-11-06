// scripts/vuda/advice-diagnostics.mjs
import { createHash } from 'node:crypto'
import { SECRET_PATTERNS } from '../../agents/scripts/lib.mjs'
import { failure } from './store.mjs'

export const diagnosticRetentionMs = 30 * 86400000
export function redactDiagnostic(value) {
  if (typeof value === 'string') {
    let text = value
    for (const pattern of SECRET_PATTERNS) text = text.replace(new RegExp(pattern.re.source, 'g'), '[SECRET]')
    return text.replace(/("?(?:password|api[_ -]?key|secret|token|authorization|encrypted_content)"?\s*[:=]\s*)(?:"[^"\r\n]*"|'[^'\r\n]*'|[^\s,;}]+)/gi, '$1[SECRET]')
      .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[EMAIL]')
      .replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, '[IP]')
      .replace(/[A-Za-z]:[\\/][^\s"'<>]+|\/(?:Users|home)\/[^\s"'<>]+/g, '[LOCAL_PATH]')
  }
  if (Array.isArray(value)) return value.map(redactDiagnostic)
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) =>
    [redactDiagnostic(key), /^(?:password|api_?key|secret|token|authorization|encrypted_content)$/i.test(key) ? '[SECRET]' : redactDiagnostic(item)]))
  return value
}
export const localDiagnosticActor = actor => {
  if (actor?.channel !== 'local' || actor.role !== 'approver' || !actor.principal) throw failure('ADVICE_LOCAL_IDENTITY_REQUIRED')
}

/** Retain a replay-prevention tombstone; delete expired payloads including report context and conversation text. */
export function expireDiagnostics(state, principal, at) {
  for (const c of state.consultations || []) {
    if (c.principal !== principal || !c.diagnostic || c.diagnostic.expired || Date.parse(c.diagnostic.expiresAt) > Date.parse(at)) continue
    const { requestId, responseId, model, responseStatus, receivedAt, expiresAt, validation } = c.diagnostic
    c.diagnostic = { requestId, responseId, model, responseStatus, receivedAt, expiresAt, expired: true,
      validation: { state: validation?.state || 'UNKNOWN', stage: validation?.stage || 'UNKNOWN', reason: 'DIAGNOSTIC_EXPIRED' } }
    c.report = { kind: 'gpt_advice', requestId, state: 'BLOCKED', reason: 'DIAGNOSTIC_EXPIRED', sendAuthorized: false, executionAuthorized: false, approvalCreated: false }
    c.text = null
    c.state = 'BLOCKED'
  }
}
export function responseDiagnostic(response, requestId, registry, at) {
  const output = typeof response.output === 'string' ? response.output : ''
  const redacted = redactDiagnostic(output)
  const transport = redactDiagnostic(response.transport || { source: 'CALLER_RECEIPT_NO_HTTP_SOURCE' })
  const rawBody = transport.rawBody
  if (typeof rawBody === 'string') {
    transport.rawBody = rawBody.slice(0, 131072)
    transport.rawBodyRedacted = rawBody !== response.transport.rawBody
    transport.rawBodyStorageTruncated = rawBody.length > 131072
  }
  if (transport.parsedBody && JSON.stringify(transport.parsedBody).length > 131072) {
    transport.parsedBody = null; transport.parsedBodyStorageOmitted = true
  }
  const outputItems = redactDiagnostic(response.outputItems ?? null)
  return redactDiagnostic({ requestId, responseId: response.responseId || null, model: response.model || null,
    responseStatus: response.responseStatus || null, incompleteReason: response.incompleteReason || null, usageId: response.usageId || null, usage: response.usage || null,
    usageObservation: response.usageObservation || null, requestSettings: response.requestSettings || null,
    responseReasoning: response.responseReasoning || null, extraction: response.extraction || null, transport,
    outputItems: JSON.stringify(outputItems).length > 65536 ? null : outputItems,
    outputItemsStorageOmitted: JSON.stringify(outputItems).length > 65536,
    estimatedUsd: response.estimatedUsd ?? null, billingActualUsd: null, priceBasis: response.priceBasis || null,
    output: redacted.slice(0, 65536), outputRedacted: output !== redacted, outputTruncated: redacted.length > 65536,
    modelOutputTruncated: response.responseStatus === 'incomplete' && response.incompleteReason === 'max_output_tokens',
    outputSha256: createHash('sha256').update(output).digest('hex'), evidence: registry,
    receivedAt: response.receivedAt || at, persistedAt: at, expiresAt: new Date(Date.parse(at) + diagnosticRetentionMs).toISOString(),
    validation: { stage: 'RECEIVED', state: 'NOT_VALIDATED', issues: [] } })
}

export function readAdviceDiagnostic({ store, actor, requestId, now }) {
  localDiagnosticActor(actor)
  const before = store.read().consultations?.find(c => c.principal === actor.principal && c.requestId === requestId)
  if (!before) throw failure('ADVICE_DIAGNOSTIC_NOT_FOUND')
  if (before.diagnostic && !before.diagnostic.expired && !(Date.parse(before.diagnostic.expiresAt) > Date.parse(now()))) store.update(state => expireDiagnostics(state, actor.principal, now()))
  const c = store.read().consultations.find(c => c.principal === actor.principal && c.requestId === requestId)
  const legacyCostUnknown = c.diagnostic && !c.diagnostic.expired && !c.diagnostic.usageObservation &&
    (c.diagnostic.usage == null || c.diagnostic.usage.input_tokens === 0 && c.diagnostic.usage.output_tokens === 0)
  return redactDiagnostic({ requestId, state: ['RESERVED', 'RECEIVED'].includes(c.state) ? 'UNKNOWN' : c.state,
    diagnostic: c.diagnostic || null,
    ...(legacyCostUnknown ? { costAssessment: { state: 'UNKNOWN', estimatedUsd: null, billingActualUsd: null,
      retainedHistoricalEstimateUsd: c.diagnostic.estimatedUsd ?? null, reason: 'LEGACY_MISSING_OR_ZERO_USAGE_NOT_CONFIRMED' } } : {}),
    reason: c.report?.reason || (['RESERVED', 'RECEIVED'].includes(c.state) ? 'ADVICE_INTERRUPTED_OR_STORAGE_FAILURE' : null) })
}
