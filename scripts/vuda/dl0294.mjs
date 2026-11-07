// scripts/vuda/dl0294.mjs
// One approved coordination message through the existing transport/store, never VUDA V2.
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { DatabaseSync } from 'node:sqlite'
import { createStore, failure } from './store.mjs'
import { hash, contractForTask, createEvidence } from './evidence.mjs'
import { createBinding } from './binding.mjs'
import { createLocalHistory, messageDigest } from './history.mjs'
import { createCodexTransport } from './codex.mjs'
import { leadResponseIssues, reconcileLeadAnswer } from './core.mjs'
import { ROOT_THREAD, REQUEST_ID, CONTRACT_DIGEST, MESSAGE_HASH, APPROVED_AT, EXPIRES, REPO, CONTROL, STATE, MANIFEST, HOST_EXE, QUEUE_EXE,
  ACTIONS, commandFor, canonical, verifyDl0294Policy } from '../../agents/scripts/vuda-dl0294-policy.mjs'

export const PROFILE = { thread: ROOT_THREAD, version: '0.162.0-alpha.17.2',
  stateSchema: '8e13c8ae1ebcd28565c59e37b47d98d090376b41d84942db67c0bde06c9f6d4e',
  historySchema: '09fb379377e0b6d2c96b89baca7a57ef2b3491d851d09e1da732ded444dac9c9' }
const CHILD = '01a1ac50-c61d-7353-95d0-2dcf78a115bf'
const readJson = file => JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''))
const norm = p => path.resolve(p.replace(/^\\\\\?\\/, '')).replaceAll('\\', '/').toLowerCase()
const check = (condition, code) => { if (!condition) throw failure(code) }
const validTime = at => Number.isFinite(Date.parse(at)) && Date.parse(at) >= Date.parse(APPROVED_AT) && Date.parse(at) < Date.parse(EXPIRES)

export function fixedProposal(doc) {
  const section = doc.replaceAll('\r\n', '\n').split('## DL-0294 제품 재개와 VUDA 전달 권한의 분리 (2026-11-07)')[1]?.split('\n## ')[0]
  const terms = JSON.parse(section?.match(/```json\n([\s\S]*?)\n```/)?.[1] || 'null')
  const message = section?.match(/```text\n([\s\S]*?)\n```/)?.[1]
  check(hash(terms) === CONTRACT_DIGEST && typeof message === 'string' && messageDigest(message) === MESSAGE_HASH, 'DL0294_PROPOSAL_CHANGED')
  return { terms, message }
}

export function threadMetadata(id) {
  const db = new DatabaseSync('D:/cx/state_5.sqlite', { readOnly: true, timeout: 2000 })
  try {
    const columns = db.prepare('PRAGMA table_info(threads)').all().map(a => [a.name, a.type])
    check(messageDigest(JSON.stringify([['threads', columns]])) === PROFILE.stateSchema, 'HISTORY_SCHEMA_UNSUPPORTED')
    return db.prepare('SELECT id,cwd,cli_version,history_mode,archived,source FROM threads WHERE id=?').get(id)
  } finally { db.close() }
}

export function verifyIdeIdentity({ ownerId, sessionId, codeHome, process }, readThread = threadMetadata) {
  check(ownerId === 'independent-review' && sessionId === ROOT_THREAD && norm(codeHome || '') === norm('D:/cx') &&
    process.pid === 2376 && process.createdAt === '/Date(1793875254059)/' && norm(process.executable || '') === norm(HOST_EXE) &&
    process.codex && process.args.includes('app-server') && !process.args.includes('proxy'), 'IDE_IDENTITY_MISMATCH')
  const root = readThread(ROOT_THREAD)
  const child = readThread(CHILD)
  for (const t of [root, child]) check(t && !t.archived && t.cli_version === PROFILE.version && t.history_mode === 'paginated' && norm(t.cwd) === norm(REPO), 'IDE_THREAD_MISMATCH')
  check(root.id === ROOT_THREAD && root.source === 'vscode' && child.id === CHILD, 'IDE_THREAD_MISMATCH')
  let source
  try { source = JSON.parse(child.source) } catch { throw failure('IDE_PARENT_MISMATCH') }
  check(source.subagent?.thread_spawn?.parent_thread_id === ROOT_THREAD && source.subagent.thread_spawn.depth === 1, 'IDE_PARENT_MISMATCH')
  return { profile: 'DL0294_EXISTING_IDE_ROOT', thread: ROOT_THREAD, version: PROFILE.version, source: root.source, child: CHILD, project: norm(root.cwd) }
}

export function readDl0294Authority() {
  const { terms, message } = fixedProposal(fs.readFileSync(`${REPO}/docs/VUDA.md`, 'utf8'))
  const dl = readJson(`${CONTROL}/state/DECISION_LOG.json`).entries.find(e => e.decision_id === 'DL-0294')
  check(dl?.status === 'APPROVED' && dl.approved_by === 'user' && dl.by === 'user' && dl.recorded_via === 'tty', 'DL0294_NOT_APPROVED')
  for (const [file, sha] of [
    ['product-resume.20261107.proposed.json', terms.productResumeSha256],
    ['t0051-local-fast-acceptance.20261107.corrected.json', terms.t0051AcceptanceSha256],
    ['t0020-error-recovery-paths.20261107.proposed.json', terms.t0020PathsSha256],
  ]) {
    const p = `${CONTROL}/runtime/execution-coordinator/${file}`
    check(canonical(p) && messageDigest(fs.readFileSync(p)) === sha, 'DL0294_ARTIFACT_CHANGED')
  }
  check(dl.summary.includes(terms.productResumeSha256) && dl.summary.includes(terms.t0051AcceptanceSha256), 'DL0294_ATTESTATION_MISMATCH')
  const owners = readJson(`${CONTROL}/state/OWNERSHIP_REGISTRY.json`).owners
  const actor = owners['admin-restructure-20261019']?.current_session
  check(actor?.agent === 'codex' && (actor.session_id || actor.label) === CHILD && actor.pid === 2376, 'T0051_ACTOR_CHANGED')
  check(fs.statSync('D:/workspace/vocaflow-admin-restructure-20261019').isDirectory() && canonical('D:/workspace/vocaflow-admin-restructure-20261019'), 'T0051_WORKSPACE_UNAVAILABLE')
  const queue = readJson(`${CONTROL}/state/TASK_QUEUE.json`).tasks
  const tasks = ['T-0051', 'T-0020'].map(id => queue.find(t => t.task_id === id))
  check(tasks[0]?.owner_id === 'admin-restructure-20261019' && tasks[1]?.owner_id === 'learning-map', 'DL0294_TASK_OWNER_CHANGED')
  return { terms, message, decisionHash: hash(dl), taskContracts: Object.fromEntries(tasks.map(t => [t.task_id, contractForTask(t)])),
    tasks: tasks.map(t => ({ id: t.task_id, owner: t.owner_id, state: t.status, run: t.run, dispatch: t.dispatch, evidence: t.evidence, verifiedCommit: t.verified_commit })) }
}

/** Used inside the existing atomic outbound reservation. No CLI or generic owner bypass. */
export function assertRootCoordination(state, command, at, authority, binding, { reserve = false } = {}) {
  const grant = state.dl0294
  check(validTime(at) && grant?.status === 'ACTIVE' && grant.digest === CONTRACT_DIGEST && grant.approvedAt === APPROVED_AT && grant.expires === EXPIRES &&
    grant.root === ROOT_THREAD && grant.principal === command.principal && !grant.revokedAt, 'DL0294_GRANT_INACTIVE')
  check(command.intent === 'root_coordination' && command.id === REQUEST_ID && command.requestId === REQUEST_ID && command.target === ROOT_THREAD &&
    command.message === authority.message && command.messageHash === MESSAGE_HASH && command.approval?.scope === 'DL0294_ROOT_COORDINATION' &&
    command.approval?.digest === CONTRACT_DIGEST && command.bindingContract === binding.contract && grant.bindingContract === binding.contract, 'DL0294_COMMAND_CHANGED')
  check(grant.decisionHash === authority.decisionHash && hash(grant.taskContracts) === hash(authority.taskContracts), 'DL0294_CONTRACT_CHANGED')
  check(Array.isArray(grant.reservations) && grant.reservations.length < 3 && !grant.reservations.some(r => r.requestId === REQUEST_ID) && !command.sendAttempts, 'DUPLICATE_SEND_BLOCKED')
  if (reserve) grant.reservations.push({ requestId: REQUEST_ID, messageHash: MESSAGE_HASH, at, state: 'RESERVED_BEFORE_SEND' })
}

export function createRootContinuation({ store, transport, now, authority = readDl0294Authority, principal = 'local:kille', collectEvidence = null, nextActionPlanner = null, profile = {} }) {
  // Fresh scoped approvals reuse collection machinery; they never read or reactivate the old grant.
  const requestId = profile.requestId || REQUEST_ID, digest = profile.digest || CONTRACT_DIGEST, messageHash = profile.messageHash || MESSAGE_HASH
  const approvedAt = profile.approvedAt || APPROVED_AT, expires = profile.expires || EXPIRES, stateKey = profile.stateKey || 'dl0294'
  const approvalScope = profile.approvalScope || 'DL0294_ROOT_COORDINATION', authorize = profile.authorize || assertRootCoordination
  const activeTime = at => Number.isFinite(Date.parse(at)) && Date.parse(at) >= Date.parse(approvedAt) && Date.parse(at) < Date.parse(expires)
  const get = () => store.read().commands.find(c => c.id === requestId)
  const summary = () => {
    const s = store.read(), c = s.commands.find(c => c.id === requestId), grant = s[stateKey]
    return { requestId, grant: grant?.status || 'NOT_ACTIVE', expires, messagesUsed: grant?.reservations?.length || 0,
      state: c?.state || 'NOT_SENT', sendAttempts: c?.sendAttempts || 0, ack: !!c?.observation?.ack, received: !!c?.observation?.received,
      sentAt: c?.sentAt || null, observedAt: c?.observedAt || null, queueReceipt: c?.queueReceipt || null,
      receiptEvidence: c?.observation ? { source: c.observation.source, received: c.observation.received, ack: c.observation.ack,
        compatibility: c.observation.compatibility, officialApi: c.observation.officialApi } : null,
      existingDelegationsDigest: hash((s.workPackages || []).map(p => ({ id: p.id, delegation: p.delegation, executionDelegation: p.executionDelegation }))),
      result: c?.observation?.result?.value || null, verification: c?.verification || null, reason: c?.reason || null }
  }
  return {
    inspect() { const a = authority(); return { ...summary(), binding: transport.inspect(), tasks: a.tasks, digest, messageHash } },
    activate() {
      const at = now(), a = authority(), b = transport.inspect()
      check(activeTime(at), 'ROOT_SCOPE_EXPIRED')
      store.update(s => {
        if (s[stateKey]) { check(s[stateKey].status === 'ACTIVE' && s[stateKey].digest === digest && !s[stateKey].revokedAt, 'ROOT_SCOPE_ALREADY_DECIDED'); return }
        check(!s.commands.some(c => c.id === requestId), 'DUPLICATE_SEND_BLOCKED')
        s[stateKey] = { status: 'ACTIVE', digest, principal, root: ROOT_THREAD, approvedAt, expires,
          bindingContract: b.contract, decisionHash: a.decisionHash, taskContracts: a.taskContracts, reservations: [], apiBudgetUsd: 0 }
      })
      return summary()
    },
    async send() {
      const a = authority(), b = transport.inspect()
      const command = { id: requestId, requestId, intent: 'root_coordination', principal, target: ROOT_THREAD,
        message: a.message, messageHash, bindingContract: b.contract,
        approval: { status: 'APPROVED', scope: approvalScope, digest, expires }, state: 'DISPATCHING', sendAttempts: 0,
        history: [{ state: 'DISPATCHING', at: now() }] }
      // Probe is read-only, never resume; persisted DISPATCHING prevents concurrent/restart retransmission.
      await transport.probe({ session: ROOT_THREAD, agent: 'codex', processLive: true })
      store.update(s => { check(!s.commands.some(c => c.id === requestId), 'DUPLICATE_SEND_BLOCKED'); authorize(s, command, now(), authority(), transport.inspect()); s.commands.push(command) })
      try {
        const queued = await transport.send(command)
        store.update(s => { const c = s.commands.find(c => c.id === requestId); c.queueReceipt = queued; c.state = 'QUEUED_REMOTE' })
      } catch (error) {
        store.update(s => { const c = s.commands.find(c => c.id === requestId); c.state = c.sendAttempts ? 'UNKNOWN' : 'BLOCKED'; c.reason = error.code || 'SEND_FAILED' })
      }
      return summary()
    },
    async collect() {
      const c = get(); check(c?.sendAttempts === 1 && c.target === ROOT_THREAD && c.messageHash === messageHash, 'ROOT_SCOPE_NOT_SENT')
      // Collection does not require old task-contract equality: legitimate Root progress changes it.
      check(store.read()[stateKey]?.status === 'ACTIVE' && activeTime(now()), 'ROOT_SCOPE_INACTIVE')
      transport.inspect()
      const observation = await transport.observe(c)
      store.update(s => {
        check(s[stateKey]?.status === 'ACTIVE' && activeTime(now()), 'ROOT_SCOPE_INACTIVE')
        const stored = s.commands.find(c => c.id === requestId)
        if (stored.observation?.result && observation.result && messageDigest(stored.observation.result.rawText) !== messageDigest(observation.result.rawText)) {
          stored.observationHistory ||= []
          stored.observationHistory.push(stored.observation.result)
        }
        stored.observation = observation; stored.observedAt = now()
        stored.state = observation.ack && observation.result ? 'ANSWERED_UNVERIFIED' : observation.ack ? 'ACKED' : observation.received ? 'DELIVERED' : stored.state
        const issues = observation.result ? leadResponseIssues(observation.result.value) : []
        stored.verification = { transport: observation.received ? 'PASS' : 'PENDING', ack: observation.ack ? 'PASS' : 'PENDING',
          response: observation.result ? 'RECEIVED' : 'PENDING', productAcceptance: 'UNVERIFIED', reason: 'ROOT_REPLY_REQUIRES_INDEPENDENT_PRODUCT_EVIDENCE' }
        stored.verification.responseFormat = observation.result ? issues.length ? 'FAIL' : 'PASS' : 'NOT_RUN'
        stored.verification.issues = issues
        if (observation.result) stored.verification.rawDigest = messageDigest(observation.result.rawText)
      })
      // Preserve the exact response first, then reuse the existing independent VFC/Git claim check.
      if (observation.result && collectEvidence && !leadResponseIssues(observation.result.value).length) {
        let claims
        try {
          const rawDigest = messageDigest(observation.result.rawText)
          claims = reconcileLeadAnswer(observation.result.value, true, await collectEvidence(), {
            rawDigest, baseline: c.verification?.rawDigest === rawDigest ? c.verification?.claims?.basis : null })
        }
        catch (error) { claims = { state: 'BLOCKED', defects: [error.code || 'AUTHORITY_UNAVAILABLE'] } }
        store.update(s => {
          check(s[stateKey]?.status === 'ACTIVE' && activeTime(now()), 'ROOT_SCOPE_INACTIVE')
          const stored = s.commands.find(c => c.id === requestId)
          const old = c.verification
          const signature = v => hash([v?.rawDigest, v?.claims?.state, v?.claims?.temporal?.latestHead, v?.claims?.temporal?.latestFacts])
          if (old?.claims && signature(old) !== signature({ rawDigest: stored.verification.rawDigest, claims })) {
            stored.verificationHistory ||= []
            stored.verificationHistory.push(old)
          }
          stored.verification.claims = claims
          if (claims.state === 'CONTRADICTED') stored.state = 'CONTRADICTED'
          // Factual consistency alone does not prove actual owner execution, QA or product acceptance.
        })
      }
      const result = summary()
      if (nextActionPlanner) {
        try {
          result.nextAction = await nextActionPlanner({ sourceCommand: { id: requestId, state: result.state,
            sendAttempts: result.sendAttempts, ackProof: result.ack ? {} : null, response: result.result,
            validation: { state: result.state } } })
        } catch (error) { result.nextAction = { state: 'BLOCKED', readOnly: true, reason: error.code || 'FOLLOWUP_PREPARATION_UNAVAILABLE', executionAuthorized: false } }
      }
      return result
    },
    revoke() { store.update(s => { check(s[stateKey]?.digest === digest, 'ROOT_SCOPE_INACTIVE'); s[stateKey].status = 'REVOKED'; s[stateKey].revokedAt = now() }); return summary() },
  }
}

export async function runDl0294({ words, now }) {
  check(words.length === 2 && ACTIONS.includes(words[0]) && words[1] === STATE && os.userInfo().username === 'kille', 'DL0294_ARGUMENTS_INVALID')
  const [action] = words
  const manifest = readJson(MANIFEST)
  check(verifyDl0294Policy(commandFor(action), manifest, { at: now() }), 'DL0294_POLICY_UNVERIFIED')
  const baseStore = createStore(path.dirname(STATE))
  // Recheck aliases and audited code before every protected-state access, including writes.
  const assertPolicy = () => check(verifyDl0294Policy(commandFor(action), readJson(MANIFEST), { at: now() }), 'DL0294_POLICY_UNVERIFIED')
  const store = { read() { assertPolicy(); return baseStore.read() }, update(fn) { assertPolicy(); return baseStore.update(fn) } }
  const binding = createBinding({ store, controlRoot: CONTROL, now, principal: 'local:kille', verifyIdeProcess: verifyIdeIdentity })
  const targetConfig = { ownerId: 'independent-review', sessionId: ROOT_THREAD, codeHome: 'D:/cx' }
  const localHistory = await createLocalHistory({ codeHome: 'D:/cx', compatibilityProfile: PROFILE })
  const transport = await createCodexTransport({ controlRoot: CONTROL, repoRoot: REPO, executable: QUEUE_EXE, binding, targetConfig, localHistory, store, now,
    authorizeRoot: (s, c, at, opts) => { assertPolicy(); assertRootCoordination(s, c, at, readDl0294Authority(), binding.inspect(targetConfig), opts) } })
  const collectEvidence = createEvidence({ controlRoot: CONTROL, repoRoot: REPO, now, gitExecutable: 'C:/Program Files/Git/cmd/git.exe' })
  try { return await createRootContinuation({ store, transport, now, collectEvidence })[action]() } finally { transport.close() }
}
