// scripts/vuda/codex.mjs
import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import path from 'node:path'
import { failure } from './store.mjs'
import { readOfficialHistory, messageDigest } from './history.mjs'
import { assertPackageDelegation } from './work-package.mjs'

/** Reuses the existing official stdio client. Does not resume/take over an existing writer. */
export async function createCodexTransport({ controlRoot, repoRoot, executable, binding = null, targetConfig = null, localHistory = null, store = null, authorizeRoot = null, rootApprovalScope = 'DL0294_ROOT_COORDINATION', now = () => new Date().toISOString(), run = execFileSync, rpcFactory = null }) {
  const { createStdioAppServer } = await import(pathToFileURL(path.join(controlRoot, 'lib/execution-coordinator-transport.mjs')))
  let rpc
  const confirmed = new Set()
  const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i
  let connectedGrant = null
  let officialUnavailable = null
  async function connect() {
    if (!executable && !rpcFactory) throw failure('OFFICIAL_API_NOT_CONFIGURED')
    if (officialUnavailable) throw failure(officialUnavailable)
    const grant = targetConfig || binding?.current()
    if (binding && !targetConfig && (!grant || (connectedGrant && connectedGrant !== grant.id))) throw failure('LEAD_BINDING_CHANGED')
    if (!rpc || rpc.closed) {
      rpc = (rpcFactory || createStdioAppServer)({ executable, args: ['app-server', 'proxy'], cwd: repoRoot,
        env: grant ? { ...process.env, CODEX_HOME: grant.codeHome } : process.env, requestTimeoutMs: 10000 })
      try { await rpc.initialize() } catch (error) { officialUnavailable = error.code || 'OFFICIAL_API_UNAVAILABLE'; rpc.close(); throw failure(officialUnavailable) }
      connectedGrant = grant?.id || null
    }
    return rpc
  }
  return {
    inspect() {
      if (!targetConfig || !binding) throw failure('LEAD_TARGET_NOT_CONFIGURED')
      return binding.inspect(targetConfig)
    },
    binding() {
      if (!binding) throw failure('LEAD_CONNECTION_NOT_APPROVED')
      return binding.current()
    },
    supports(intent) { return targetConfig ? ['lead_status', 'task_handoff'].includes(intent) : !binding || (!!rpcFactory && binding.current().scope === 'READ_ONLY_PING' && intent === 'ping') },
    async probe(task) {
      confirmed.delete(task.session)
      if (!uuid.test(task.session || '') || task.agent !== 'codex' || !task.processLive) throw failure('EXECUTOR_UNBOUND')
      if (targetConfig) {
        if (!executable && !rpcFactory) throw failure('EXECUTABLE_REQUIRED')
        if (this.inspect().session !== task.session) throw failure('LEAD_BINDING_CHANGED')
        // PID/UUID/VFC are checked independently. An unloaded reader is not the writer's runtime state.
        await this.observe({ requestId: 'VUDA-PREFLIGHT-' + task.session, target: task.session, sentAt: now(), intent: 'lead_status' })
        confirmed.add(task.session)
        return
      }
      if (binding && binding.current().session !== task.session) throw failure('LEAD_BINDING_CHANGED')
      const server = await connect()
      const response = await server.request('thread/read', { threadId: task.session, includeTurns: false })
      if (response?.thread?.id !== task.session || !['idle', 'active'].includes(response.thread.status?.type)) throw failure('EXECUTOR_UNAVAILABLE')
      confirmed.add(task.session)
    },
    verified(task) { return task.agent === 'codex' && task.processLive && confirmed.has(task.session) },
    async send(command) {
      if (!confirmed.has(command.target)) throw failure('EXECUTOR_UNVERIFIED')
      if (targetConfig) {
        const current = this.inspect()
        const root = command.intent === 'root_coordination' && !!authorizeRoot
        if ((!root && !['lead_status', 'task_handoff'].includes(command.intent)) || command.target !== current.session || command.bindingContract !== current.contract || command.messageHash !== messageDigest(command.message)) throw failure('LEAD_BINDING_CHANGED')
        const scope = root ? rootApprovalScope : command.intent === 'task_handoff' ? command.executionGrant ? 'ONE_DELEGATED_EXISTING_TASK_ACTION' : 'ONE_EXISTING_READ_ONLY_TASK_HANDOFF' : 'ONE_READ_ONLY_LEAD_STATUS_MESSAGE'
        if (!store) throw failure('OUTBOUND_APPROVAL_REQUIRED')
        store.update(state => {
          const stored = state.commands.find(c => c.id === command.id)
          const approval = stored?.approval
          if (!approval || approval.status !== 'APPROVED' || approval.scope !== scope || approval.digest !== command.approval?.digest ||
              (command.intent === 'task_handoff' && (approval.task !== command.task || approval.taskContract !== command.contract || stored.contract !== command.contract)) ||
              Date.parse(approval.expires) <= Date.parse(now()) || stored.state !== 'DISPATCHING' || stored.target !== command.target || stored.principal !== command.principal ||
              stored.messageHash !== command.messageHash || stored.requestId !== command.requestId || stored.bindingContract !== current.contract) throw failure('OUTBOUND_APPROVAL_REQUIRED')
          if (stored.sendAttempts) throw failure('DUPLICATE_SEND_BLOCKED')
          if (root) authorizeRoot(state, stored, now(), { reserve: true })
          if (stored.packageId || ['DELEGATION', 'EXECUTION_DELEGATION'].includes(approval.source)) {
            if (stored.message !== command.message || stored.inquiryTask !== command.inquiryTask || stored.inquiryContract !== command.inquiryContract) throw failure('PACKAGE_COMMAND_CHANGED')
            assertPackageDelegation(state, stored, now(), { reserve: true })
          }
          stored.sendAttempts = 1
          stored.sentAt = now()
          stored.approval.consumedAt = stored.sentAt
        })
        // A reservation survives uncertain CLI outcomes. Never queue this request again.
        const output = run(executable, ['queue', '--thread', command.target, '--message', command.message], {
          cwd: repoRoot, env: { ...process.env, CODEX_HOME: current.codeHome }, encoding: 'utf8', windowsHide: true,
          timeout: 15000, maxBuffer: 65536, stdio: ['ignore', 'pipe', 'pipe'],
        })
        const match = /Queued message ([a-f0-9-]{36}) for thread ([a-f0-9-]{36})/i.exec(output)
        if (!match || match[2] !== command.target) throw failure('QUEUE_OUTCOME_UNKNOWN')
        return { id: match[1], queued: true, ack: false }
      }
      // Earlier self-registration is connection identity, not fresh user permission to send another ping.
      if (binding && !rpcFactory) throw failure('OUTBOUND_APPROVAL_REQUIRED')
      const grant = binding?.current()
      if (grant && (grant.session !== command.target || command.intent !== 'ping' || command.bindingId !== grant.id)) throw failure('CONNECTION_SCOPE_FORBIDDEN')
      const text = command.intent === 'ping' ? [
        'VUDA read-only connection verification, explicitly authorized by the local user and your VUDA self-registration.',
        'Do not create/start tasks, change files or VFC, resume other sessions, run tests, integrate main, access DB or send external messages.',
        'Return exactly one assistant JSON line confirming receipt. Include the command, contract, bindingId and nonce below, state ACKED, and summary VUDA_PING_ACK. No execution/completion claim is requested.',
        JSON.stringify({ command: command.id, contract: command.contract, bindingId: command.bindingId, nonce: command.nonce }),
      ].join('\n') : [
        'VUDA requests one existing-contract operation. Preserve your current role, owners, approval gates and LOCAL_FAST. This is not DB/security approval.',
        `Task ${command.task}; contract digest ${command.contract}; requested operation ${command.intent}.`,
        'Re-read the current VFC task and reject stale/terminal/conflicting work. Do not start duplicate work or replace another owner. Use existing official procedures.',
        'Return ONLY true execution evidence. For each actual phase put a JSON object in an assistant response, containing the exact command and contract below plus state (ACKED/STARTED/VERIFIED/COMPLETED) and a brief summary. ACK is not task execution. COMPLETED requires VFC completion and Git integration.',
        JSON.stringify({ command: command.id, contract: command.contract }),
      ].join('\n')
      const output = run(executable, ['queue', '--thread', command.target, '--message', text], {
        cwd: repoRoot, env: grant ? { ...process.env, CODEX_HOME: grant.codeHome } : process.env,
        encoding: 'utf8', windowsHide: true, timeout: 15000, maxBuffer: 65536, stdio: ['ignore', 'pipe', 'pipe'],
      })
      const match = /Queued message ([a-f0-9-]{36}) for thread ([a-f0-9-]{36})/i.exec(output)
      if (!match || match[2] !== command.target) throw failure('QUEUE_OUTCOME_UNKNOWN')
      return { id: match[1], queued: true, ack: false }
    },
    async observe(command) {
      if (command.requestId) {
        if (targetConfig && command.target !== targetConfig.sessionId) throw failure('EXECUTOR_IDENTITY_MISMATCH')
        try { return await readOfficialHistory(await connect(), command) }
        catch (error) {
          if (!localHistory) throw error
          const result = await localHistory.read(command)
          return { ...result, officialApi: { state: 'UNAVAILABLE', reason: error.code || 'OFFICIAL_API_UNAVAILABLE' } }
        }
      }
      const server = await connect()
      const response = await server.request('thread/read', { threadId: command.target, includeTurns: true })
      if (response?.thread?.id !== command.target) throw failure('EXECUTOR_IDENTITY_MISMATCH')
      let last = null
      const phases = new Set()
      for (const turn of response.thread.turns || []) for (const item of turn.items || []) {
        if (item.type !== 'agentMessage' || typeof item.text !== 'string') continue
        for (const line of item.text.split('\n')) {
          try {
            const result = JSON.parse(line)
            if (result.command === command.id && result.contract === command.contract && ['ACKED', 'STARTED', 'VERIFIED', 'COMPLETED'].includes(result.state)) {
              phases.add(result.state)
              last = { ...result, summary: command.intent === 'ping' && result.summary === 'VUDA_PING_ACK' ? result.summary : result.state }
            }
          } catch { /* prose is not an execution receipt */ }
        }
      }
      return last ? { ...last, phases: [...phases] } : null
    },
    close() { rpc?.close() },
  }
}
