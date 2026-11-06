// scripts/vuda/codex.mjs
import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import path from 'node:path'
import { failure } from './store.mjs'

/** Reuses the existing official stdio client. Does not resume/take over an existing writer. */
export async function createCodexTransport({ controlRoot, repoRoot, executable, run = execFileSync, rpcFactory = null }) {
  const { createStdioAppServer } = await import(pathToFileURL(path.join(controlRoot, 'lib/execution-coordinator-transport.mjs')))
  let rpc
  const confirmed = new Set()
  const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i
  async function connect() {
    if (!rpc || rpc.closed) {
      rpc = (rpcFactory || createStdioAppServer)({ executable, args: ['app-server'], cwd: repoRoot, env: process.env, requestTimeoutMs: 10000 })
      await rpc.initialize()
    }
    return rpc
  }
  return {
    async probe(task) {
      confirmed.delete(task.session)
      if (!uuid.test(task.session || '') || task.agent !== 'codex' || !task.processLive) throw failure('EXECUTOR_UNBOUND')
      const server = await connect()
      const response = await server.request('thread/read', { threadId: task.session, includeTurns: false })
      if (response?.thread?.id !== task.session || !['idle', 'active'].includes(response.thread.status?.type)) throw failure('EXECUTOR_UNAVAILABLE')
      confirmed.add(task.session)
    },
    verified(task) { return task.agent === 'codex' && task.processLive && confirmed.has(task.session) },
    async send(command) {
      if (!confirmed.has(command.target)) throw failure('EXECUTOR_UNVERIFIED')
      const text = [
        'VUDA requests one existing-contract operation. Preserve your current role, owners, approval gates and LOCAL_FAST. This is not DB/security approval.',
        `Task ${command.task}; contract digest ${command.contract}; requested operation ${command.intent}.`,
        'Re-read the current VFC task and reject stale/terminal/conflicting work. Do not start duplicate work or replace another owner. Use existing official procedures.',
        'Return ONLY true execution evidence. For each actual phase put a JSON object in an assistant response, containing the exact command and contract below plus state (ACKED/STARTED/VERIFIED/COMPLETED) and a brief summary. ACK is not task execution. COMPLETED requires VFC completion and Git integration.',
        JSON.stringify({ command: command.id, contract: command.contract }),
      ].join('\n')
      const output = run(executable, ['queue', '--thread', command.target, '--message', text], {
        cwd: repoRoot, encoding: 'utf8', windowsHide: true, timeout: 15000, maxBuffer: 65536, stdio: ['ignore', 'pipe', 'pipe'],
      })
      const match = /Queued message ([a-f0-9-]{36}) for thread ([a-f0-9-]{36})/i.exec(output)
      if (!match || match[2] !== command.target) throw failure('QUEUE_OUTCOME_UNKNOWN')
      return { id: match[1], queued: true, ack: false }
    },
    async observe(command) {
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
              last = { ...result, summary: result.state }
            }
          } catch { /* prose is not an execution receipt */ }
        }
      }
      return last ? { ...last, phases: [...phases] } : null
    },
    close() { rpc?.close() },
  }
}
