// scripts/vuda/t0051-ui.mjs
// Exact new UI acceptance approval, reusing the existing Root transport and atomic collector.
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import { createStore, failure } from './store.mjs'
import { hash, contractForTask, createEvidence } from './evidence.mjs'
import { messageDigest, createLocalHistory } from './history.mjs'
import { createBinding } from './binding.mjs'
import { createCodexTransport } from './codex.mjs'
import { PROFILE, verifyIdeIdentity, createRootContinuation } from './dl0294.mjs'
import { CONTROL, QUEUE_EXE, canonical } from '../../agents/scripts/vuda-dl0294-policy.mjs'
import { ROOT_THREAD, REPO, STATE, REQUEST_ID, DIGEST, MESSAGE_HASH, APPROVED_AT, EXPIRES, SCOPE, STATE_KEY,
  MANIFEST, ACTIONS, commandFor, scopeTime, verifyT0051UiPolicy, UI_SCOPE, UI_RECHECK, UI_RECHECK_FOLLOWUP, actionsFor } from '../../agents/scripts/vuda-t0051-ui-policy.mjs'

const check = (value, code) => { if (!value) throw failure(code) }
const json = file => JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''))
const norm = p => path.resolve(p).replaceAll('\\', '/').toLowerCase()
export function uiProposal(doc, profile = UI_SCOPE) {
  if (profile === UI_RECHECK_FOLLOWUP) {
    const original = uiProposal(doc, UI_RECHECK)
    const section = doc.replaceAll('\r\n', '\n').split(`## ${profile.followupSection}`)[1]?.split('\n## ')[0]
    const message = section?.match(/```text\n([\s\S]*?)\n```/)?.[1]
    check(messageDigest(message || '') === profile.messageHash, 'UI_FOLLOWUP_CHANGED')
    return { terms: original.terms, message }
  }
  const section = doc.replaceAll('\r\n', '\n').split(`## ${profile.proposalSection}`)[1]?.split('\n## ')[0]
  const terms = JSON.parse(section?.match(/```json\n([\s\S]*?)\n```/)?.[1] || 'null')
  const message = section?.match(/```text\n([\s\S]*?)\n```/)?.[1]
  check(hash(terms) === profile.digest && messageDigest(message || '') === profile.messageHash, 'UI_PROPOSAL_CHANGED')
  return { terms, message }
}
export function readUiAuthority(profile = UI_SCOPE) {
  const proposal = uiProposal(fs.readFileSync(`${REPO}/docs/VUDA.md`, 'utf8'), profile)
  const { terms } = proposal
  const decisions = json(`${CONTROL}/state/DECISION_LOG.json`).entries
  const approval = decisions.find(d => d.decision_id === 'DL-0294')
  const hold = decisions.find(d => d.decision_id === profile.holdDecision)
  check(approval?.status === 'APPROVED' && approval.approved_by === 'user' && hold?.kind === 'scoped_independent_review', 'UI_DECISION_CHANGED')
  const owners = json(`${CONTROL}/state/OWNERSHIP_REGISTRY.json`).owners
  const actor = owners[terms.owner]?.current_session
  check(actor?.agent === 'codex' && (actor.session_id || actor.label) === terms.actor && actor.pid === 2376, 'UI_ACTOR_CHANGED')
  check(canonical(terms.worktree) && fs.statSync(terms.worktree).isDirectory(), 'UI_WORKSPACE_UNAVAILABLE')
  check(canonical(terms.authSource) && messageDigest(fs.readFileSync(terms.authSource)) === terms.authSourceSha256, 'UI_AUTH_SOURCE_CHANGED')
  const git = args => execFileSync('C:/Program Files/Git/cmd/git.exe', ['--no-pager', '-C', REPO, ...args], { encoding: 'utf8', timeout: 10000, windowsHide: true }).trim()
  if (profile.stateKey === UI_RECHECK.stateKey) check(messageDigest(git(['show', 'b9e0d848e9707fe494d4fa64e41e571fdcf39203:scripts/vuda/t0051-ui.mjs']) + '\n') === terms.helperSha256, 'UI_BASE_HELPER_CHANGED')
  for (const [p, sha] of Object.entries(terms.productInputs)) check(git(['rev-parse', `HEAD:${p}`]) === sha && git(['rev-parse', `${terms.sourceHead}:${p}`]) === sha, 'UI_PRODUCT_INPUT_CHANGED')
  const task = json(`${CONTROL}/state/TASK_QUEUE.json`).tasks.find(t => t.task_id === 'T-0051')
  check(task?.owner_id === terms.owner && ['REVIEW', 'IN_PROGRESS', 'COMPLETED'].includes(task.status) && task.ui_gate === true && task.db_scope?.mode === 'none', 'UI_TASK_CONTRACT_CHANGED')
  if (task.status === 'IN_PROGRESS') check(task.run?.session_id === terms.actor && task.run?.pid === actor.pid, 'UI_ACTIVE_ACTOR_CHANGED')
  return { ...proposal, decisionHash: hash([approval, hold]), taskContracts: { 'T-0051': contractForTask(task) }, tasks: [{ id: task.task_id, state: task.status, run: task.run }] }
}
export function assertUiCoordination(state, command, at, authority, binding, { reserve = false } = {}, profile = UI_SCOPE) {
  const grant = state[profile.stateKey]
  check(state.dl0294?.status !== 'ACTIVE', 'CLOSED_LEGACY_SCOPE_REQUIRED')
  if (profile.stateKey === UI_RECHECK.stateKey) check(state[STATE_KEY]?.status !== 'ACTIVE', 'CLOSED_LEGACY_SCOPE_REQUIRED')
  if (profile === UI_RECHECK_FOLLOWUP) {
    const first = state.commands.find(c => c.id === UI_RECHECK.requestId)
    const result = first?.observation?.result?.value
    check(first?.sendAttempts === 1 && first.verification?.responseFormat === 'PASS' && result?.request_id === UI_RECHECK.requestId &&
      result.lead_uuid === ROOT_THREAD && result.status === 'RESULT' && result.auth_counts_this_request?.refresh === 0 &&
      result.auth_counts_this_request?.db_reads === 0 && result.auth_counts_this_request?.auth_or_profile_reads === 0, 'UI_FOLLOWUP_PREREQUISITE_MISSING')
    const reported = result.facts?.find(f => f.task_id === 'T-0051')
    check(!authority.tasks.length || authority.tasks[0].run?.run_seq === reported?.run_seq, 'UI_FOLLOWUP_RUN_CHANGED')
  }
  check(scopeTime(at, profile) && grant?.status === 'ACTIVE' && !grant.revokedAt && grant.digest === profile.digest && grant.approvedAt === profile.approvedAt && grant.expires === profile.expires &&
    grant.root === ROOT_THREAD && grant.principal === command.principal, 'UI_GRANT_INACTIVE')
  check(command.intent === 'root_coordination' && command.id === profile.requestId && command.requestId === profile.requestId && command.target === ROOT_THREAD &&
    command.message === authority.message && command.messageHash === profile.messageHash && command.approval?.scope === profile.scope && command.approval?.digest === profile.digest &&
    command.bindingContract === binding.contract && grant.bindingContract === binding.contract, 'UI_COMMAND_CHANGED')
  check(grant.decisionHash === authority.decisionHash && hash(grant.taskContracts) === hash(authority.taskContracts), 'UI_CONTRACT_CHANGED')
  check(!authority.tasks.length || authority.tasks[0].state === 'REVIEW', 'UI_ALREADY_RUNNING_OR_COMPLETED')
  check(Array.isArray(grant.reservations) && grant.reservations.length < 2 && !grant.reservations.some(r => r.requestId === profile.requestId) && !command.sendAttempts, 'DUPLICATE_SEND_BLOCKED')
  if (reserve) grant.reservations.push({ requestId: profile.requestId, messageHash: profile.messageHash, at, state: 'RESERVED_BEFORE_SEND' })
}
export const UI_PROFILE = { requestId: REQUEST_ID, digest: DIGEST, messageHash: MESSAGE_HASH, approvedAt: APPROVED_AT, expires: EXPIRES,
  stateKey: STATE_KEY, approvalScope: SCOPE, authorize: assertUiCoordination }
export async function runT0051Ui({ words, now, scope = UI_SCOPE }) {
  // No protected state, credentials, network, app or browser access in this mode.
  if (words.length === 1 && words[0] === 'preflight') return inspectUiPreparation(REPO, { now: now() })
  check(words.length === 2 && actionsFor(scope).includes(words[0]) && words[1] === STATE && os.userInfo().username === 'kille', 'UI_ARGUMENTS_INVALID')
  const [action] = words
  let requestScope = action === 'continue' ? UI_RECHECK_FOLLOWUP : scope
  const policy = () => check(verifyT0051UiPolicy(commandFor(action, scope), json(scope.manifest), { at: now(), profile: scope }), 'UI_POLICY_UNVERIFIED')
  policy()
  const base = createStore(path.dirname(STATE))
  const store = { read() { policy(); return base.read() }, update(fn) { policy(); return base.update(fn) } }
  if (scope === UI_RECHECK && action === 'collect' && store.read().commands.some(c => c.id === UI_RECHECK_FOLLOWUP.requestId)) requestScope = UI_RECHECK_FOLLOWUP
  const binding = createBinding({ store, controlRoot: CONTROL, now, principal: 'local:kille', verifyIdeProcess: verifyIdeIdentity })
  const targetConfig = { ownerId: 'independent-review', sessionId: ROOT_THREAD, codeHome: 'D:/cx' }
  const localHistory = await createLocalHistory({ codeHome: 'D:/cx', compatibilityProfile: PROFILE })
  const transport = await createCodexTransport({ controlRoot: CONTROL, repoRoot: REPO, executable: QUEUE_EXE, binding, targetConfig, localHistory, store, now,
    rootApprovalScope: scope.scope, authorizeRoot: (s, c, at, opts) => { policy(); assertUiCoordination(s, c, at, readUiAuthority(requestScope), binding.inspect(targetConfig), opts, requestScope) } })
  const collectEvidence = createEvidence({ controlRoot: CONTROL, repoRoot: REPO, now, gitExecutable: 'C:/Program Files/Git/cmd/git.exe' })
  const profile = { requestId: requestScope.requestId, digest: scope.digest, messageHash: requestScope.messageHash, approvedAt: scope.approvedAt, expires: scope.expires,
    stateKey: scope.stateKey, approvalScope: scope.scope, authorize: (s, c, at, a, b, opts) => assertUiCoordination(s, c, at, a, b, opts, requestScope) }
  const controller = createRootContinuation({ store, transport, now, authority: () => readUiAuthority(requestScope), collectEvidence, profile })
  try { return await controller[{ dispatch: 'send', continue: 'send', close: 'revoke' }[action] || action]() } finally { transport.close() }
}

const PROFILE_SOURCES = ['supabase/migrations/20251101000005_user_stats_table.sql',
  'supabase/migrations/20260504101620_add_user_profile_role_and_cefr.sql', 'packages/types/src/database.ts',
  'apps/web/src/lib/auth/require-admin.ts']
/** Local source contract, NOT a claim that the deployed DB matches migrations/types. */
export function profileReadContract(root = REPO, read = p => fs.readFileSync(p, 'utf8')) {
  const texts = PROFILE_SOURCES.map(p => read(path.join(root, p)).replaceAll('\r\n', '\n'))
  const [initial, roles, types, guard] = texts
  const row = types.match(/\buser_profiles:\s*\{\s*Row:\s*\{([^}]+)\}/)?.[1] || ''
  check(/CREATE TABLE user_profiles\s*\(\s*user_id UUID PRIMARY KEY REFERENCES auth.users\(id\)/i.test(initial) &&
    /ADD COLUMN role TEXT NOT NULL/i.test(roles) && /ADD COLUMN status TEXT NOT NULL/i.test(roles) &&
    ['user_id', 'role', 'status'].every(k => new RegExp('\\b' + k + ': string\\b').test(row)) && !/\bid:/.test(row) &&
    /\.from\('user_profiles'\)\s*\.select\('role, status'\)\s*\.eq\('user_id', user.id\)\s*\.maybeSingle\(\)/.test(guard), 'UI_PROFILE_SOURCE_MISMATCH')
  return { table: 'user_profiles', select: 'role,status', filter: 'user_id',
    sources: PROFILE_SOURCES.map((file, i) => ({ file, normalizedSha256: messageDigest(texts[i]) })), deployedSchema: 'UNKNOWN' }
}
export function assertProfileRead(query, contract) {
  check(contract?.table === 'user_profiles' && contract.select === 'role,status' && contract.filter === 'user_id' &&
    query?.table === contract.table && query.select === contract.select && query.filter === contract.filter &&
    query.method === 'GET' && query.cardinality === 'maybeSingle' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(query.subject || '') &&
    Object.keys(query).sort().join(',') === 'cardinality,filter,method,select,subject,table', 'UI_PROFILE_QUERY_INVALID')
}
/** Reuse the product's Supabase query shape. Never accepts an arbitrary REST filter. No refresh/login here. */
export async function readUiProfile({ client, subject, contract = profileReadContract(), query = { table: 'user_profiles', select: 'role,status',
  filter: 'user_id', method: 'GET', cardinality: 'maybeSingle', subject }, authorize = () => false }) {
  assertProfileRead(query, contract)
  check(query.subject === subject && await authorize() === true, 'UI_READ_NOT_AUTHORIZED')
  try {
    const r = await client.from(query.table).select(query.select).eq(query.filter, subject).maybeSingle()
    const diagnostic = { stage: 'PROFILE_READ', httpStatus: Number.isInteger(r?.status) ? r.status : null,
      errorCode: /^[A-Z0-9_]{1,32}$/.test(r?.error?.code || '') ? r.error.code : null }
    if (r?.error || !r?.data || typeof r.data.role !== 'string' || typeof r.data.status !== 'string')
      return { ...diagnostic, result: 'BLOCKED', profile: null }
    return { ...diagnostic, result: 'READ', profile: { role: r.data.role, status: r.data.status } }
  } catch { return { stage: 'PROFILE_READ', result: 'BLOCKED', httpStatus: null, errorCode: null, profile: null } }
}

/** The official VFC task start must acquire the real worktree lock BEFORE any preparation callback.
 * No shell command list, automatic fast-forward, reset or writer-policy change. */
export async function withUiWriter({ terms, authorize = () => false, startTask, inspect = () => inspectUiWriter(terms),
  prepare = () => inspectUiPreparation(), now, operation }) {
  // Eligibility is a prerequisite, never an authority grant. The default offline report cannot authorize a run.
  const preparation = await prepare()
  check(assessUiEligibility(preparation, { sourceHead: terms?.sourceHead, now: now?.() }).readyForApproval, 'UI_PREREQUISITES_UNCONFIRMED')
  const preparationHash = hash(preparation)
  check(terms?.owner === 'admin-restructure-20261019' && terms.actor === '01a1ac50-c61d-7353-95d0-2dcf78a115bf' &&
    terms.worktree === 'D:/workspace/vocaflow-admin-restructure-20261019' && await authorize() === true, 'UI_WRITER_NOT_AUTHORIZED')
  // Source/schema mismatch must stop preparation before the callback can consume Auth.
  const profileContract = profileReadContract()
  const writerContract = officialWriterContract()
  const started = await startTask()
  check(started?.ok === true && started.code === 0, 'UI_TASK_START_FAILED')
  const verify = () => {
    const s = inspect()
    check(s?.task?.task_id === 'T-0051' && s.task.status === writerContract.activeState && s.task.owner_id === terms.owner &&
      s.actor === terms.actor && s.task.run?.session_id === terms.actor && s.task.run.agent === 'codex' &&
      s.worktree === terms.worktree && s.branch === 'feat/admin-restructure-20261019' &&
      s.head === terms.sourceHead && s.task.run.start_head === s.head &&
      Number.isInteger(s.pid) && s.pid > 0 && s.processAlive === true && s.lockHeld === true && s.lock?.pid === s.pid &&
      s.pid === s.task.run.pid && s.lock.agent === s.task.run.agent && s.lock.branch === s.branch &&
      s.lockPath === `${terms.worktree}/.agent-lock` && s.trackedClean === true &&
      s.gitBusy === false && s.productInputsMatch === true, 'UI_WRITER_UNCONFIRMED')
    return hash(s)
  }
  const before = verify()
  check(await authorize() === true && verify() === before, 'UI_WRITER_CHANGED')
  // The callback must use guard() immediately before EVERY authorized mutation; no implicit FF.
  const guard = async () => {
    const current = await prepare()
    check(assessUiEligibility(current, { sourceHead: terms.sourceHead, now: now?.() }).readyForApproval && hash(current) === preparationHash,
      'UI_PREREQUISITES_UNCONFIRMED')
    check(await authorize() === true, 'UI_WRITER_NOT_AUTHORIZED'); check(verify() === before, 'UI_WRITER_CHANGED')
  }
  await guard()
  return operation(guard, profileContract)
}

/** Bind the preflight to the real VFC transition, not a VUDA display label or a fabricated fixture. */
export function officialWriterContract(read = p => fs.readFileSync(p, 'utf8')) {
  const source = read(`${CONTROL}/lib/tasks.mjs`).replaceAll('\r\n', '\n')
  const cli = read(`${CONTROL}/bin/vfc.mjs`).replaceAll('\r\n', '\n')
  check(/history\(t, 'READY', 'IN_PROGRESS', owner_id, session\?\.label\)/.test(source) &&
    /started\.run\.start_head = execFileSync\('git', \['-C', started.worktree, 'rev-parse', 'HEAD'\]/.test(cli), 'UI_OFFICIAL_WRITER_CONTRACT_CHANGED')
  return { activeState: 'IN_PROGRESS', sourceSha256: messageDigest(source), cliSha256: messageDigest(cli) }
}

/** Read the official run and exact product lock in memory; never return lock tokens. */
export function inspectUiWriter(terms) {
  check(canonical(terms.worktree) && canonical(`${terms.worktree}/.agent-lock`), 'UI_WRITER_PATH_INVALID')
  const task = json(`${CONTROL}/state/TASK_QUEUE.json`).tasks.find(t => t.task_id === 'T-0051')
  const actor = json(`${CONTROL}/state/OWNERSHIP_REGISTRY.json`).owners[terms.owner]?.current_session
  const rawLock = json(`${terms.worktree}/.agent-lock`)
  const pid = task?.run?.pid
  let processAlive = false
  try { process.kill(pid, 0); processAlive = true } catch {}
  const git = args => execFileSync('C:/Program Files/Git/cmd/git.exe', ['--no-optional-locks', '--no-pager', '-C', terms.worktree, ...args],
    { encoding: 'utf8', windowsHide: true, timeout: 10000 }).trim()
  const gitDir = git(['rev-parse', '--absolute-git-dir'])
  const lock = { pid: rawLock.pid, agent: rawLock.agent, branch: rawLock.branch, host: rawLock.host }
  return { task: { task_id: task?.task_id, status: task?.status, owner_id: task?.owner_id,
    run: { pid, agent: task?.run?.agent, session_id: task?.run?.session_id, start_head: task?.run?.start_head,
      run_seq: task?.run?.run_seq, started_at: task?.run?.started_at } },
    actor: actor?.session_id || actor?.label, worktree: terms.worktree, branch: git(['symbolic-ref', '--short', 'HEAD']), pid, processAlive,
    head: git(['rev-parse', 'HEAD']), lock, lockHeld: rawLock.host === os.hostname() && !!rawLock.vfc_token && rawLock.vfc_token === task?.run?.product_lock_token &&
      actor?.pid === pid && canonical(git(['rev-parse', '--show-toplevel'])) &&
      norm(git(['rev-parse', '--show-toplevel'])) === norm(terms.worktree) && norm(task?.worktree || '') === norm(terms.worktree),
    lockPath: `${terms.worktree}/.agent-lock`, trackedClean: git(['status', '--porcelain', '--untracked-files=no']) === '',
    gitBusy: ['MERGE_HEAD', 'CHERRY_PICK_HEAD', 'REVERT_HEAD', 'rebase-merge', 'rebase-apply'].some(f => fs.existsSync(path.join(gitDir, f))),
    productInputsMatch: Object.entries(terms.productInputs).every(([p, sha]) => git(['rev-parse', `HEAD:${p}`]) === sha) }
}

const UI_PREREQUISITES = ['accountDesignation', 'sessionIdentity', 'serverPermissions', 'existingFixtures', 'readonlyDependencies',
  'appBrowserRuntime', 'executorConnection', 'workspaceWriter', 'uiAcceptance', 'approvedReadScope', 'recoveryReview']
/** Aggregate trusted inspection results; not an authorization API. Unknown, stale and source-only facts fail closed.
 * Callers must independently validate evidence; a PASS string or hash is not a signature or a permission. */
export function assessUiEligibility(report, { sourceHead, now } = {}) {
  const sha = value => /^[a-f0-9]{64}$/.test(value || '')
  const checks = []
  const add = (id, result) => checks.push({ id, result })
  const account = report?.account
  add('accountRole', !account?.role || !account?.status ? 'UNKNOWN' :
    ['admin', 'curator'].includes(account.role) && account.status === 'active' ? 'PASS' : 'FAIL')
  add('accountEvidence', sha(account?.evidenceSha256) && sha(account?.subjectSha256) ? 'PASS' : 'UNKNOWN')
  const at = Date.parse(now), observed = Date.parse(report?.observedAt), until = Date.parse(report?.validUntil)
  add('context', report?.taskId === 'T-0051' && /^[a-f0-9]{40}$/.test(sourceHead || '') && report?.sourceHead === sourceHead &&
    Number.isFinite(at) && observed <= at && at < until ? 'PASS' : 'UNKNOWN')
  for (const id of UI_PREREQUISITES) {
    const fact = report?.prerequisites?.[id]
    add(id, fact?.result === 'FAIL' ? 'FAIL' : fact?.result === 'PASS' && sha(fact.evidenceSha256) &&
      fact.taskId === report?.taskId && fact.sourceHead === sourceHead && fact.subjectSha256 === account?.subjectSha256 ? 'PASS' : 'UNKNOWN')
  }
  return { status: checks.every(c => c.result === 'PASS') ? 'READY_FOR_APPROVAL' : 'BLOCKED',
    readyForApproval: checks.every(c => c.result === 'PASS'), executionAuthorized: false, checks,
    blockers: checks.filter(c => c.result !== 'PASS').map(c => c.id) }
}

/** Reuse exact accepted run-5 evidence, never credentials or a live query. Changed/missing artifacts remain UNKNOWN. */
export function readUiAccountEvidence(read = p => fs.readFileSync(p)) {
  try {
    const raw = read('D:/workspace/vocaflow-admin-restructure-20261019/.agent-logs/t0051-r5-auth-result.json')
    check(messageDigest(raw) === '8ad96cc8642a0e62d689bf857ddb71a4ffd33b6015cde4713b7aa89150996b20', 'UI_ACCOUNT_EVIDENCE_CHANGED')
    const result = JSON.parse(raw.toString('utf8'))
    check(result.returned_subject_matches === true && result.actual_subject_verified === true && result.profile?.result === 'READ', 'UI_ACCOUNT_EVIDENCE_INVALID')
    return { role: result.profile.profile.role, status: result.profile.profile.status,
      subjectSha256: '23a2ddee5d345257d81870494e2d430d6d37fe0ea18372f715012c8346872b04',
      evidenceSha256: messageDigest(raw), provenance: 'ACCEPTED_RUN_5_HISTORICAL', currentSession: 'UNKNOWN' }
  } catch { return { role: null, status: null, provenance: 'UNKNOWN', currentSession: 'UNKNOWN' } }
}

/** Offline only. Presence and source checks never become runtime/Auth/UI PASS. */
export async function inspectUiPreparation(root = REPO, { now } = {}) {
  const contract = profileReadContract(root)
  const require = createRequire(path.join(root, 'apps/web/package.json'))
  let chromium = false, next = false
  try { chromium = fs.existsSync(require('@playwright/test').chromium.executablePath()) } catch {}
  try { next = fs.existsSync(require.resolve('next/dist/bin/next')) } catch {}
  const { terms } = uiProposal(fs.readFileSync(`${root}/docs/VUDA.md`, 'utf8'))
  const git = args => execFileSync('C:/Program Files/Git/cmd/git.exe', ['--no-optional-locks', '--no-pager', '-C', terms.worktree, ...args],
    { encoding: 'utf8', windowsHide: true, timeout: 10000 }).trim()
  const productInputsMatch = Object.entries(terms.productInputs).every(([p, sha]) => git(['rev-parse', `HEAD:${p}`]) === sha)
  const trackedClean = git(['status', '--porcelain', '--untracked-files=no']) === ''
  const specs = ['apps/web/tests/e2e/admin-final.spec.ts', 'apps/web/tests/e2e/admin-restructure.spec.ts', 'apps/web/playwright.config.ts']
  const { UI_CHECKS } = await import(pathToFileURL(`${CONTROL}/lib/uigate.mjs`).href)
  const report = { mode: 'OFFLINE_ONLY', taskId: 'T-0051', sourceHead: terms.sourceHead,
    account: readUiAccountEvidence(), observedAt: null, validUntil: null,
    prerequisites: Object.fromEntries(UI_PREREQUISITES.map(id => [id, { result: 'UNKNOWN' }])),
    contract, writerContract: officialWriterContract(), tooling: { nextExecutablePresent: next, chromiumExecutablePresent: chromium,
    appBuild: 'NOT_RUN', appStart: 'NOT_RUN', browserLaunch: 'NOT_RUN' },
    workspace: { head: git(['rev-parse', 'HEAD']), branch: git(['symbolic-ref', '--short', 'HEAD']), trackedClean, productInputsMatch,
      synchronization: productInputsMatch && trackedClean ? 'NO_GIT_MUTATION_NEEDED' : 'BLOCKED' },
    sourcePins: specs.map(file => ({ file, sha256: messageDigest(fs.readFileSync(path.join(root, file))) })),
    livePrerequisites: { auth: 'NOT_RUN', deployedProfileSchema: 'UNKNOWN', eligibleFixtures: 'UNKNOWN', installedReadonlyRpc: 'UNKNOWN' },
    checks: Object.entries(UI_CHECKS).map(([id, label]) => ({ id, label, result: 'NOT_RUN' })),
    actualUi: 'NOT_RUN', authority: 'PREPARED_NOT_AUTHORIZED', externalRequests: 0, stateWrites: 0 }
  return { ...report, eligibility: assessUiEligibility(report, { sourceHead: terms.sourceHead, now }) }
}
