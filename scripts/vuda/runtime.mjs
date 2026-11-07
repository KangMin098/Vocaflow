// scripts/vuda/runtime.mjs
import { randomUUID } from 'node:crypto'
import { setTimeout as delay } from 'node:timers/promises'
import { failure } from './store.mjs'
import { localDiagnosticActor } from './advice-diagnostics.mjs'

/** One lightweight local process. No Windows registration, service, server or startup-policy writes. */
export async function runPackageRuntime({ packages, store, actor, id, now, once = false, signal,
  observeOnly = false, intervalMs = 15000, idleIntervalMs = 60000, sleep = (ms, signal) => delay(ms, undefined, { signal }), onReport = () => {}, pid = process.pid,
  alive = n => { try { process.kill(n, 0); return true } catch (e) { return e.code === 'EPERM' } } }) {
  localDiagnosticActor(actor)
  if (!/^[a-zA-Z0-9_-]{1,100}$/.test(id) || typeof observeOnly !== 'boolean' ||
      !Number.isSafeInteger(intervalMs) || intervalMs < 1000 || intervalMs > 60000 ||
      !Number.isSafeInteger(idleIntervalMs) || idleIntervalMs < intervalMs || idleIntervalMs > 60000 || !Number.isFinite(Date.parse(now()))) throw failure('RUNTIME_ARGUMENTS_INVALID')
  const runId = randomUUID(), startedAt = now()
  let recovery = null, observationGap = null, lastFailure = null
  packages.get(actor, id)
  // Existing atomic store is the cross-process lease. No new lock registry or stale-file deletion.
  store.update(s => {
    const p = s.workPackages.find(p => p.id === id && p.principal === actor.principal), previous = p.runtime
    if (previous?.kind === 'LOCAL_STANDALONE' && previous.state === 'RUNNING' && (!Number.isSafeInteger(previous.pid) || alive(previous.pid))) throw failure('RUNTIME_ALREADY_RUNNING')
    if (previous) {
      recovery = { previousRunId: previous.runId, previousState: previous.state, previousReason: previous.reason || null, lastObservedAt: previous.at,
        outcome: previous.state === 'RUNNING' ? 'PREVIOUS_PROCESS_ENDED_CAUSE_UNKNOWN' : 'NORMAL_RESTART' }
      observationGap = previous.observationGap || null
      lastFailure = previous.lastFailure || (previous.state === 'ERROR' ? { at: previous.at, reason: previous.reason } : null)
    }
    p.runtime = { kind: 'LOCAL_STANDALONE', state: 'RUNNING', pid, runId, startedAt, at: startedAt, intervalMs, observeOnly, recovery, rebootAutostart: false }
  })
  let reason = 'ONCE_COMPLETE', last, cycles = 0
  const record = (state, detail = {}) => store.update(s => {
    const p = s.workPackages?.find(p => p.id === id && p.principal === actor.principal)
    if (!p) throw failure('PACKAGE_NOT_FOUND')
    if (p.runtime?.runId !== runId) throw failure('RUNTIME_OWNERSHIP_CHANGED')
    p.runtime = { kind: 'LOCAL_STANDALONE', state, pid, runId, startedAt, at: now(), cycles, intervalMs, observeOnly, recovery, observationGap, lastFailure, rebootAutostart: false, ...detail }
  })
  try {
    record('RUNNING')
    let previousCheck = Date.parse(startedAt), expectedWait = intervalMs
    for (;;) {
      const p = packages.get(actor, id), g = p.executionDelegation?.status === 'ACTIVE' ? p.executionDelegation : p.delegation
      const expires = g?.terms?.expires || g?.expires
      const checkedAt = now(), checkedMs = Date.parse(checkedAt)
      if (!Number.isFinite(checkedMs) || checkedMs < previousCheck) throw failure('RUNTIME_CLOCK_UNTRUSTED')
      if (cycles && checkedMs - previousCheck > expectedWait + 5000) observationGap = {
        from: new Date(previousCheck).toISOString(), to: checkedAt, cause: 'UNKNOWN', executionDuringGap: 'UNKNOWN' }
      previousCheck = checkedMs
      if (signal?.aborted || p.state === 'STOPPED') { reason = 'STOP_REQUESTED'; break }
      if (!g || !['ACTIVE'].includes(g.status)) { reason = 'NO_ACTIVE_DELEGATION'; break }
      if (!Number.isFinite(Date.parse(expires)) || Date.parse(now()) >= Date.parse(expires)) {
        store.update(s => { const p = s.workPackages.find(p => p.id === id); const grant = g.terms ? p.executionDelegation : p.delegation
          if (grant?.id === g.id) grant.status = 'EXPIRED' })
        reason = 'DELEGATION_EXPIRED'; break
      }
      const report = await packages.run(actor, { id, requestEvidence: !observeOnly, observeOnly })
      cycles++; record('RUNNING', { expires })
      const signature = JSON.stringify([report.state, report.portfolio.map(t => [t.taskId, t.state, t.reasons, t.evidence]), report.report])
      const changed = signature !== last
      if (changed) { await onReport(report); last = signature }
      if (once) break
      expectedWait = changed ? intervalMs : idleIntervalMs
      try { await sleep(Math.min(expectedWait, Math.max(0, Date.parse(expires) - Date.parse(now()))), signal) }
      catch (e) { if (!signal?.aborted) throw e }
    }
    record('STOPPED', { reason }); return { kind: 'runtime', id, state: 'STOPPED', reason, cycles }
  } catch (e) {
    reason = e.code || 'RUNTIME_CYCLE_FAILED'
    lastFailure = { at: now(), reason }
    try { record('ERROR', { reason }) } catch { /* No repeat after uncertain persistence. */ }
    throw e
  }
}
