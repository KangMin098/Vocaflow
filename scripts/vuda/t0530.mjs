// scripts/vuda/t0530.mjs
// Exact single decision request, using the existing Root transport, collector and atomic state.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { createStore, failure } from './store.mjs'
import { hash, contractForTask, createEvidence } from './evidence.mjs'
import { messageDigest, createLocalHistory } from './history.mjs'
import { createBinding } from './binding.mjs'
import { createCodexTransport } from './codex.mjs'
import { PROFILE, verifyIdeIdentity, createRootContinuation } from './dl0294.mjs'
import { CONTROL, QUEUE_EXE, canonical } from '../../agents/scripts/vuda-dl0294-policy.mjs'
import { T0530 as P, ROOT_THREAD, REPO, STATE, commandFor, verifyT0530Policy } from '../../agents/scripts/vuda-t0530-policy.mjs'

const check = (v, code) => { if (!v) throw failure(code) }
const json = file => JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''))
const BINDING = 'ee68e27ef785b1439cb1ce8001f8b6ea5e1edd1eb173d7197fa5f5ebb5252804'
export function t0530Proposal(doc) {
  const section = doc.replaceAll('\r\n', '\n').split('\n## ').find(s => s.includes('"packageId": "d3c6e0ff-a7cb-4ee0-aa50-321d07000767"'))
  const blocks = [...(section || '').matchAll(/```json\n([\s\S]*?)\n```/g)].map(m => JSON.parse(m[1]))
  const [spec, terms] = blocks
  const message = section?.match(/```text\n([\s\S]*?)\n```/)?.[1]
  check(terms && spec && hash(terms) === P.digest && hash(spec) === terms.taskSpecDigest && messageDigest(message || '') === P.messageHash, 'T0530_PROPOSAL_CHANGED')
  return { terms, spec, message }
}
export function readT0530Authority() {
  const proposal = t0530Proposal(fs.readFileSync(`${REPO}/docs/VUDA.md`, 'utf8'))
  const tasks = json(`${CONTROL}/state/TASK_QUEUE.json`).tasks
  const hold = json(`${CONTROL}/state/DECISION_LOG.json`).entries.find(d => d.decision_id === 'DL-0300')
  check(hold?.summary.includes('independent HOLD') && tasks.find(t => t.task_id === 'T-0051')?.status === 'REVIEW', 'T0530_HOLD_CHANGED')
  const owners = json(`${CONTROL}/state/OWNERSHIP_REGISTRY.json`).owners
  const actor = owners[proposal.terms.producer.owner]?.current_session
  check(actor?.agent === 'codex' && (actor.session_id || actor.label) === proposal.terms.producer.session && actor.pid === 2376, 'T0530_ACTOR_CHANGED')
  check(canonical(proposal.terms.workspace) && fs.statSync(proposal.terms.workspace).isDirectory(), 'T0530_WORKSPACE_CHANGED')
  const protectedTasks = ['T-0051', 'T-0020', 'T-0529', 'T-0193', 'T-0195'].map(id => tasks.find(t => t.task_id === id))
  check(protectedTasks.every(Boolean) && protectedTasks[1].owner_id === 'learning-map' && protectedTasks[2].status === 'COMPLETED' && protectedTasks[2].verified_commit === '775ee4f0c6af832cabb8af08baf84aec2548a2c7' && protectedTasks[3].owner_id === 'r0-learning-journey' && protectedTasks[3].allowed_paths.includes(proposal.terms.onlyNewSourceFile) && protectedTasks[4].owner_id === 'data-contract', 'T0530_PROTECTED_TASK_CHANGED')
  const task = tasks.find(t => t.task_id === proposal.spec.task_id)
  if (task) check(task.owner_id === proposal.spec.owner_id && task.branch === proposal.spec.branch &&
    hash(task.allowed_paths) === hash(proposal.spec.allowed_paths) && task.db_scope?.mode === 'none', 'T0530_REGISTERED_SCOPE_CHANGED')
  return { ...proposal, decisionHash: hash(proposal.terms), taskContracts: Object.fromEntries(protectedTasks.map(t => [t.task_id, hash(t)])),
    tasks: [...protectedTasks, ...(task ? [task] : [])].map(t => ({ id: t.task_id, owner: t.owner_id, state: t.status })) }
}
export function assertT0530(state, command, at, authority, binding, { reserve = false } = {}) {
  const grant = state[P.stateKey]
  check(['dl0294', 't0051UiAcceptance', 't0051UiRecheck', 'rootProductDecision', 't0529ProductExecution'].every(k => state[k]?.status !== 'ACTIVE'), 'CLOSED_LEGACY_SCOPE_REQUIRED')
  check(Number.isFinite(Date.parse(at)) && Date.parse(at) >= Date.parse(P.approvedAt) && Date.parse(at) < Date.parse(P.expires) &&
    grant?.status === 'ACTIVE' && !grant.revokedAt && grant.digest === P.digest && grant.root === ROOT_THREAD &&
    grant.approvedAt === P.approvedAt && grant.expires === P.expires && grant.principal === command.principal, 'T0530_GRANT_INACTIVE')
  check(binding.contract === BINDING && command.bindingContract === BINDING && grant.bindingContract === BINDING &&
    command.intent === 'root_coordination' && command.target === ROOT_THREAD && command.id === P.requestId && command.requestId === P.requestId &&
    command.message === authority.message && command.messageHash === P.messageHash && command.approval?.scope === P.scope && command.approval?.digest === P.digest,
  'T0530_COMMAND_CHANGED')
  check(grant.decisionHash === authority.decisionHash && hash(grant.taskContracts) === hash(authority.taskContracts), 'T0530_CONTRACT_CHANGED')
  check(Array.isArray(grant.reservations) && grant.reservations.length === 0 && !command.sendAttempts, 'DUPLICATE_SEND_BLOCKED')
  if (reserve) grant.reservations.push({ requestId: P.requestId, messageHash: P.messageHash, at, state: 'RESERVED_BEFORE_SEND' })
}
export function assertT0530Receipt(state, command, at, binding, taskContracts) {
  const grant = state[P.stateKey]
  check(binding.contract === BINDING && grant?.bindingContract === BINDING && command?.bindingContract === BINDING,
    'T0530_BINDING_CHANGED')
  check(grant?.status === 'ACTIVE' && !grant.revokedAt && grant.digest === P.digest && grant.root === ROOT_THREAD &&
    grant.approvedAt === P.approvedAt && grant.expires === P.expires && Date.parse(at) >= Date.parse(P.approvedAt) && Date.parse(at) < Date.parse(P.expires) &&
    command?.id === P.requestId && command.requestId === P.requestId && command.target === ROOT_THREAD && command.sendAttempts === 1 &&
    command.principal === grant.principal && command.approval?.scope === P.scope && command.approval?.digest === P.digest &&
    command.messageHash === P.messageHash && messageDigest(command.message || '') === P.messageHash, 'T0530_RECEIPT_UNCONFIRMED')
  check(hash(grant.taskContracts) === hash(taskContracts), 'T0530_CONTRACT_CHANGED')
}
/** No callback may change unrelated messages, grants, usage, approvals or commands. */
export function t0530Store(base, policy) {
  const unrelated = s => { const { [P.stateKey]: _grant, commands, ...rest } = s; return hash({ ...rest, commands: commands.filter(c => c.id !== P.requestId) }) }
  return { read() { policy(); return base.read() }, update(fn) { policy(); return base.update(s => {
    const before = unrelated(s); const result = fn(s)
    check(unrelated(s) === before, 'T0530_UNRELATED_WRITE'); return result
  }) } }
}
export async function runT0530({ words, now }) {
  check(words.length === 2 && ['activate', 'dispatch', 'collect', 'close'].includes(words[0]) && words[1] === STATE &&
    os.userInfo().username === 'kille', 'T0530_ARGUMENTS_INVALID')
  const [action] = words
  const policy = () => check(verifyT0530Policy(commandFor(action), json(P.manifest), { at: now() }), 'T0530_POLICY_UNVERIFIED')
  policy()
  const store = t0530Store(createStore(path.dirname(STATE)), policy)
  const binding = createBinding({ store, controlRoot: CONTROL, now, principal: 'local:kille', verifyIdeProcess: verifyIdeIdentity })
  const targetConfig = { ownerId: 'independent-review', sessionId: ROOT_THREAD, codeHome: 'D:/cx' }
  const localHistory = await createLocalHistory({ codeHome: 'D:/cx', compatibilityProfile: PROFILE })
  const transport = await createCodexTransport({ controlRoot: CONTROL, repoRoot: REPO, executable: QUEUE_EXE, binding, targetConfig, localHistory, store, now,
    rootApprovalScope: P.scope, authorizeRoot: (s, c, at, opts) => { policy(); assertT0530(s, c, at, readT0530Authority(), binding.inspect(targetConfig), opts) } })
  const observe = transport.observe.bind(transport)
  transport.observe = async command => {
    const validate = () => {
      policy()
      const current = binding.inspect(targetConfig)
      check(current.contract === BINDING, 'T0530_BINDING_CHANGED')
      if ((command.requestId || command.id) === P.requestId) {
        const contracts = readT0530Authority().taskContracts
        assertT0530Receipt(store.read(), command, now(), current, contracts)
      }
    }
    validate(); const result = await observe(command); validate(); return result
  }
  const collectEvidence = createEvidence({ controlRoot: CONTROL, repoRoot: REPO, now, gitExecutable: 'C:/Program Files/Git/cmd/git.exe' })
  const profile = { ...P, approvalScope: P.scope, authorize: assertT0530 }
  try {
    if (action === 'activate') {
      check(binding.inspect(targetConfig).contract === BINDING, 'T0530_BINDING_CHANGED')
      check(['dl0294', 't0051UiAcceptance', 't0051UiRecheck', 'rootProductDecision', 't0529ProductExecution'].every(k => store.read()[k]?.status !== 'ACTIVE'), 'CLOSED_LEGACY_SCOPE_REQUIRED')
    }
    const controller = createRootContinuation({ store, transport, now, authority: readT0530Authority, collectEvidence, profile })
    return await controller[{ dispatch: 'send', close: 'revoke' }[action] || action]()
  } finally { transport.close() }
}
