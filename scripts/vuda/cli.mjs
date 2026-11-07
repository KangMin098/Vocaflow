// scripts/vuda/cli.mjs
import path from 'node:path'
import fs from 'node:fs'
import os from 'node:os'
import { fileURLToPath } from 'node:url'
import { createInterface } from 'node:readline'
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
import { createFollowupPlanner } from './followup.mjs'
import { createWorkPackages } from './work-package.mjs'

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const controlRoot = process.env.VUDA_CONTROL_ROOT || 'D:/workspace/Vocaflow-AI-Control'
const now = () => new Date().toISOString()
const [mode = 'chat', ...words] = process.argv.slice(2)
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
  readOnlyConversation: createReadOnlyConversation({ repoRoot, evidence }) })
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
  core.delegate = (who, args) => delegateHandler(who, { ...args, requestId: args.requestId || process.env.VUDA_DELEGATE_APPROVED_REQUEST_ID })
}
const reportError = error => ({ error: error.code || 'REQUEST_FAILED' })
const packages = core && createWorkPackages({ store, evidence, now, core,
  inspectLead: () => { const lead = core.inspectLead(); if (!lead) throw Object.assign(new Error(), { code: 'LEAD_TARGET_NOT_CONFIGURED' }); return lead },
  inspectTask: task => {
    const lead = core.inspectLead()
    if (!lead || !task.ownerAgentAllowed || !task.processLive || task.owner !== lead.owner || task.session !== lead.session || !task.worktree) return { verified: false, workspaceVerified: false }
    const real = fs.realpathSync(task.worktree)
    return { ...lead, verified: true, remainingScopeVerified: false,
      workspaceVerified: task.registeredWorkspaces?.some(w => path.resolve(w).toLowerCase() === path.resolve(real).toLowerCase()) &&
        fs.statSync(real).isDirectory() && path.resolve(real).toLowerCase() === path.resolve(task.worktree).toLowerCase() }
  },
  followup: createFollowupPlanner({ store, evidence, controlRoot, repoRoot, now }) })
if (core) core.workPackage = async (who, { action = 'run', ...args }) => {
  if (!['open', 'get', 'run', 'propose', 'decide', 'stop'].includes(action)) throw Object.assign(new Error(), { code: 'PACKAGE_ACTION_INVALID' })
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
