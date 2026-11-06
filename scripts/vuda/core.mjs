// scripts/vuda/core.mjs
import { randomUUID } from 'node:crypto'
import { hash } from './evidence.mjs'
import { failure } from './store.mjs'

const sensitive = /sk-[\w-]{12,}|gh[pousr]_[\w]{12,}|\beyJ[\w-]+\.[\w-]+\.[\w-]+|(?:postgres(?:ql)?|mysql):\/\/|(?:api[_ -]?key|password|secret|token)\s*[:=]\s*\S+/i
const dangerous = /\b(?:DB|SQL|DROP|TRUNCATE|DELETE|Auth)\b|데이터.*삭제|마이그레이션|권한|보안|인증|배포|공개|유료|결제|권리|HOLD/i
const goalChange = /목표.*변경|교육.*철학|사업.*방향|고위험.*예외/
const terminal = new Set(['COMPLETED', 'CANCELLED', 'FAILED'])
const intents = ['analyze', 'prioritize', 'pause', 'resume', 'next', 'review']

export function classify(text) {
  if (goalChange.test(text)) return { kind: 'decision', reason: 'PRODUCT_DECISION' }
  // A risky question remains read-only; an approval word never grants execution authority.
  if (/[?？]$|알려|왜|어디까지|상태|상황|이유|결과|근거/.test(text) && !/진행해|실행해|변경해|삭제해/.test(text)) return { kind: 'question' }
  if (dangerous.test(text)) return { kind: 'approval', reason: 'PROTECTED_ACTION' }
  if (/다음|READY/.test(text)) return { kind: 'command', intent: 'next' }
  if (/중단|보류|멈춰/.test(text)) return { kind: 'command', intent: 'pause' }
  if (/재개|이어.*진행/.test(text)) return { kind: 'command', intent: 'resume' }
  if (/우선|최우선/.test(text)) return { kind: 'command', intent: 'prioritize' }
  if (/재검토|다시.*검토/.test(text)) return { kind: 'command', intent: 'review' }
  if (/분석|수정.*진행/.test(text)) return { kind: 'command', intent: 'analyze' }
  return { kind: 'clarify', reason: 'INTENT_UNCONFIRMED' }
}

export function createCore({ store, evidence, now, transport = null, interpreter = null }) {
  const authenticate = actor => {
    if (!actor?.principal || !['local', 'telegram', 'mcp'].includes(actor.channel) || !['operator', 'approver'].includes(actor.role)) throw failure('UNAUTHENTICATED')
  }
  const notice = (state, principal, type, text, context) => {
    const key = hash([principal, type, text, context])
    if (!state.notices.some(n => n.key === key)) state.notices.push({ id: randomUUID(), key, principal, type, text, context, at: now(), seen: [] })
  }
  const view = command => ({ id: command.id, task: command.task, intent: command.intent, state: command.state, reason: command.reason,
    contract: command.contract, approval: command.approval, history: command.history, result: command.result })
  const step = (command, state, detail = {}) => {
    command.state = state
    Object.assign(command, detail)
    command.history.push({ state, at: now() })
  }
  const core = {
    async receive(actor, { text, context = {}, requestId = randomUUID() }) {
      authenticate(actor)
      if (typeof text !== 'string' || !text.trim() || text.length > 8000 || sensitive.test(text)) throw failure('INVALID_OR_SENSITIVE_INPUT')
      if (typeof requestId !== 'string' || requestId.length > 160) throw failure('INVALID_REQUEST_ID')
      const existing = store.read().messages.find(m => m.principal === actor.principal && m.requestId === requestId)
      if (existing) {
        if (existing.inputHash !== hash([text, context])) throw failure('REQUEST_ID_CONFLICT')
        return existing.answer
      }
      const snapshot = await evidence()
      let parsed = classify(text.trim())
      if (parsed.kind === 'clarify' && interpreter) {
        const result = await interpreter({ text, snapshot, principal: actor.principal })
        // Model interpretation can propose a target/intent, never approve or send freeform commands.
        if (intents.includes(result?.intent) && /^T-\d+$/.test(result.task || '') &&
            (text.includes(result.task) || context.task === result.task)) parsed = { kind: 'command', intent: result.intent, task: result.task }
      }
      const historyTask = store.read().messages.filter(m => m.principal === actor.principal).at(-1)?.context?.task
      const taskId = /\bT-\d+\b/.exec(text)?.[0] || context.task || parsed.task || historyTask
      let answer
      if (parsed.kind === 'question') {
        const tasks = taskId ? snapshot.tasks.filter(t => t.id === taskId) : snapshot.tasks.filter(t => !terminal.has(t.status))
        answer = { kind: 'answer', facts: { at: snapshot.at, head: snapshot.head, policy: snapshot.policy,
          totalMatched: tasks.length, tasks: tasks.slice(0, 20), ...(/오늘.*(?:main|통합)/i.test(text) ? { today: snapshot.today || [] } : {}) }, sources: snapshot.sources, inference: [], unknown: snapshot.unknown }
      } else if (parsed.kind === 'clarify' || !taskId) {
        answer = { kind: 'question', reason: 'EXACT_TASK_REQUIRED', text: '대상 TASK ID와 원하는 행동을 알려 주세요. 예: T-0123 원인을 분석해.', context: { task: taskId || null } }
      } else {
        const task = snapshot.tasks.find(t => t.id === taskId)
        if (!task) throw failure('TASK_NOT_FOUND')
        // Contract/intent dedupe is shared by every channel, independent of delivery request IDs.
        answer = store.update(state => {
          const key = hash([actor.principal, taskId, task.contract, parsed.intent || parsed.kind])
          const prior = state.commands.find(c => c.key === key)
          if (prior) return { kind: 'command', duplicate: true, command: view(prior) }
          const command = { id: randomUUID(), key, principal: actor.principal, task: taskId, contract: task.contract,
            intent: parsed.intent || parsed.kind, state: 'RECEIVED', history: [{ state: 'RECEIVED', at: now() }], target: task.session }
          state.commands.push(command)
          if (terminal.has(task.status)) step(command, 'BLOCKED', { reason: 'TASK_TERMINAL' })
          else if (parsed.kind === 'decision' || parsed.kind === 'approval' || task.approvalRequired) {
            const approval = { id: randomUUID(), task: taskId, contract: task.contract, action: command.intent, risk: parsed.reason || 'TASK_APPROVAL',
              scope: '이 요청의 검토만 승인합니다. DB·권한·배포 적용은 기존 공식 승인 게이트에서 별도 처리합니다.',
              expires: new Date(Date.parse(now()) + 30 * 60000).toISOString(), status: 'PENDING' }
            approval.digest = hash(approval)
            step(command, 'AWAITING_APPROVAL', { approval })
          } else {
            step(command, 'VALIDATED')
            const conflicts = state.commands.some(c => c.id !== command.id && c.task === taskId && !['BLOCKED', 'COMPLETED', 'REJECTED'].includes(c.state))
            if (conflicts) step(command, 'BLOCKED', { reason: 'INSTRUCTION_CONFLICT' })
            else step(command, 'QUEUED')
          }
          return { kind: 'command', command: view(command) }
        })
      }
      store.update(state => {
        state.messages.push({ principal: actor.principal, channel: actor.channel, requestId, inputHash: hash([text, context]), context: { task: taskId || null }, answer, at: now() })
        if (answer.kind === 'question') notice(state, actor.principal, 'QUESTION', answer.text, answer.context)
        if (answer.command?.approval) notice(state, actor.principal, 'APPROVAL', '정확한 대상·계약·만료·위험을 확인하고 응답해 주세요.', { command: answer.command.id, approval: answer.command.approval })
      })
      return answer
    },
    async decide(actor, { commandId, approvalId, digest, decision }) {
      authenticate(actor)
      if (actor.role !== 'approver' || !['approve', 'reject', 'hold', 'revise'].includes(decision)) throw failure('APPROVAL_FORBIDDEN')
      const snapshot = await evidence()
      return store.update(state => {
        const command = state.commands.find(c => c.id === commandId && c.principal === actor.principal)
        const approval = command?.approval
        if (!approval || approval.id !== approvalId || approval.digest !== digest) throw failure('APPROVAL_TARGET_MISMATCH')
        if (approval.status !== 'PENDING' || command.state !== 'AWAITING_APPROVAL') throw failure('APPROVAL_ALREADY_DECIDED')
        if (Date.parse(approval.expires) <= Date.parse(now())) throw failure('APPROVAL_EXPIRED')
        if (snapshot.tasks.find(t => t.id === command.task)?.contract !== command.contract) throw failure('CONTRACT_CHANGED')
        approval.status = decision.toUpperCase()
        approval.decidedBy = actor.principal
        step(command, decision === 'reject' ? 'REJECTED' : decision === 'hold' ? 'HELD' : 'BLOCKED',
          { reason: decision === 'approve' ? 'OFFICIAL_APPROVAL_GATE_REQUIRED' : decision === 'revise' ? 'REVISION_REQUIRED' : decision.toUpperCase() })
        notice(state, actor.principal, 'DECISION', `승인 요청 처리: ${decision}`, { command: command.id })
        return view(command)
      })
    },
    async dispatch(actor, commandId) {
      authenticate(actor)
      let snapshot = await evidence()
      const pending = store.read().commands.find(c => c.id === commandId && c.principal === actor.principal)
      const candidate = snapshot.tasks.find(t => t.id === pending?.task)
      if (pending?.state === 'QUEUED' && transport?.probe && candidate) {
        try { await transport.probe(candidate) } catch { /* unavailable executor stays blocked */ }
        snapshot = await evidence()
      }
      const reserved = store.update(state => {
        const command = state.commands.find(c => c.id === commandId && c.principal === actor.principal)
        if (!command) throw failure('COMMAND_NOT_FOUND')
        if (command.state !== 'QUEUED') return null
        const task = snapshot.tasks.find(t => t.id === command.task)
        if (!task || task.contract !== command.contract || task.session !== command.target || terminal.has(task.status) || task.approvalRequired ||
            (command.intent === 'next' && (task.status !== 'READY' || task.dependencies.some(id => snapshot.tasks.find(t => t.id === id)?.status !== 'COMPLETED')))) {
          step(command, 'BLOCKED', { reason: 'AUTHORITY_CHANGED' }); return null
        }
        if (!transport || !transport.verified(task)) {
          step(command, 'BLOCKED', { reason: 'EXECUTOR_CONNECTION_UNVERIFIED' }); return null
        }
        // Durable reservation BEFORE I/O: lost response/restart requires reconciliation, never resend.
        step(command, 'DISPATCHING')
        return { ...command }
      })
      if (reserved) {
        let receipt
        try { receipt = await transport.send(reserved) } catch { receipt = { unknown: true } }
        store.update(state => {
          const command = state.commands.find(c => c.id === commandId)
          if (receipt?.ack === true && receipt.id) step(command, 'ACKED', { receipt: receipt.id })
          else if (receipt?.queued === true && receipt.id) step(command, 'QUEUED_REMOTE', { receipt: receipt.id })
          else step(command, 'UNKNOWN', { reason: 'EXECUTOR_ACK_UNCONFIRMED', receipt: receipt?.id || null })
        })
      }
      return core.command(actor, commandId)
    },
    command(actor, id) {
      authenticate(actor)
      const command = store.read().commands.find(c => c.id === id && c.principal === actor.principal)
      if (!command) throw failure('COMMAND_NOT_FOUND')
      return view(command)
    },
    async poll(actor) {
      authenticate(actor)
      const snapshot = await evidence()
      const observations = new Map()
      if (transport?.observe) {
        for (const command of store.read().commands.filter(c => c.principal === actor.principal && ['DISPATCHING', 'QUEUED_REMOTE', 'ACKED', 'STARTED', 'VERIFIED', 'UNKNOWN'].includes(c.state))) {
          try { observations.set(command.id, await transport.observe(command)) } catch { observations.set(command.id, { state: 'UNKNOWN' }) }
        }
      }
      return store.update(state => {
        for (const command of state.commands.filter(c => c.principal === actor.principal)) {
          const task = snapshot.tasks.find(t => t.id === command.task)
          const observed = observations.get(command.id)
          if (observed && task?.contract === command.contract) {
            const chain = ['QUEUED_REMOTE', 'DELIVERED', 'ACKED', 'STARTED', 'VERIFIED', 'COMPLETED']
            const index = chain.indexOf(observed.state)
            const current = chain.indexOf(command.state)
            const phases = observed.phases || [observed.state]
            const phaseEvidence = chain.slice(2, index + 1).every(phase => phases.includes(phase))
            if (index > current && index > 0 && phaseEvidence && observed.command === command.id && observed.contract === command.contract) {
              // Independent VFC/Git evidence is mandatory for verification and completion.
              if ((index < 3 || task.started || task.status === 'COMPLETED') &&
                  (index < 4 || (task.evidenceCount > 0 && task.commit && observed.commit === task.commit && (index < 5 || (task.status === 'COMPLETED' && task.integrated))))) {
                step(command, observed.state, { result: observed.summary || observed.state })
                notice(state, actor.principal, 'RESULT', `${command.task}: ${observed.state}`, { command: command.id, task: command.task })
              }
            }
          }
          // A task record alone cannot bind an execution result to this particular instruction.
          if (['DISPATCHING', 'ACKED', 'STARTED', 'VERIFIED'].includes(command.state) && (!task || !task.processLive)) {
            step(command, 'UNKNOWN', { reason: 'EXECUTOR_DISCONNECTED' })
          }
        }
        for (const task of snapshot.tasks) {
          const key = `${actor.principal}:${task.id}`
          const previous = state.observed[key]
          const next = hash([task.status, task.commit, task.integrated, task.blocker, task.processLive])
          if (previous && previous !== next && (task.blocker || task.status === 'COMPLETED' || !task.processLive)) {
            notice(state, actor.principal, task.blocker ? 'BLOCKER' : 'REPORT', `${task.id}: ${task.status}${task.integrated ? ' · Git 통합 확인' : ' · 통합 미확인'}`, { task: task.id, contract: task.contract })
          }
          state.observed[key] = next
        }
        return state.notices.filter(n => n.principal === actor.principal && !n.seen.includes(actor.channel))
      })
    },
    acknowledgeNotice(actor, id) {
      authenticate(actor)
      store.update(state => {
        const item = state.notices.find(n => n.id === id && n.principal === actor.principal)
        if (!item) throw failure('NOTICE_NOT_FOUND')
        if (!item.seen.includes(actor.channel)) item.seen.push(actor.channel)
      })
    },
  }
  return core
}
