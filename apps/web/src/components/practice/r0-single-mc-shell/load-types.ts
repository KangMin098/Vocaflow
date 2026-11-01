// apps/web/src/components/practice/r0-single-mc-shell/load-types.ts
//
// R0 단일 객관식 개발 셸이 받는 서버 경계 형식 — 정본은 T-0375 runtime. **형식만** 다시 내보낸다
// (runtime 은 server-only 라 값 import 금지 — `export type` 은 번들에서 지워진다).

import type { R0McActionResult } from '@/lib/learner/r0-single-mc-runtime'

export type { R0McActionResult, R0McLoadResult, R0McStoredBinding, R0McStoredEnvelope } from '@/lib/learner/r0-single-mc-runtime'

/** 서버 action 두 개(readR0McStatus · submitR0Mc)와 같은 시그니처 — expectedOwnerId 는 비교 가드일 뿐 */
export interface R0ShellActions {
  submit: (expectedOwnerId: string, dto: unknown) => Promise<R0McActionResult>
  readStatus: (expectedOwnerId: string, dto: unknown) => Promise<R0McActionResult>
}
