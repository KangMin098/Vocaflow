// scripts/vuda/t0051-ui.mjs
// Exact new UI acceptance approval, reusing the existing Root transport and atomic collector.
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { execFileSync } from 'node:child_process'
import { createStore, failure } from './store.mjs'
import { hash, contractForTask, createEvidence } from './evidence.mjs'
import { messageDigest, createLocalHistory } from './history.mjs'
import { createBinding } from './binding.mjs'
import { createCodexTransport } from './codex.mjs'
import { PROFILE, verifyIdeIdentity, createRootContinuation } from './dl0294.mjs'
import { CONTROL, QUEUE_EXE, canonical } from '../../agents/scripts/vuda-dl0294-policy.mjs'
import { ROOT_THREAD, REPO, STATE, REQUEST_ID, DIGEST, MESSAGE_HASH, APPROVED_AT, EXPIRES, SCOPE, STATE_KEY,
  MANIFEST, ACTIONS, commandFor, scopeTime, verifyT0051UiPolicy } from '../../agents/scripts/vuda-t0051-ui-policy.mjs'

const check = (value, code) => { if (!value) throw failure(code) }
const json = file => JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''))
export function uiProposal(doc) {
  const section = doc.replaceAll('\r\n', '\n').split('## T-0051 최종 PC UI 수용 — 새 한정 승인안 (2026-11-07)')[1]?.split('\n## ')[0]
  const terms = JSON.parse(section?.match(/```json\n([\s\S]*?)\n```/)?.[1] || 'null')
  const message = section?.match(/```text\n([\s\S]*?)\n```/)?.[1]
  check(hash(terms) === DIGEST && messageDigest(message || '') === MESSAGE_HASH, 'UI_PROPOSAL_CHANGED')
  return { terms, message }
}
export function readUiAuthority() {
  const proposal = uiProposal(fs.readFileSync(`${REPO}/docs/VUDA.md`, 'utf8'))
  const { terms } = proposal
  const decisions = json(`${CONTROL}/state/DECISION_LOG.json`).entries
  const approval = decisions.find(d => d.decision_id === 'DL-0294')
  const hold = decisions.find(d => d.decision_id === 'DL-0295')
  check(approval?.status === 'APPROVED' && approval.approved_by === 'user' && hold?.kind === 'scoped_independent_review', 'UI_DECISION_CHANGED')
  const owners = json(`${CONTROL}/state/OWNERSHIP_REGISTRY.json`).owners
  const actor = owners[terms.owner]?.current_session
  check(actor?.agent === 'codex' && (actor.session_id || actor.label) === terms.actor && actor.pid === 2376, 'UI_ACTOR_CHANGED')
  check(canonical(terms.worktree) && fs.statSync(terms.worktree).isDirectory(), 'UI_WORKSPACE_UNAVAILABLE')
  check(canonical(terms.authSource) && messageDigest(fs.readFileSync(terms.authSource)) === terms.authSourceSha256, 'UI_AUTH_SOURCE_CHANGED')
  const git = args => execFileSync('C:/Program Files/Git/cmd/git.exe', ['--no-pager', '-C', REPO, ...args], { encoding: 'utf8', timeout: 10000, windowsHide: true }).trim()
  for (const [p, sha] of Object.entries(terms.productInputs)) check(git(['rev-parse', `HEAD:${p}`]) === sha && git(['rev-parse', `${terms.sourceHead}:${p}`]) === sha, 'UI_PRODUCT_INPUT_CHANGED')
  const task = json(`${CONTROL}/state/TASK_QUEUE.json`).tasks.find(t => t.task_id === 'T-0051')
  check(task?.owner_id === terms.owner && task.status === 'REVIEW' && task.ui_gate === true && task.db_scope?.mode === 'none', 'UI_TASK_CONTRACT_CHANGED')
  return { ...proposal, decisionHash: hash([approval, hold]), taskContracts: { 'T-0051': contractForTask(task) }, tasks: [{ id: task.task_id, state: task.status, run: task.run }] }
}
export function assertUiCoordination(state, command, at, authority, binding, { reserve = false } = {}) {
  const grant = state[STATE_KEY]
  check(state.dl0294?.status !== 'ACTIVE', 'CLOSED_LEGACY_SCOPE_REQUIRED')
  check(scopeTime(at) && grant?.status === 'ACTIVE' && !grant.revokedAt && grant.digest === DIGEST && grant.approvedAt === APPROVED_AT && grant.expires === EXPIRES &&
    grant.root === ROOT_THREAD && grant.principal === command.principal, 'UI_GRANT_INACTIVE')
  check(command.intent === 'root_coordination' && command.id === REQUEST_ID && command.requestId === REQUEST_ID && command.target === ROOT_THREAD &&
    command.message === authority.message && command.messageHash === MESSAGE_HASH && command.approval?.scope === SCOPE && command.approval?.digest === DIGEST &&
    command.bindingContract === binding.contract && grant.bindingContract === binding.contract, 'UI_COMMAND_CHANGED')
  check(grant.decisionHash === authority.decisionHash && hash(grant.taskContracts) === hash(authority.taskContracts), 'UI_CONTRACT_CHANGED')
  check(Array.isArray(grant.reservations) && grant.reservations.length < 2 && !grant.reservations.some(r => r.requestId === REQUEST_ID) && !command.sendAttempts, 'DUPLICATE_SEND_BLOCKED')
  if (reserve) grant.reservations.push({ requestId: REQUEST_ID, messageHash: MESSAGE_HASH, at, state: 'RESERVED_BEFORE_SEND' })
}
export const UI_PROFILE = { requestId: REQUEST_ID, digest: DIGEST, messageHash: MESSAGE_HASH, approvedAt: APPROVED_AT, expires: EXPIRES,
  stateKey: STATE_KEY, approvalScope: SCOPE, authorize: assertUiCoordination }
export async function runT0051Ui({ words, now }) {
  check(words.length === 2 && ACTIONS.includes(words[0]) && words[1] === STATE && os.userInfo().username === 'kille', 'UI_ARGUMENTS_INVALID')
  const [action] = words
  const policy = () => check(verifyT0051UiPolicy(commandFor(action), json(MANIFEST), { at: now() }), 'UI_POLICY_UNVERIFIED')
  policy()
  const base = createStore(path.dirname(STATE))
  const store = { read() { policy(); return base.read() }, update(fn) { policy(); return base.update(fn) } }
  const binding = createBinding({ store, controlRoot: CONTROL, now, principal: 'local:kille', verifyIdeProcess: verifyIdeIdentity })
  const targetConfig = { ownerId: 'independent-review', sessionId: ROOT_THREAD, codeHome: 'D:/cx' }
  const localHistory = await createLocalHistory({ codeHome: 'D:/cx', compatibilityProfile: PROFILE })
  const transport = await createCodexTransport({ controlRoot: CONTROL, repoRoot: REPO, executable: QUEUE_EXE, binding, targetConfig, localHistory, store, now,
    rootApprovalScope: SCOPE, authorizeRoot: (s, c, at, opts) => { policy(); assertUiCoordination(s, c, at, readUiAuthority(), binding.inspect(targetConfig), opts) } })
  const collectEvidence = createEvidence({ controlRoot: CONTROL, repoRoot: REPO, now, gitExecutable: 'C:/Program Files/Git/cmd/git.exe' })
  const controller = createRootContinuation({ store, transport, now, authority: readUiAuthority, collectEvidence, profile: UI_PROFILE })
  try { return await controller[{ dispatch: 'send', close: 'revoke' }[action] || action]() } finally { transport.close() }
}
