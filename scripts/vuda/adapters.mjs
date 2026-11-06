// scripts/vuda/adapters.mjs
import { failure } from './store.mjs'

export async function handleInput(core, actor, input) {
  if (input.startsWith('/decide ')) return core.decide(actor, JSON.parse(input.slice(8)))
  if (input.startsWith('/command ')) return core.command(actor, input.slice(9).trim())
  if (input === '/poll') return core.poll(actor)
  const result = await core.receive(actor, { text: input })
  if (result.command?.state === 'QUEUED') result.command = await core.dispatch(actor, result.command.id)
  return result
}

export function render(result) {
  if (Array.isArray(result)) return result.map(n => `${n.type}: ${n.text}\n${JSON.stringify(n.context)}`).join('\n') || '새 알림이 없습니다.'
  if (result.kind === 'answer') {
    const { facts } = result
    return [`확인 시각 ${facts.at} · Git ${facts.head}`, `정책 ${facts.policy} · 대상 ${facts.totalMatched}건 (최대 20건 표시)`,
      ...facts.tasks.map(t => `${t.id} ${t.status} · ${t.title}\n  ACK ${t.ack ? '기록 있음' : '미확인'} · 실행 ${t.started ? 'VFC 시작·프로세스 생존 확인' : '미확인'} · 통합 ${t.integrated ? t.commit : '미확인'}`),
      ...(facts.today ? ['오늘 Git main 이력(한국 시간):', ...facts.today.map(c => `${c.commit} ${c.subject}`)] : []),
      `근거: ${result.sources.join(', ')}`, `미확인: ${result.unknown.join(' ')}`].join('\n')
  }
  return JSON.stringify(result, null, 2)
}

/** Numeric Telegram identity and private-chat ID are BOTH pinned by the local operator. */
export function telegramActor(message, config) {
  if (!/^\d+$/.test(config.userId || '') || !/^\d+$/.test(config.chatId || '') ||
      message?.chat?.type !== 'private' || String(message.from?.id) !== config.userId || String(message.chat?.id) !== config.chatId || message.from?.is_bot) throw failure('TELEGRAM_UNAUTHORIZED')
  return { principal: config.principal, channel: 'telegram', role: 'approver' }
}

export function createTelegram({ core, store, config, fetcher = fetch }) {
  if (!config.token || !config.principal || !/^\d+$/.test(config.userId || '') || !/^\d+$/.test(config.chatId || '')) throw failure('TELEGRAM_NOT_CONFIGURED')
  const call = async (method, body) => {
    let response
    try { response = await fetcher(`https://api.telegram.org/bot${config.token}/${method}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(35000) }) }
    catch { throw failure('TELEGRAM_UNAVAILABLE') }
    if (!response.ok) throw failure('TELEGRAM_UNAVAILABLE')
    const data = await response.json()
    if (!data.ok) throw failure('TELEGRAM_REJECTED')
    return data.result
  }
  const send = text => call('sendMessage', { chat_id: config.chatId, text: text.slice(0, 4000), protect_content: true })
  return {
    async tick() {
      const offset = store.read().telegramOffset || 0
      const updates = await call('getUpdates', { offset, timeout: 20, allowed_updates: ['message'] })
      for (const update of updates) {
        let actor
        try { actor = telegramActor(update.message, config) } catch { /* never reply to unauthorized senders */ }
        if (actor && typeof update.message.text === 'string') {
          const input = update.message.text
          // Persist receive identity before sending output; replay returns the same command/result.
          let result
          try {
            if (input.startsWith('/')) result = await handleInput(core, actor, input)
            else {
              result = await core.receive(actor, { text: input, requestId: `telegram:${update.update_id}` })
              if (result.command?.state === 'QUEUED') result.command = await core.dispatch(actor, result.command.id)
            }
          } catch (error) { result = { error: error.code || 'REQUEST_FAILED' } }
          // Remote output excludes task titles, paths, session identifiers and freeform evidence.
          if (result.kind === 'answer') {
            result.facts.tasks = result.facts.tasks.map(t => ({ id: t.id, status: t.status, integrated: t.integrated }))
            if (result.facts.today) result.facts.today = result.facts.today.map(c => ({ commit: c.commit }))
          }
          await send(JSON.stringify(result))
        }
        store.update(state => { state.telegramOffset = update.update_id + 1 })
      }
      const actor = { principal: config.principal, channel: 'telegram', role: 'approver' }
      for (const item of await core.poll(actor)) {
        await send(`${item.type}: ${item.text}\n${JSON.stringify(item.context)}`)
        core.acknowledgeNotice(actor, item.id)
      }
    },
  }
}

export const mcpTools = [
  { name: 'vuda_ask', description: 'Read VFC/Git evidence or submit a scoped existing-task instruction. Does not grant execution permissions.', inputSchema: { type: 'object', properties: { text: { type: 'string', maxLength: 8000 }, task: { type: 'string' }, requestId: { type: 'string' } }, required: ['text', 'requestId'], additionalProperties: false } },
  { name: 'vuda_command', description: 'Read one instruction and its evidence-bound state.', inputSchema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'], additionalProperties: false }, annotations: { readOnlyHint: true } },
  { name: 'vuda_notifications', description: 'Read pending reports and questions.', inputSchema: { type: 'object', properties: {}, additionalProperties: false }, annotations: { readOnlyHint: true } },
]

/** Local stdio MCP only. ChatGPT remote plugin activation requires separate authorized hosting/auth. */
export async function handleMcp(core, actor, request) {
  if (!request || request.jsonrpc !== '2.0') throw failure('INVALID_RPC')
  if (request.method === 'initialize') return { protocolVersion: '2024-11-05', capabilities: { tools: {} }, serverInfo: { name: 'vocaflow-vuda', version: '0.1.0' } }
  if (request.method === 'ping') return {}
  if (request.method === 'tools/list') return { tools: mcpTools }
  if (request.method === 'tools/call') {
    const args = request.params?.arguments || {}
    let result
    if (request.params.name === 'vuda_ask') {
      if (typeof args.requestId !== 'string' || !args.requestId) throw failure('REQUEST_ID_REQUIRED')
      result = await core.receive(actor, { text: args.text, context: { task: args.task || null }, requestId: args.requestId })
      if (result.command?.state === 'QUEUED') result.command = await core.dispatch(actor, result.command.id)
    } else if (request.params.name === 'vuda_command') result = core.command(actor, args.id)
    else if (request.params.name === 'vuda_notifications') result = await core.poll(actor)
    else throw failure('UNKNOWN_TOOL')
    return { content: [{ type: 'text', text: JSON.stringify(result) }] }
  }
  throw failure('METHOD_NOT_FOUND')
}
