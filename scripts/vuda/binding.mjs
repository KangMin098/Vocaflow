// scripts/vuda/binding.mjs
import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { hash } from './evidence.mjs'
import { failure } from './store.mjs'

/** VUDA consent only. Never changes the VFC owner, session, task or writer. */
export function createBinding({ store, controlRoot, now, callerThread, callerPid, principal, verifyIdeProcess = null, identifyProcess = pid => {
  if (!Number.isSafeInteger(pid) || pid < 1 || process.platform !== 'win32') throw failure('PROCESS_IDENTITY_UNAVAILABLE')
  let processRecord
  try {
    processRecord = JSON.parse(execFileSync('C:/Windows/System32/WindowsPowerShell/v1.0/powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `CimCmdlets\\Get-CimInstance Win32_Process -Filter 'ProcessId=${pid}' | Microsoft.PowerShell.Utility\\Select-Object ProcessId,ParentProcessId,Name,ExecutablePath,CommandLine,CreationDate | Microsoft.PowerShell.Utility\\ConvertTo-Json -Compress`], {
      env: { ...process.env, PSModulePath: 'C:/Windows/System32/WindowsPowerShell/v1.0/Modules' },
      encoding: 'utf8', timeout: 5000, windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] }))
  } catch { throw failure('PROCESS_IDENTITY_UNAVAILABLE') }
  const args = processRecord?.CommandLine?.match(/"[^"]*"|[^\s]+/g)?.map(value => value.replace(/^"|"$/g, '')) || []
  return { pid: processRecord?.ProcessId, parentPid: processRecord?.ParentProcessId, codex: processRecord?.Name?.toLowerCase() === 'codex.exe', executable: processRecord?.ExecutablePath, args, createdAt: processRecord?.CreationDate }
}, processAlive = pid => {
  try { process.kill(pid, 0); return true } catch { return false }
} }) {
  const owner = id => JSON.parse(fs.readFileSync(path.join(controlRoot, 'state/OWNERSHIP_REGISTRY.json'), 'utf8').replace(/^\uFEFF/, '')).owners?.[id]
  const validate = grant => {
    if (!grant || grant.revokedAt || Date.parse(grant.expires) <= Date.parse(now()) || grant.principal !== principal) throw failure('LEAD_CONNECTION_NOT_APPROVED')
    const session = owner(grant.owner)?.current_session
    if (session?.agent !== 'codex' || (session.session_id || session.label) !== grant.session || session.pid !== grant.pid || !processAlive(grant.pid)) throw failure('LEAD_BINDING_CHANGED')
    return grant
  }
  return {
    inspect({ ownerId, sessionId, codeHome }) {
      const record = owner(ownerId)
      const session = record?.current_session
      if (!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(sessionId || '') || session?.agent !== 'codex' ||
          (session.session_id || session.label) !== sessionId || !Number.isSafeInteger(session.pid) || !processAlive(session.pid)) throw failure('LEAD_BINDING_CHANGED')
      const process = identifyProcess(session.pid)
      if (process.pid !== session.pid || !process.codex || !process.createdAt) throw failure('PROCESS_IDENTITY_UNCONFIRMED')
      // The approved IDE profile is opt-in; native CLI identity still requires its UUID argument.
      const ide = verifyIdeProcess ? verifyIdeProcess({ record, session, process, ownerId, sessionId, codeHome }) : null
      if (!ide && !process.args.includes(sessionId)) throw failure('PROCESS_IDENTITY_UNCONFIRMED')
      if (!codeHome || !fs.statSync(codeHome).isDirectory()) throw failure('CODEX_HOME_REQUIRED')
      const contract = { owner: ownerId, session: sessionId, pid: session.pid, processCreatedAt: process.createdAt, boundAt: session.bound_at, worktrees: record.worktrees || [], ...(ide ? { ide } : {}) }
      return { ...contract, codeHome: path.resolve(codeHome), contract: hash(contract), role: ide ? 'ROOT_COORDINATION' : 'EXECUTION_LEAD', executionLeadOwnerRequired: false }
    },
    current() { return validate(store.read().leadConnection) },
    register({ ownerId, codeHome }) {
      const session = owner(ownerId)?.current_session
      if (!callerThread || !Number.isSafeInteger(callerPid) || session?.agent !== 'codex' ||
          (session.session_id || session.label) !== callerThread || session.pid !== callerPid || !processAlive(callerPid)) throw failure('LEAD_SELF_REGISTRATION_REQUIRED')
      if (!codeHome || !fs.statSync(codeHome).isDirectory()) throw failure('CODEX_HOME_REQUIRED')
      const grant = { id: randomUUID(), principal, owner: ownerId, session: callerThread, pid: callerPid,
        codeHome: path.resolve(codeHome), scope: 'READ_ONLY_PING', connection: 'proxy', at: now(), expires: new Date(Date.parse(now()) + 3600000).toISOString() }
      store.update(state => { state.leadConnection = grant })
      return { owner: grant.owner, session: grant.session, scope: grant.scope, expires: grant.expires }
    },
    revoke() {
      store.update(state => {
        if (!state.leadConnection || state.leadConnection.principal !== principal) throw failure('LEAD_CONNECTION_NOT_APPROVED')
        state.leadConnection.revokedAt = now()
      })
      return { state: 'REVOKED' }
    },
  }
}
