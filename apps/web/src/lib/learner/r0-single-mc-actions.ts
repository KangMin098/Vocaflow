// apps/web/src/lib/learner/r0-single-mc-actions.ts
//
// R0 단일 객관식 개발 전용 서버 액션(T-0375). 처리는 r0-single-mc-runtime 이 한다 — 여기는 실제 요청 범위 의존성만 붙인다.
//   두 액션 모두 R0_SINGLE_MC_DEV 관문 → 새 getUser → expectedOwnerId 비교(비교만 · 주인으로 쓰지 않음) 순서로 다시 확인한다.
'use server'

import { readR0McStatusAction, realR0McDeps, submitR0McAction, type R0McActionResult } from './r0-single-mc-runtime'

/** 같은 시도의 자기 상태 — 읽기 전용 */
export async function readR0McStatus(expectedOwnerId: string, dto: unknown): Promise<R0McActionResult> {
  return readR0McStatusAction(expectedOwnerId, dto, realR0McDeps())
}

/** 첫 응답 제출 — 현재 목록(HOLD) · 보수 자격으로는 막히고 쓰기 클라이언트를 만들지 않는다 */
export async function submitR0Mc(expectedOwnerId: string, dto: unknown): Promise<R0McActionResult> {
  return submitR0McAction(expectedOwnerId, dto, realR0McDeps())
}
