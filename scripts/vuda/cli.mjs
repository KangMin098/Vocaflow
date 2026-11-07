// scripts/vuda/cli.mjs
import path from 'node:path'
import fs from 'node:fs'
import os from 'node:os'
import { fileURLToPath } from 'node:url'
import { createInterface } from 'node:readline'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createStore } from './store.mjs'
import { createEvidence } from './evidence.mjs'
import { createCore } from './core.mjs'
import { createCodexTransport } from './codex.mjs'
import { handleInput, render, createTelegram, handleMcp } from './adapters.mjs'
import { configureInterpreter } from './interpreter.mjs'
import { createBinding } from './binding.mjs'
import { createLocalHistory } from './history.mjs'
import { readReceipt, receiptCommand, assertNotTicketLocation } from './receipt.mjs'
import { receiptIntegrity } from './integrity.mjs'
import { createReadOnlyConversation } from './conversation.mjs'
import { createAdviser, createAdviceContext } from './adviser.mjs'
import { readAdviceDiagnostic } from './advice-diagnostics.mjs'
import { configureDelegate, createDelegateContext, createDelegate, createModelCheck } from './delegate.mjs'
import { createFollowupPlanner, createNextActionPlanner } from './followup.mjs'
import { createWorkPackages } from './work-package.mjs'
import { runPackageRuntime } from './runtime.mjs'
import { hash } from './evidence.mjs'
import { planFilesAllowed, executionConflict } from './execution-policy.mjs'

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const controlRoot = process.env.VUDA_CONTROL_ROOT || 'D:/workspace/Vocaflow-AI-Control'
const now = () => new Date().toISOString()
const [mode = 'chat', ...words] = process.argv.slice(2)
if (mode === 't0530') {
  try {
    const { runT0530 } = await import('./t0530.mjs')
    console.log(JSON.stringify(await runT0530({ words, now })))
  } catch (error) { console.error(JSON.stringify({ error: error.code || 'T0530_FAILED' })); process.exitCode = 1 }
  process.exit(process.exitCode || 0)
}
if (mode === 't0529') {
  try {
    const { runT0529 } = await import('./t0529.mjs')
    console.log(JSON.stringify(await runT0529({ words, now })))
  } catch (error) { console.error(JSON.stringify({ error: error.code || 'T0529_FAILED' })); process.exitCode = 1 }
  process.exit(process.exitCode || 0)
}
if (mode === 'root-decision' || mode === 'root-resume' || mode === 'root-reconnect') {
  try {
    const { runRootDecision } = await import('./root-decision.mjs')
    const { ROOT_RESUME, ROOT_RECONNECT } = await import('../../agents/scripts/vuda-root-decision-policy.mjs')
    console.log(JSON.stringify(await runRootDecision({ words, now, ...(mode === 'root-resume' ? { profile: ROOT_RESUME } : mode === 'root-reconnect' ? { profile: ROOT_RECONNECT } : {}) })))
  } catch (error) { console.error(JSON.stringify({ error: error.code || 'ROOT_DECISION_FAILED' })); process.exitCode = 1 }
  process.exit(process.exitCode || 0)
}
if (mode === 't0051-ui' || mode === 't0051-ui-recheck') {
  try {
    const { runT0051Ui } = await import('./t0051-ui.mjs')
    const { UI_RECHECK } = await import('../../agents/scripts/vuda-t0051-ui-policy.mjs')
    console.log(JSON.stringify(await runT0051Ui({ words, now, ...(mode === 't0051-ui-recheck' ? { scope: UI_RECHECK } : {}) })))
  } catch (error) { console.error(JSON.stringify({ error: error.code || 'T0051_UI_FAILED' })); process.exitCode = 1 }
  process.exit(process.exitCode || 0)
}
// Narrow approved entry point, before ordinary API/configuration or store activation.
if (mode === 'dl0294') {
  try {
    const { runDl0294 } = await import('./dl0294.mjs')
    console.log(JSON.stringify(await runDl0294({ words, now })))
  } catch (error) { console.error(JSON.stringify({ error: error.code || 'DL0294_FAILED' })); process.exitCode = 1 }
  process.exit(process.exitCode || 0)
}
const readOnlyReceipt = mode === 'collect-receipt' && words[1] === '--read-only'
let importedReceipt = null
let integrityBefore = null
if (mode === 'collect-receipt') {
  try {
    if (words.length !== (readOnlyReceipt ? 2 : 1)) throw Object.assign(new Error(), { code: 'RECEIPT_ARGUMENTS_INVALID' })
    importedReceipt = readReceipt(words[0])
    if (readOnlyReceipt) integrityBefore = receiptIntegrity({ file: words[0], codeHome: process.env.VUDA_CODEX_HOME || importedReceipt.codeHome,
      stateDirectory: process.env.VUDA_STATE_DIR || path.join(os.homedir(), '.vocaflow', 'vuda') })
  } catch (error) { console.error(JSON.stringify({ error: error.code || 'RECEIPT_UNREADABLE' })); process.exit(1) }
}
const stateDirectory = process.env.VUDA_STATE_DIR || path.join(os.homedir(), '.vocaflow', 'vuda')
let activeStore = null
const activateStore = () => {
  if (!activeStore) { assertNotTicketLocation(stateDirectory); activeStore = createStore(stateDirectory) }
  return activeStore
}
const store = readOnlyReceipt ? null : { read: () => activateStore().read(), update: callback => activateStore().update(callback) }
const evidence = createEvidence({ controlRoot, repoRoot, now })
const nextActionPlanner = createNextActionPlanner({ evidence, controlRoot, repoRoot, inspectTask: (...args) => inspectTask(...args) })
// The OS account is the local identity. Remote adapters require an explicit mapping to it.
const principal = `local:${os.userInfo().username}`
const actor = { principal, role: 'approver', channel: 'local' }
let transport = null
const bindingOptions = { store, controlRoot, now, principal }
const binding = createBinding(bindingOptions)
const targetConfig = process.env.VUDA_LEAD_UUID || importedReceipt ? {
  ownerId: process.env.VUDA_LEAD_OWNER || importedReceipt?.preflight?.vfcOwner,
  sessionId: process.env.VUDA_LEAD_UUID || importedReceipt?.target,
  codeHome: process.env.VUDA_CODEX_HOME || importedReceipt?.codeHome,
} : null
const localHistory = mode !== 'advice-inspect' && targetConfig?.codeHome ? await createLocalHistory({ codeHome: targetConfig.codeHome }) : null
if (mode !== 'advice-inspect' && (process.env.VUDA_CODEX_BIN || localHistory)) transport = await createCodexTransport({ controlRoot, repoRoot,
  executable: process.env.VUDA_CODEX_BIN || null, binding, targetConfig, localHistory, store, now })
const { interpreter, apiStatus, responseClient } = ['collect-receipt', 'advice-inspect'].includes(mode)
  ? { interpreter: null, apiStatus: { state: 'DISABLED' } } : configureInterpreter({ store, now })
const core = readOnlyReceipt ? null : createCore({ store, evidence, now, transport, interpreter, apiStatus,
  nextActionPlanner, readOnlyConversation: createReadOnlyConversation({ repoRoot, evidence, nextActionPlanner }) })
if (core) core.advise = createAdviser({ store, now, collectContext: createAdviceContext({ controlRoot, evidence }), responseClient, apiStatus })
const delegateConfig = configureDelegate({ store, now })
if (core) {
  const collectContext = createDelegateContext({ controlRoot, repoRoot, evidence, store, principal, sourceRequestId: process.env.VUDA_DELEGATE_SOURCE_REQUEST_ID || null })
  const delegateHandler = ['judgment', 'delegate'].includes(delegateConfig.plan.stage)
    ? createDelegate({ store, now, collectContext, ...delegateConfig })
    : delegateConfig.plan.stage === 'structured'
      ? createAdviser({ store, now, collectContext: createAdviceContext({ controlRoot, evidence }), ...delegateConfig,
        maxOutputTokens: [2048, 4096, 8192].includes(delegateConfig.plan.maxOutputTokens) ? delegateConfig.plan.maxOutputTokens : 4096, reasoningEffort: delegateConfig.plan.reasoningEffort })
      : async () => ({ kind: 'gpt_advice', state: 'BLOCKED', reason: 'USE_MODEL_CHECK_FOR_TEXT_STAGE', modelPlan: delegateConfig.plan })
  core.delegate = (who, args) => {
    if (args.executionPackageId) {
      const config = configureDelegate({ store, now, executionPackageId: args.executionPackageId })
      return createDelegate({ store, now, ...config, collectContext: createDelegateContext({ controlRoot, repoRoot, evidence, store,
        principal: who.principal, sourceRequestId: args.sourceCommandId || null }) })(who, args)
    }
    return delegateHandler(who, { ...args, requestId: args.requestId || process.env.VUDA_DELEGATE_APPROVED_REQUEST_ID })
  }
}
const reportError = error => ({ error: error.code || 'REQUEST_FAILED' })
const planEvidenceMatches = plan => Array.isArray(plan?.evidence) && plan.evidence.length > 0 && plan.evidence.every(e => {
  try {
    if (!['repo', 'control'].includes(e.source) || !/^[a-f0-9]{64}$/.test(e.sha256 || '') || typeof e.ref !== 'string' || e.ref.split('/').includes('..') ||
        !/^(?:apps|packages|docs|scripts|verification|goals)\/[a-zA-Z0-9_./-]+$/.test(e.ref) || /(?:^|\/)\.env/.test(e.ref)) return false
    const root = fs.realpathSync(e.source === 'control' ? controlRoot : repoRoot)
    let file = root
    for (const segment of e.ref.split('/')) { file = path.join(file, segment); if (fs.lstatSync(file).isSymbolicLink()) return false }
    return fs.statSync(file).isFile() && fs.statSync(file).size <= 2e6 && createHash('sha256').update(fs.readFileSync(file)).digest('hex') === e.sha256
  } catch { return false }
})
let inspectedLead = null
const inspectTask = (task, { snapshot, packageId, candidatePlan } = {}) => {
    if (!inspectedLead || inspectedLead.at !== snapshot?.at) inspectedLead = { at: snapshot?.at, lead: core.inspectLead() }
    const lead = inspectedLead.lead
    if (!lead || !task.ownerAgentAllowed || !task.processLive || task.owner !== lead.owner || task.session !== lead.session || !task.worktree) return { verified: false, workspaceVerified: false }
    const real = fs.realpathSync(task.worktree)
    const plan = candidatePlan || store.read().workPackages?.find(p => p.id === packageId && p.principal === principal)?.executionPlans?.[task.id]
    const { digest, ...unsigned } = plan || {}
    const evidenceVerified = planEvidenceMatches(plan)
    const top = execFileSync('git', ['--no-optional-locks', '-C', real, 'rev-parse', '--show-toplevel'], { encoding: 'utf8', timeout: 5000, windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] }).trim()
    return { ...lead, verified: true, planEvidenceVerified: evidenceVerified,
      remainingScopeVerified: plan?.state === 'CANON_REVIEWED' && plan.taskContract === task.contract && plan.head === snapshot?.head && digest === hash(unsigned) && evidenceVerified && planFilesAllowed(task, plan),
      workspaceVerified: !executionConflict(task, plan, snapshot, store.read().commands) && task.registeredWorkspaces?.some(w => path.resolve(w).toLowerCase() === path.resolve(real).toLowerCase()) &&
        fs.statSync(real).isDirectory() && path.resolve(real).toLowerCase() === path.resolve(task.worktree).toLowerCase() && path.resolve(top).toLowerCase() === path.resolve(real).toLowerCase() }
  }
const packages = core && createWorkPackages({ store, evidence, now, core, nextActionPlanner, inspectTask,
  inspectLead: () => { const lead = core.inspectLead(); if (!lead) throw Object.assign(new Error(), { code: 'LEAD_TARGET_NOT_CONFIGURED' }); return lead },
  followup: createFollowupPlanner({ store, evidence, controlRoot, repoRoot, now }) })
if (core) core.workPackage = async (who, { action = 'run', ...args }) => {
  if (!['open', 'get', 'run', 'propose', 'decide', 'stop', 'proposeExecution', 'decideExecution', 'reviewPlan', 'reviewOrganization'].includes(action)) throw Object.assign(new Error(), { code: 'PACKAGE_ACTION_INVALID' })
  const result = await packages[action](who, action === 'get' ? args.id : args)
  return action === 'open' ? packages.run(who, { id: result.id }) : result
}
try {
  if (mode === 'collect-receipt') {
    if (readOnlyReceipt) {
      if (!transport) throw Object.assign(new Error(), { code: 'EXECUTOR_UNAVAILABLE' })
      const observation = await transport.observe(receiptCommand(importedReceipt))
      const integrityAfter = receiptIntegrity({ file: words[0], codeHome: targetConfig.codeHome, stateDirectory })
      const unchanged = JSON.stringify(integrityBefore) === JSON.stringify(integrityAfter)
      console.log(JSON.stringify({ kind: 'lead_collection_inspection', readOnly: true,
        requestId: importedReceipt.requestId, observation, integrity: { unchanged, before: integrityBefore, after: integrityAfter } }))
      if (!unchanged) process.exitCode = 1
    } else {
      core.trackReceipt(actor, importedReceipt)
      await core.poll(actor, { commandId: importedReceipt.requestId })
      console.log(render({ kind: 'lead_collection', command: core.command(actor, importedReceipt.requestId) }))
    }
  }
  else if (mode === 'package') console.log(JSON.stringify(await core.workPackage(actor, JSON.parse(fs.readFileSync(0, 'utf8')))))
  else if (mode === 'operate') {
    const flags = words.slice(1)
    if (!words[0] || flags.some(f => !['--once', '--observe'].includes(f)) || new Set(flags).size !== flags.length) throw Object.assign(new Error(), { code: 'RUNTIME_ARGUMENTS_INVALID' })
    const controller = new AbortController()
    const stop = () => controller.abort()
    process.once('SIGINT', stop); process.once('SIGTERM', stop)
    try { console.log(JSON.stringify(await runPackageRuntime({ packages, store, directory: stateDirectory, actor, id: words[0], now,
      once: flags.includes('--once'), observeOnly: flags.includes('--observe'), signal: controller.signal, onReport: r => console.log(render(r)) }))) }
    finally { process.removeListener('SIGINT', stop); process.removeListener('SIGTERM', stop) }
  }
  else if (mode === 'followup') {
    if (words.length !== 1) throw Object.assign(new Error(), { code: 'FOLLOWUP_ARGUMENTS_INVALID' })
    console.log(JSON.stringify(await createFollowupPlanner({ store, evidence, controlRoot, repoRoot, now })(actor, { requestId: words[0] })))
  }
  else if (mode === 'advice-inspect') {
    if (words.length !== 1) throw Object.assign(new Error(), { code: 'ADVICE_ARGUMENTS_INVALID' })
    console.log(JSON.stringify(readAdviceDiagnostic({ store, actor, requestId: words[0], now })))
  }
  else if (mode === 'model-check') console.log(render(await createModelCheck({ store, now, ...delegateConfig })(actor,
    { requestId: words[0], preview: words.includes('--preview') })))
  else if (mode === 'delegate') console.log(render(await core.delegate(actor, words.length
    ? { taskId: words[0], text: words.slice(1).filter(w => w !== '--preview').join(' '), preview: words.includes('--preview') }
    : JSON.parse(fs.readFileSync(0, 'utf8')))))
  else if (mode === 'advise') console.log(render(await core.advise(actor, words.length
    ? { taskId: words[0], text: words.slice(1).filter(w => w !== '--preview').join(' '), preview: words.includes('--preview') }
    : JSON.parse(fs.readFileSync(0, 'utf8')))))
  else if (mode === 'handoff') console.log(render(await core.prepareTaskHandoff(actor, JSON.parse(fs.readFileSync(0, 'utf8')))))
  else if (mode === 'lead-bind') {
    const { findAgentPid } = await import('../../agents/scripts/lock.mjs')
    const self = createBinding({ ...bindingOptions, callerThread: process.env.CODEX_THREAD_ID, callerPid: findAgentPid('codex') })
    console.log(JSON.stringify(self.register({ ownerId: words[0], codeHome: process.env.VUDA_CODEX_HOME || process.env.CODEX_HOME })))
  }
  else if (mode === 'lead-unbind') console.log(JSON.stringify(binding.revoke()))
  else if (mode === 'ask') console.log(render(await handleInput(core, actor, words.join(' '))))
  else if (mode === 'poll') console.log(render(await core.poll(actor)))
  else if (mode === 'chat') {
    console.log('VUDA · 로컬 대화. /poll 알림 · /command ID · /decide JSON · /exit 종료')
    const input = createInterface({ input: process.stdin, output: process.stdout, terminal: process.stdin.isTTY })
    let busy = false
    const timer = setInterval(async () => {
      if (busy || !activeStore) return
      busy = true
      try {
        for (const item of await core.poll(actor)) {
          console.log(`\nVUDA → ${render([item])}`)
          core.acknowledgeNotice(actor, item.id)
        }
        for (const item of store.read().workPackages?.filter(p => p.principal === principal && p.state !== 'STOPPED') || []) {
          if (item.runtime?.kind === 'LOCAL_STANDALONE' && item.runtime.state === 'RUNNING') continue
          const signature = p => JSON.stringify([p.state, p.portfolio.map(t => [t.taskId, t.state, t.reasons, t.evidence]), p.delegation?.status])
          const before = signature(item)
          const result = await packages.run(actor, { id: item.id, requestEvidence: item.delegation?.status === 'ACTIVE', collect: false })
          if (before !== signature(result)) console.log(`\nVUDA → ${render(result)}`)
        }
      } catch (error) { console.error(JSON.stringify(reportError(error))) }
      finally { busy = false }
    }, 15000)
    try {
      for await (const line of input) {
        if (line.trim() === '/exit') break
        if (!line.trim()) continue
        try { console.log(render(await handleInput(core, actor, line))) } catch (error) { console.error(JSON.stringify(reportError(error))) }
      }
    } finally { clearInterval(timer); input.close() }
  } else if (mode === 'telegram') {
    const adapter = createTelegram({ core, store, config: { token: process.env.TELEGRAM_BOT_TOKEN,
      userId: process.env.VUDA_TELEGRAM_USER_ID, chatId: process.env.VUDA_TELEGRAM_CHAT_ID,
      principal: process.env.VUDA_TELEGRAM_PRINCIPAL === principal ? principal : null } })
    for (;;) await adapter.tick()
  } else if (mode === 'mcp') {
    const input = createInterface({ input: process.stdin })
    const remoteActor = { principal, role: 'operator', channel: 'mcp' }
    for await (const line of input) {
      let request
      try {
        if (line.length > 16384) throw new Error('too large')
        request = JSON.parse(line)
        if (request.id === undefined) continue
        const result = await handleMcp(core, remoteActor, request)
        console.log(JSON.stringify({ jsonrpc: '2.0', id: request.id, result }))
      } catch (error) {
        console.log(JSON.stringify({ jsonrpc: '2.0', id: request?.id ?? null, error: { code: -32603, message: error.code || 'INVALID_REQUEST' } }))
      }
    }
  } else throw Object.assign(new Error(), { code: 'UNKNOWN_MODE' })
} catch (error) {
  console.error(JSON.stringify(reportError(error)))
  process.exitCode = 1
} finally { transport?.close() }
