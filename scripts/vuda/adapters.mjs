// scripts/vuda/adapters.mjs
import { failure } from './store.mjs'

export async function handleInput(core, actor, input) {
  if (input.startsWith('/package ') && core.workPackage) return core.workPackage(actor, JSON.parse(input.slice(9)))
  const delegate = /^(?:\/delegate|대리판단)\s+(T-\d+)\s+([\s\S]+)$/i.exec(input.trim())
  if (delegate && core.delegate) return core.delegate(actor, { taskId: delegate[1].toUpperCase(), text: delegate[2] })
  const gpt = /^\/gpt\s+(T-\d+)\s+([\s\S]+)$/i.exec(input.trim()) || /^(?:GPT|지피티)(?:에게|에)?\s+(T-\d+)\s+([\s\S]+)$/i.exec(input.trim())
  if (gpt && core.advise) return core.advise(actor, { taskId: gpt[1].toUpperCase(), text: gpt[2] })
  const decide = async args => {
    const command = await core.decide(actor, args)
    return ['lead_status', 'task_handoff'].includes(command.intent) && command.state === 'QUEUED' ? core.dispatch(actor, command.id) : command
  }
  if (input.startsWith('/decide ')) return decide(JSON.parse(input.slice(8)))
  if (input.startsWith('/command ')) return core.command(actor, input.slice(9).trim())
  if (input === '/poll') return core.poll(actor)
  const decision = /^([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})\s+(승인|거절|보류)(?:해|합니다)?[.!]?$/i.exec(input.trim())
  if (decision) {
    const command = core.command(actor, decision[1])
    return decide({ commandId: command.id, approvalId: command.approval?.id, digest: command.approval?.digest,
      decision: { 승인: 'approve', 거절: 'reject', 보류: 'hold' }[decision[2]] })
  }
  if (/^(?:승인|거절|보류)(?:해|합니다)?[.!]?$/.test(input.trim())) return { kind: 'question', text: '표시된 승인 요청의 지시 ID와 결정을 함께 입력해 주세요. 예: <지시 ID> 보류' }
  const result = await core.receive(actor, { text: input })
  if (result.command?.state === 'QUEUED') result.command = await core.dispatch(actor, result.command.id)
  return result
}

export function render(result) {
  if (result.kind === 'next_action_plan') return [
    `후속 업무 판단 ${result.state} · 읽기 전용 준비 (메시지·제품 실행 없음)`,
    ...(result.reason ? [`차단 ${result.reason}`] : [
      `관측 ${result.observedAt} · Git ${result.head} · Root ${result.rootConnection}`,
      `수신 결과 후속 처리: ${result.source.nextAction} · 원래 판정 ${result.source.validation || '해당 없음'} 유지`,
      ...result.ready.map(t => `${t.taskId} · ${t.owner} · ${t.blockers.join(', ') || '기존 위임 경로 재검증 후 인계 준비 가능'}`),
      ...(result.candidate ? [`WP 후보 ${result.candidate.goalId}: ${result.candidate.purpose}`,
        '기존 구현 재사용·수용 근거 공백 확인 후보이며 새 코드 결함·신규 TASK·실행 승인이 아닙니다.',
        `정확한 공식 결정: ${result.approvalNeeded.join(' / ')}`] : []),
      ...(result.selected ? [`공식 후속 지시 준비: ${JSON.stringify(result.selected.dispatchPreparation)}`] : []),
      'Root 연결·전송 위임이 없어도 A(정본 분석·준비)는 계속합니다. B(전달·실행)는 기존 유효 위임을 다시 검사하고, C(DB/Auth·실환경 QA·권리·배포 등)는 별도 승인을 유지합니다.',
    ]),
  ].join('\n')
  if (result.kind === 'work_package') return [
    `목표 패키지 ${result.id} · ${result.state}: ${result.goal}`,
    ...result.portfolio.map(t => `${t.taskId} · ${t.canonicalStatus || 'UNKNOWN'} · ${t.state} · ${t.reasons.join(', ') || t.nextAction}`),
    `GPT/후속 계획: ${result.advice?.state || 'UNKNOWN'} · GPT ACTION_QUALITY ${result.advice?.modelActionQuality || 'UNKNOWN'}`,
    `읽기 위임 ${result.delegation?.status || 'NOT_GRANTED'} · 실행 위임 ${result.executionDelegation?.status || 'NOT_GRANTED'} · 제품 수용 ${result.report?.productAcceptance || 'NOT_GRANTED'}`,
    ...(result.nextAction ? [`미완료 목표 후속 준비: ${result.nextAction.state} · ${result.nextAction.candidate?.goalId || result.nextAction.selected?.taskId || result.nextAction.reason || 'UNKNOWN'}`] : []),
    '조회·ACK·답변·실제 착수·제품 수용은 별도 기록합니다. 자동 운영에는 실행 중인 chat 또는 operate 프로세스가 필요하며 PC 재부팅 자동 시작은 설정하지 않았습니다.',
  ].join('\n')
  if (Array.isArray(result)) return result.map(n => {
    if (!n.context?.nextAction) return `${n.type}: ${n.text}\n${JSON.stringify(n.context)}`
    const { nextAction, ...context } = n.context
    return `${n.type}: ${n.text}\n${JSON.stringify(context)}\n${render({ kind: 'next_action_plan', ...nextAction })}`
  }).join('\n') || '새 알림이 없습니다.'
  if (result.kind === 'gpt_advice') return [
    `GPT 자문 ${result.requestId} · ${result.state}${result.reason ? ` · ${result.reason}` : ''}`,
    ...(result.context ? [`${result.context.task.id} ${result.context.task.status} · Git ${result.context.head}`,
      result.context.qa ? `과거 QA 실패 ${result.context.qa.ref} · SHA-256 ${result.context.qa.sha256} · 원문 해시 일치` : 'QA 실패 원문: 없음/UNKNOWN'] : []),
    ...(result.modelPlan ? [`모델·단계·비용 계획: ${JSON.stringify(result.modelPlan)}`] : []),
    ...(result.delegateReview ? [`사용자 대리 판단 검토: ${JSON.stringify(result.delegateReview)}`] : []),
    ...(result.modelJudgment ? [`모델 판단(승인·수용 아님): ${JSON.stringify(result.modelJudgment)}`,
      `계약·권한 판정: ${JSON.stringify(result.policy)}`, `Lead 전달 초안(미전송): ${JSON.stringify(result.leadInstructionDraft)}`] : []),
    '추가 세션 전송·작업 실행·승인 생성: 없음. ChatGPT 웹 세션과 별개의 API 자문입니다.',
  ].join('\n')
  if (result.kind === 'lead_request') return [
    `읽기 전용 Lead 상태 질의 계획 · Request ID ${result.command.requestId}`,
    `상태 ${result.command.state} · 전송 시도 ${result.command.sendAttempts}회${result.duplicate ? ' · 기존 요청 재사용' : ''}`,
    `대상 ${result.command.approval.target} · owner ${result.command.approval.owner}`,
    `승인 범위 ${result.command.approval.scope} · 만료 ${result.command.approval.expires}`,
    `승인 ID ${result.command.approval.id} · digest ${result.command.approval.digest}`,
    '예상 동작: 결속 재검증 → 1회 공식 CLI 전달 → 실제 수신·ACK·RESULT 수집 → VFC/Git 대조 → 사용자 보고',
    '새 메시지는 명시 승인 전에는 보내지 않습니다. 과거 ACK 승인은 재사용하지 않습니다.',
    '전달할 정확한 메시지:', result.preview,
  ].join('\n')
  if (result.kind === 'connection_status') return [
    `Codex Lead ${result.lead}`,
    `마지막 사용자 수용 ACK: ${result.ack.requestId} · ${result.ack.state} (과거 검증 기록)`,
    `근거: turn ${result.ack.turnId} · 수신 ${result.ack.receivedItem} → assistant ${result.ack.assistantItem}`,
    `순서 ${result.ack.receivedOrdinal} → ${result.ack.assistantOrdinal} · Request ID·Lead UUID 일치 · 파일 불변 검증 수용`,
    `현재 VFC 조회 ${result.observedAt} · ${result.live.bindings.map(b => `${b.owner} PID ${b.pid}: ${b.processLive ? '생존 확인' : '생존 미확인'}`).join(', ') || '해당 UUID 결속 미확인'}`,
    '현재 세션 활성·작업 실행: 미검증. 과거 ACK는 실시간 상태나 실행 승인이 아닙니다.',
    '공식 API 실시간 연결: 미검증 · 마지막 socket 오류 10061은 기록된 BLOCKED',
    '운영용 자동 기록·일반 업무 실행: 미수용. 새 전송·실행은 별도 승인 필요',
    `Git ${result.head} · 근거: ${result.sources.join(', ')}`,
    '읽기 전용 대화: 보호된 원본 ACK·Codex DB 재조회 및 VUDA 상태 기록 없음.',
  ].join('\n')
  if (result.kind === 'action_plan') return [
    `${result.task} ${result.taskState} · 실행 전 계획 (지시 생성·전송·실행 없음)`,
    `대상 ${result.target.owner} · ${result.target.agent || '미확인'} · ${result.target.session || '세션 미결속'}`,
    `VFC 계약 ${result.contract} · Git ${result.head}`,
    `차단: ${result.blockers.join(', ') || '현재 조회에서 확인된 차단 없음'}`,
    `필요 승인: ${result.approval.join(' / ')}`,
    ...result.steps.map((step, index) => `${index + 1}. ${step}`),
    `다음 행동: ${result.nextAction}`, `근거: ${result.sources.join(', ')}`,
  ].join('\n')
  if (result.kind === 'answer') {
    const { facts } = result
    return [`확인 시각 ${facts.at} · Git ${facts.head}`, `정책 ${facts.policy} · 대상 ${facts.totalMatched}건 (최대 20건 표시)`,
      ...facts.tasks.map(t => `${t.id} ${t.status} · ${t.title}\n  ACK ${t.ack ? '기록 있음' : '미확인'} · 실행 ${t.started ? 'VFC 시작·프로세스 생존 확인' : '미확인'} · 통합 ${t.integrated ? t.commit : '미확인'}`),
      ...(facts.today ? ['오늘 Git main 이력(한국 시간):', ...facts.today.map(c => `${c.commit} ${c.subject}`)] : []),
      ...(result.command ? [`지시 ${result.command.id} · ${result.command.state} · ${result.command.reason || result.command.result || '실행 증거 대기'}`] : []),
      ...(result.command?.ackState ? [`공식 ACK ${result.command.ackState} · 수신·응답·TASK 착수와 별도 판정`] : []),
      ...(result.command?.validation ? [`전달 ${result.command.transportState} · 검증 ${result.command.validation.state} · 결함 ${result.command.validation.defects.join(', ') || '없음'}`] : []),
      ...(result.command?.response ? [`실제 Lead 보고: ${result.command.response.summary}`,
        ...(result.command.verifiedFacts || []).map(f => `${f.task}: Lead ${f.status} / VFC ${f.authorityStatus || '미확인'} · ${f.verified ? '일치 검증' : '미검증·불일치'}`),
        `Lead가 명시한 미확인: ${(result.command.response.unknown || []).join(' ')}`] : []),
      ...(result.inference?.length ? [`API 해석(추론): ${result.inference.join(' ')}`] : []),
      ...(result.api?.state === 'BLOCKED' ? [`API BLOCKED: ${result.api.reason} · 실제 상태 조회는 계속 사용할 수 있습니다.`] : []),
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
