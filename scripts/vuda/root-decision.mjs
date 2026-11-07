// scripts/vuda/root-decision.mjs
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
import { PROFILE, verifyIdeIdentity, threadMetadata, createRootContinuation } from './dl0294.mjs'
import { createNextActionPlanner } from './followup.mjs'
import { CONTROL, HOST_EXE, QUEUE_EXE, canonical } from '../../agents/scripts/vuda-dl0294-policy.mjs'
import { ROOT_DECISION, ROOT_RESUME, ROOT_RECONNECT, ROOT_THREAD, REPO, STATE, commandFor, verifyRootDecisionPolicy } from '../../agents/scripts/vuda-root-decision-policy.mjs'

const check = (v, code) => { if (!v) throw failure(code) }
const json = file => JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''))
const BINDING = 'ee68e27ef785b1439cb1ce8001f8b6ea5e1edd1eb173d7197fa5f5ebb5252804'
const CANON = { 'TASK_QUEUE.json': '6f0365fbd5ed14d533d7665a261980edf31725538300c130df3308d9a2ea28da',
  'OWNERSHIP_REGISTRY.json': '8c9e0c6b6867fc876ecc2d0af83d12447f93de280850a728e3d141f09d3bfe15',
  'DECISION_LOG.json': 'a07f37cddc82310143d7f287e0a440f671427b8e9106107345c22813e858b6a2' }
/** One approved replacement host only. Legacy profiles still use their original identity verifier. */
export function verifyReconnectedIdeIdentity({ ownerId, sessionId, codeHome, process, session, record }, readThread = threadMetadata) {
  const norm = p => path.resolve((p || '').replace(/^\\\\\?\\/, '')).replaceAll('\\', '/').toLowerCase()
  check(ownerId === 'independent-review' && sessionId === ROOT_THREAD && norm(codeHome) === norm('D:/cx') &&
    process.codex && process.pid === 16980 && process.parentPid === 4232 && process.createdAt === '/Date(1794062855045)/' &&
    norm(process.executable) === norm(HOST_EXE) && process.args.includes('app-server') && !process.args.includes('proxy') &&
    session?.pid === process.pid && session.session_id === ROOT_THREAD && session.bound_at === '2026-11-07T15:40:31.428Z' &&
    record?.session_history?.some(s => s.pid === 2376 && s.session_id === ROOT_THREAD && s.unbound_at === session.bound_at), 'IDE_IDENTITY_MISMATCH')
  const root = readThread(ROOT_THREAD), child = readThread('01a1ac50-c61d-7353-95d0-2dcf78a115bf')
  for (const t of [root, child]) check(t && !t.archived && t.cli_version === PROFILE.version && t.history_mode === 'paginated' && norm(t.cwd) === norm(REPO), 'IDE_THREAD_MISMATCH')
  check(root.id === ROOT_THREAD && root.source === 'vscode' && child.id === '01a1ac50-c61d-7353-95d0-2dcf78a115bf', 'IDE_THREAD_MISMATCH')
  let source
  try { source = JSON.parse(child.source) } catch { throw failure('IDE_PARENT_MISMATCH') }
  check(source.subagent?.thread_spawn?.parent_thread_id === ROOT_THREAD && source.subagent.thread_spawn.depth === 1, 'IDE_PARENT_MISMATCH')
  return { profile: 'APPROVED_RECONNECTED_IDE_ROOT_20261108', thread: ROOT_THREAD, version: PROFILE.version,
    source: root.source, child: child.id, project: norm(root.cwd), hostParentPid: process.parentPid }
}
export function rootDecisionProposal(doc, P = ROOT_DECISION) {
  const section = doc.replaceAll('\r\n', '\n').split('## ' + (P.proposalSection || '초기 제품 E2E — T-0051 분리 및 Root 단일 결정 패키지 (2026-11-07)'))[1]?.split('\n## ')[0]
  const terms = JSON.parse(section?.match(/```json\n([\s\S]*?)\n```/)?.[1] || 'null')
  const message = section?.match(/```text\n([\s\S]*?)\n```/)?.[1]
  check(hash(terms) === P.digest && messageDigest(message || '') === P.messageHash, 'ROOT_DECISION_PROPOSAL_CHANGED')
  return { terms, message }
}
export function readRootDecisionAuthority(P = ROOT_DECISION) {
  const proposal = rootDecisionProposal(fs.readFileSync(`${REPO}/docs/VUDA.md`, 'utf8'), P)
  const canon = P.canon || CANON
  for (const [file, digest] of Object.entries(canon)) {
    const target = `${CONTROL}/state/${file}`
    check(canonical(target) && messageDigest(fs.readFileSync(target)) === digest, 'ROOT_DECISION_CANON_CHANGED')
  }
  const git = args => execFileSync('C:/Program Files/Git/cmd/git.exe', ['--no-optional-locks', '-C', REPO, ...args],
    { encoding: 'utf8', windowsHide: true, timeout: 10000 }).trim()
  git(['merge-base', '--is-ancestor', P.baseCommit || 'aa6e672737f560c2a33386d1b1cc01bcde587f09', 'HEAD'])
  for (const p of ['apps/web', 'packages', 'pnpm-lock.yaml'])
    check(git(['rev-parse', `HEAD:${p}`]) === git(['rev-parse', `${proposal.terms.baseMain || proposal.terms.baselineMain}:${p}`]), 'ROOT_DECISION_PRODUCT_CHANGED')
  const tasks = json(`${CONTROL}/state/TASK_QUEUE.json`).tasks
  const hold = json(`${CONTROL}/state/DECISION_LOG.json`).entries.find(d => d.decision_id === 'DL-0300')
  check(hold?.summary.includes('independent HOLD') && tasks.find(t => t.task_id === 'T-0051')?.status === 'REVIEW', 'ROOT_DECISION_HOLD_CHANGED')
  return { ...proposal, decisionHash: hash(canon), taskContracts: Object.fromEntries(tasks.map(t => [t.task_id, contractForTask(t)])),
    tasks: tasks.filter(t => t.status === 'READY').map(t => ({ id: t.task_id, owner: t.owner_id, state: t.status })) }
}
export function assertRootDecision(state, command, at, authority, binding, { reserve = false } = {}, P = ROOT_DECISION) {
  const grant = state[P.stateKey]
  check(['dl0294', 't0051UiAcceptance', 't0051UiRecheck'].every(k => state[k]?.status !== 'ACTIVE'), 'CLOSED_LEGACY_SCOPE_REQUIRED')
  check(Number.isFinite(Date.parse(at)) && Date.parse(at) >= Date.parse(P.approvedAt) && Date.parse(at) < Date.parse(P.expires) &&
    grant?.status === 'ACTIVE' && !grant.revokedAt && grant.digest === P.digest && grant.root === ROOT_THREAD &&
    grant.approvedAt === P.approvedAt && grant.expires === P.expires && grant.principal === command.principal, 'ROOT_DECISION_GRANT_INACTIVE')
  const expectedBinding = P.bindingContract || BINDING
  check(binding.contract === expectedBinding && command.bindingContract === expectedBinding && grant.bindingContract === expectedBinding &&
    command.intent === 'root_coordination' && command.target === ROOT_THREAD && command.id === P.requestId && command.requestId === P.requestId &&
    command.message === authority.message && command.messageHash === P.messageHash && command.approval?.scope === P.scope && command.approval?.digest === P.digest,
  'ROOT_DECISION_COMMAND_CHANGED')
  check(grant.decisionHash === authority.decisionHash && hash(grant.taskContracts) === hash(authority.taskContracts), 'ROOT_DECISION_CONTRACT_CHANGED')
  check(Array.isArray(grant.reservations) && grant.reservations.length === 0 && !command.sendAttempts, 'DUPLICATE_SEND_BLOCKED')
  if (reserve) grant.reservations.push({ requestId: P.requestId, messageHash: P.messageHash, at, state: 'RESERVED_BEFORE_SEND' })
}
export function assertRootDecisionReceipt(state, command, at, binding, taskContracts, P = ROOT_DECISION) {
  const grant = state[P.stateKey]
  const expectedBinding = P.bindingContract || BINDING
  check(binding.contract === expectedBinding && grant?.bindingContract === expectedBinding && command?.bindingContract === expectedBinding,
    'ROOT_DECISION_BINDING_CHANGED')
  check(grant?.status === 'ACTIVE' && !grant.revokedAt && grant.digest === P.digest && grant.root === ROOT_THREAD &&
    grant.approvedAt === P.approvedAt && grant.expires === P.expires && Date.parse(at) >= Date.parse(P.approvedAt) && Date.parse(at) < Date.parse(P.expires) &&
    command?.id === P.requestId && command.requestId === P.requestId && command.target === ROOT_THREAD && command.sendAttempts === 1 &&
    command.principal === grant.principal && command.approval?.scope === P.scope && command.approval?.digest === P.digest &&
    command.messageHash === P.messageHash && messageDigest(command.message || '') === P.messageHash, 'ROOT_DECISION_RECEIPT_UNCONFIRMED')
  check(hash(grant.taskContracts) === hash(taskContracts), 'ROOT_DECISION_CONTRACT_CHANGED')
}
/** No callback may change unrelated messages, grants, usage, approvals or commands. */
export function decisionStore(base, policy, P = ROOT_DECISION) {
  const unrelated = s => { const { [P.stateKey]: _grant, commands, ...rest } = s; return hash({ ...rest, commands: commands.filter(c => c.id !== P.requestId) }) }
  return { read() { policy(); return base.read() }, update(fn) { policy(); return base.update(s => {
    const before = unrelated(s); const result = fn(s)
    check(unrelated(s) === before, 'ROOT_DECISION_UNRELATED_WRITE'); return result
  }) } }
}
export async function runRootDecision({ words, now, profile: P = ROOT_DECISION }) {
  check([ROOT_DECISION, ROOT_RESUME, ROOT_RECONNECT].includes(P), 'ROOT_DECISION_PROFILE_INVALID')
  check(words.length === 2 && ['activate', 'dispatch', 'collect', 'close'].includes(words[0]) && words[1] === STATE &&
    os.userInfo().username === 'kille', 'ROOT_DECISION_ARGUMENTS_INVALID')
  const [action] = words
  const policy = () => check(verifyRootDecisionPolicy(commandFor(action, P), json(P.manifest), { at: now(), profile: P }), 'ROOT_DECISION_POLICY_UNVERIFIED')
  policy()
  const store = decisionStore(createStore(path.dirname(STATE)), policy, P)
  const expectedBinding = P.bindingContract || BINDING
  const binding = createBinding({ store, controlRoot: CONTROL, now, principal: 'local:kille', verifyIdeProcess: P === ROOT_RECONNECT ? verifyReconnectedIdeIdentity : verifyIdeIdentity })
  const targetConfig = { ownerId: 'independent-review', sessionId: ROOT_THREAD, codeHome: 'D:/cx' }
  const localHistory = await createLocalHistory({ codeHome: 'D:/cx', compatibilityProfile: PROFILE })
  const transport = await createCodexTransport({ controlRoot: CONTROL, repoRoot: REPO, executable: QUEUE_EXE, binding, targetConfig, localHistory, store, now,
    rootApprovalScope: P.scope, authorizeRoot: (s, c, at, opts) => { policy(); assertRootDecision(s, c, at, readRootDecisionAuthority(P), binding.inspect(targetConfig), opts, P) } })
  const observe = transport.observe.bind(transport)
  transport.observe = async command => {
    const validate = () => {
      policy()
      const current = binding.inspect(targetConfig)
      check(current.contract === expectedBinding, 'ROOT_DECISION_BINDING_CHANGED')
      if ((command.requestId || command.id) === P.requestId) {
        const contracts = Object.fromEntries(json(`${CONTROL}/state/TASK_QUEUE.json`).tasks.map(t => [t.task_id, contractForTask(t)]))
        assertRootDecisionReceipt(store.read(), command, now(), current, contracts, P)
      }
    }
    validate(); const result = await observe(command); validate(); return result
  }
  const collectEvidence = createEvidence({ controlRoot: CONTROL, repoRoot: REPO, now, gitExecutable: 'C:/Program Files/Git/cmd/git.exe' })
  const profile = { ...P, approvalScope: P.scope, authorize: (s, c, at, a, b, opts) => assertRootDecision(s, c, at, a, b, opts, P) }
  try {
    if (action === 'activate') {
      check(binding.inspect(targetConfig).contract === expectedBinding, 'ROOT_DECISION_BINDING_CHANGED')
      check(['dl0294', 't0051UiAcceptance', 't0051UiRecheck'].every(k => store.read()[k]?.status !== 'ACTIVE'), 'CLOSED_LEGACY_SCOPE_REQUIRED')
    }
    const controller = createRootContinuation({ store, transport, now, authority: () => readRootDecisionAuthority(P), collectEvidence, profile,
      nextActionPlanner: createNextActionPlanner({ evidence: collectEvidence, controlRoot: CONTROL, repoRoot: REPO }) })
    return await controller[{ dispatch: 'send', close: 'revoke' }[action] || action]()
  } finally { transport.close() }
}
