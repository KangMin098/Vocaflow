// apps/web/src/app/(main)/library/scripts/actions.ts
//
// 저장한 읽기 목표(R0 C-RD1) — 서가 화면의 서버 액션 세 개. 클라이언트는 SavedReadingGoalsEntry 의 모듈 수준 포트로만 부른다.
//
// 여기는 **얇은 통과**다: 받은 expectedOwnerId · 요청을 그대로 실제 저장소(T-0381 reading-goal-repository.server)에 넘긴다.
//   주인 확인(매 호출 새 getUser · expectedOwnerId 비교 · 다르면 RPC 0) · 입력 검증 · 응답 엄격 파싱은 저장소가 한다.
//   여기서 주인을 정하거나 저장하거나 응답을 고치지 않는다. 함수만 export 한다('use server' — 비동기 함수만).
'use server'

import { readingGoalRepository } from '@/lib/learner/reading-goal-repository.server'
import type {
  ReadingGoalAppendRequest,
  ReadingGoalAppendResult,
  ReadingGoalKeyStatus,
  ReadingGoalLoad,
} from '@/lib/learner/reading-goals/types'

export async function loadReadingGoalsAction(expectedOwnerId: string): Promise<ReadingGoalLoad> {
  return readingGoalRepository.load(expectedOwnerId)
}

export async function appendReadingGoalAction(
  expectedOwnerId: string,
  req: ReadingGoalAppendRequest,
): Promise<ReadingGoalAppendResult> {
  return readingGoalRepository.append(expectedOwnerId, req)
}

export async function readingGoalStatusAction(expectedOwnerId: string, requestKey: string): Promise<ReadingGoalKeyStatus> {
  return readingGoalRepository.statusByRequestKey(expectedOwnerId, requestKey)
}
