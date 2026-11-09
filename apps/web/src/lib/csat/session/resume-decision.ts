// apps/web/src/lib/csat/session/resume-decision.ts
//
// 해부 「이어서」(?resume=1) 가 세트를 어떻게 열지 — 순수 함수(SessionRunner 가 쓴다).
//   서버 사본을 못 읽은 채(reason=server_unavailable) 기기에 이어 갈 세트가 없으면 **새 세트를 짜지 않는다**.
//   새로 짠 세트는 곧 active 로 저장 · 전송되어 다른 기기에 남아 있는 진행 세트를 병합에서 밀어낸다(updatedAt 큰 쪽이 이긴다).
//   학습자가 「새로 시작」을 직접 고를 때만 새 세트다.

import type { DissectionSyncReason } from './store'

export type ResumeDecision = 'resume' | 'compose' | 'unavailable'

export function resumeDecision(input: {
  /** ?resume=1 로 들어왔는가 */
  resume: boolean
  /** loadSyncedDissectionRecord 의 사유(null = 정상 동기화) */
  reason: DissectionSyncReason
  /** 기기 기록(서버와 합친 뒤)에 진행 중 세트가 있고 그 세트가 지금 카탈로그에서 유효한가 */
  activeValid: boolean
}): ResumeDecision {
  if (!input.resume) return 'compose'
  if (input.activeValid) return 'resume'
  // 이어 갈 세트가 없는데 서버 사본을 못 읽었다 — 「없다」 가 아니라 「모른다」. 새 세트로 덮지 않는다
  if (input.reason === 'server_unavailable') return 'unavailable'
  return 'compose'
}
