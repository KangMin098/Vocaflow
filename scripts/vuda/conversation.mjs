// scripts/vuda/conversation.mjs
import fs from 'node:fs'
import path from 'node:path'
import { hash } from './evidence.mjs'
import { failure } from './store.mjs'

/** Accepted repository evidence is historical context, never an execution grant or a fresh ACK lookup. */
export function createReadOnlyConversation({ repoRoot, evidence, nextActionPlanner = null }) {
  return async text => {
    const nextWork = !/\bT-\d+\b/.test(text) && /다음.*(?:업무|작업|행동|단계)|미완료.*목표|진행.*작업.*없|Root.*(?:부재|없|종료)/i.test(text)
    if (nextWork && nextActionPlanner) return nextActionPlanner()
    const connection = /(?:Lead|리드)/i.test(text) && /연결.*상태|ACK|마지막.*응답/i.test(text) && /알려|상태|결과|근거|확인/.test(text) && !/전송|보내/.test(text)
    const planning = /계획만|미리보기|실행.*(?:전|없이)|다음.*행동|필요한?\s*승인|예상.*단계/.test(text)
    if (!connection && !planning) return null
    const snapshot = await evidence()
    if (connection) {
      const file = path.join(repoRoot, 'docs/VUDA.md')
      const document = fs.readFileSync(file, 'utf8')
      const body = /<!-- vuda-accepted-connection:start -->\s*```json\s*([\s\S]*?)\s*```\s*<!-- vuda-accepted-connection:end -->/.exec(document)?.[1]
      let accepted
      try { accepted = JSON.parse(body) } catch { throw failure('ACCEPTED_CONNECTION_EVIDENCE_UNREADABLE') }
      if (accepted.schema !== 1 || accepted.historical !== true || accepted.ack?.state !== 'ACKED' || accepted.ack.filesUnchanged !== true ||
          accepted.ack.source !== 'LOCAL_CODEX_STORE_READ_ONLY' || accepted.ack.cliVersion !== '0.166.0' ||
          !accepted.lead || accepted.ack.lead !== accepted.lead || !accepted.ack.requestId ||
          !accepted.ack.turnId || !accepted.ack.receivedItem || !accepted.ack.assistantItem ||
          !(accepted.ack.receivedOrdinal < accepted.ack.assistantOrdinal)) throw failure('ACCEPTED_CONNECTION_EVIDENCE_INVALID')
      const bound = snapshot.executors?.filter(owner => owner.session === accepted.lead) || []
      return { kind: 'connection_status', readOnly: true, historical: true, observedAt: snapshot.at,
        lead: accepted.lead, ack: accepted.ack, live: { bindings: bound, sessionActivity: 'UNVERIFIED' },
        api: { state: 'UNVERIFIED', lastBlocker: 'SOCKET_CONNECTION_REFUSED_10061' },
        operationalRecording: 'NOT_ACCEPTED', generalExecution: 'NOT_ACCEPTED', executionAuthority: false,
        sources: [...snapshot.sources, 'docs/VUDA.md: user-accepted historical ACK collection'], head: snapshot.head,
        evidenceDigest: hash(accepted), unknown: ['등록 PID 생존은 현재 세션의 활성·대기·실행을 증명하지 않습니다.', '원본 보호 파일·Codex DB를 다시 조회하지 않았습니다.'] }
    }
    const taskId = /\bT-\d+\b/.exec(text)?.[0]
    if (!taskId) return { kind: 'question', readOnly: true, text: '대상 TASK ID를 알려 주세요. 실행 없이 담당자·계약·필요 승인·단계를 보여드립니다.' }
    const task = snapshot.tasks.find(task => task.id === taskId)
    if (!task) throw failure('TASK_NOT_FOUND')
    const unmet = task.dependencies.filter(id => snapshot.tasks.find(other => other.id === id)?.status !== 'COMPLETED')
    const blockers = [!task.session && 'EXECUTOR_UNBOUND', !task.processLive && 'PROCESS_NOT_LIVE',
      ['COMPLETED', 'CANCELLED', 'FAILED'].includes(task.status) && 'TASK_TERMINAL', unmet.length > 0 && 'DEPENDENCIES_UNMET'].filter(Boolean)
    return { kind: 'action_plan', readOnly: true, executionAuthority: false, createdCommand: false, task: task.id,
      taskState: task.status, target: { owner: task.owner, session: task.session, agent: task.agent, processLive: task.processLive },
      contract: task.contract, head: snapshot.head, unmetDependencies: unmet, blockers,
      approval: ['새 Lead 메시지 전송의 정확한 대상·범위에 대한 명시 승인 필요',
        ...(task.approvalRequired ? ['VFC 계약의 공식 승인 필요'] : []),
        'DB·권한·배포·통합은 해당 공식 승인과 단일 writer 계약을 별도 확인'],
      steps: ['VFC 계약·의존성·대상 실행자 재확인', '필요한 사용자 승인 확보', '승인 범위의 기존 실행자 전달', '실제 수신·ACK 확인', '허용된 실행 및 결과 근거 대조', '사용자에게 확인 결과 보고'],
      nextAction: blockers.length ? '차단 조건을 먼저 해소하고 전달 승인을 확인합니다.' : '정확한 전달 메시지와 범위를 제시하고 새 승인을 기다립니다.',
      sources: snapshot.sources }
  }
}
