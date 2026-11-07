// scripts/vuda/runtime.mjs
import { randomUUID } from 'node:crypto'
import { failure } from './store.mjs'
import { localDiagnosticActor } from './advice-diagnostics.mjs'

/** One lightweight local process. No Windows registration, service, server or startup-policy writes. */
export async function runPackageRuntime({ packages, store, actor, id, now, once = false, signal,
  intervalMs = 15000, sleep = ms => new Promise(resolve => setTimeout(resolve, ms)), onReport = () => {}, pid = process.pid,
  alive = n => { try { process.kill(n, 0); return true } catch (e) { return e.code === 'EPERM' } } }) {
  localDiagnosticActor(actor)
  if (!/^[a-zA-Z0-9_-]{1,100}$/.test(id) || !Number.isSafeInteger(intervalMs) || intervalMs < 1000 || intervalMs > 60000) throw failure('RUNTIME_ARGUMENTS_INVALID')
  const runId = randomUUID(), startedAt = now()
  packages.get(actor, id)
  // Existing atomic store is the cross-process lease. No new lock registry or stale-file deletion.
  store.update(s => {
    const p = s.workPackages.find(p => p.id === id && p.principal === actor.principal), previous = p.runtime
    if (previous?.kind === 'LOCAL_STANDALONE' && previous.state === 'RUNNING' && (!Number.isSafeInteger(previous.pid) || alive(previous.pid))) throw failure('RUNTIME_ALREADY_RUNNING')
    p.runtime = { kind: 'LOCAL_STANDALONE', state: 'RUNNING', pid, runId, startedAt, at: startedAt, intervalMs, rebootAutostart: false }
  })
  let reason = 'ONCE_COMPLETE', last, cycles = 0
  const record = (state, detail = {}) => store.update(s => {
    const p = s.workPackages?.find(p => p.id === id && p.principal === actor.principal)
    if (!p) throw failure('PACKAGE_NOT_FOUND')
    if (p.runtime?.runId !== runId) throw failure('RUNTIME_OWNERSHIP_CHANGED')
    p.runtime = { kind: 'LOCAL_STANDALONE', state, pid, runId, startedAt, at: now(), cycles, intervalMs, rebootAutostart: false, ...detail }
  })
  try {
    record('RUNNING')
    for (;;) {
      const p = packages.get(actor, id), g = p.executionDelegation?.status === 'ACTIVE' ? p.executionDelegation : p.delegation
      const expires = g?.terms?.expires || g?.expires
      if (signal?.aborted || p.state === 'STOPPED') { reason = 'STOP_REQUESTED'; break }
      if (!g || !['ACTIVE'].includes(g.status)) { reason = 'NO_ACTIVE_DELEGATION'; break }
      if (!Number.isFinite(Date.parse(expires)) || Date.parse(now()) >= Date.parse(expires)) {
        store.update(s => { const p = s.workPackages.find(p => p.id === id); const grant = g.terms ? p.executionDelegation : p.delegation
          if (grant?.id === g.id) grant.status = 'EXPIRED' })
        reason = 'DELEGATION_EXPIRED'; break
      }
      const report = await packages.run(actor, { id, requestEvidence: true })
      cycles++; record('RUNNING', { expires })
      const signature = JSON.stringify([report.state, report.portfolio.map(t => [t.taskId, t.state, t.reasons, t.evidence]), report.report])
      if (signature !== last) { await onReport(report); last = signature }
      if (once) break
      await sleep(Math.min(intervalMs, Math.max(0, Date.parse(expires) - Date.parse(now()))))
    }
    record('STOPPED', { reason }); return { kind: 'runtime', id, state: 'STOPPED', reason, cycles }
  } catch (e) {
    reason = e.code || 'RUNTIME_CYCLE_FAILED'
    try { record('ERROR', { reason }) } catch { /* No repeat after uncertain persistence. */ }
    throw e
  }
}
