// scripts/vuda/evidence.mjs
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { failure } from './store.mjs'

export const hash = value => crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex')
export const contractForTask = task => hash({ task_id: task.task_id, goal_id: task.goal_id, owner_id: task.owner_id, allowed_paths: task.allowed_paths,
  forbidden_paths: task.forbidden_paths, acceptance: task.acceptance, db_scope: task.db_scope,
  approval_required: task.approval_required, depends_on: task.depends_on })
const alive = pid => {
  if (!Number.isSafeInteger(pid) || pid < 1) return false
  try { process.kill(pid, 0); return true } catch { return false }
}
export function createEvidence({ controlRoot, repoRoot, now, gitExecutable = 'git' }) {
  const read = name => JSON.parse(fs.readFileSync(path.join(controlRoot, name), 'utf8').replace(/^\uFEFF/, ''))
  const git = (args, input = null) => execFileSync(gitExecutable, ['--no-pager', '-C', repoRoot, ...args], { encoding: 'utf8', input: input ?? undefined,
    timeout: 10000, maxBuffer: 16 * 1024 * 1024, windowsHide: true, stdio: [input === null ? 'ignore' : 'pipe', 'pipe', 'ignore'] }).trim()
  return () => {
    // Missing or malformed authority is an error, never an empty/healthy queue.
    const queue = read('state/TASK_QUEUE.json')
    const owners = read('state/OWNERSHIP_REGISTRY.json').owners
    const policy = read('config/dev-mode.json').development_policy
    if (!Array.isArray(queue.tasks) || !owners || !policy?.version) throw failure('AUTHORITY_UNREADABLE')
    const head = git(['rev-parse', 'HEAD'])
    const ancestors = new Set(git(['rev-list', head]).split('\n'))
    const refs = [...new Set(queue.tasks.map(task => task.verified_commit).filter(commit => /^[a-f0-9]{7,40}$/.test(commit || '')))]
    const resolved = new Map()
    if (refs.length) {
      const objects = git(['cat-file', '--batch-check'], refs.map(ref => `${ref}^{commit}`).join('\n') + '\n').split('\n')
      refs.forEach((ref, index) => { const match = /^([a-f0-9]{40}) commit \d+$/.exec(objects[index] || ''); if (match) resolved.set(ref, match[1]) })
    }
    const observedAt = now()
    const localDay = new Date(Date.parse(observedAt) + 9 * 3600000).toISOString().slice(0, 10)
    const today = git(['log', head, '--first-parent', `--since=${localDay}T00:00:00+09:00`, '--format=%H%x09%s']).split('\n').filter(Boolean).map(line => {
      const tab = line.indexOf('\t')
      return { commit: line.slice(0, tab), subject: line.slice(tab + 1) }
    })
    const tasks = queue.tasks.map(task => {
      const session = owners[task.owner_id]?.current_session
      const recordedCommit = task.verified_commit
      const commit = resolved.get(recordedCommit) || recordedCommit
      const integrated = resolved.has(recordedCommit) && ancestors.has(commit)
      return { id: task.task_id, title: task.title, goalId: task.goal_id || null, owner: task.owner_id, status: task.status, contract: contractForTask(task),
        priority: task.priority || null, ownerAgentAllowed: !!session && !!owners[task.owner_id]?.agent_kinds?.includes(session.agent),
        acceptance: task.acceptance || [],
        registeredWorkspaces: (owners[task.owner_id]?.worktrees || []).map(w => w.path),
        approvalRequired: task.approval_required !== false, dependencies: task.depends_on || [],
        hasRun: !!task.run, dbMode: task.db_scope?.mode || null, allowedPaths: task.allowed_paths || [], worktree: task.worktree || null, branch: task.branch || null,
        forbiddenPaths: task.forbidden_paths || [],
        runStartedAt: task.run?.started_at || null, runEndedAt: task.run?.ended_at || null,
        session: session?.session_id || session?.label || null, agent: session?.agent || null,
        processLive: alive(session?.pid), started: !!task.run?.started_at && alive(task.run?.pid),
        ack: !!task.dispatch?.accepted_at, commit: commit || null, recordedCommit: recordedCommit || null,
        commitResolution: resolved.has(recordedCommit) ? 'RESOLVED' : 'UNKNOWN', integrated,
        blocker: task.blocker?.reason ? 'VFC_BLOCKER_RECORDED' : null,
        evidenceCount: Array.isArray(task.evidence) ? task.evidence.length : 0 }
    })
    const executors = Object.entries(owners).filter(([, owner]) => owner.current_session).map(([owner, record]) => ({ owner,
      session: record.current_session.session_id || record.current_session.label || null,
      pid: record.current_session.pid || null, processLive: alive(record.current_session.pid) }))
    return { at: observedAt, head, policy: policy.version, tasks, today, executors, sources: ['VFC TASK_QUEUE', 'VFC OWNERSHIP_REGISTRY', 'Git HEAD/rev-list/log'],
      unknown: ['프로세스 생존은 Agent 작업 수행의 증거가 아닙니다.', 'QA 상세 원인은 해당 검증 원문 확인이 필요합니다.'] }
  }
}
