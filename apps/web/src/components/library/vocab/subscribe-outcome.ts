// apps/web/src/components/library/vocab/subscribe-outcome.ts
//
// 단어장 담기(subscribeSet) 실패 응답 → 화면 문구와 「다시 담기」 여부. 세 호출부(공용 단어장 그리드 · 도서 상세 · 진단)가 같은 판정을 쓴다.
//
// 부분 성공: 구독 행(1단계)은 기록됐는데 단어 조회 · 적재(3단계)만 끝내지 못한 경우다(`subscribed: true`).
// 예전에는 일반 실패와 같은 ok:false 라 화면은 「구독 안 됨」인데 DB 에는 구독이 남아, 다음 로드에 「구독 중 · 단어 0개」 로 보이고
// 다시 담을 수단이 없었다. 이제 그 사실을 말하고 같은 세트를 다시 담게 한다 — subscribeSet 재호출은 구독 upsert 가 멱등이라
// 단어 담기만 다시 수행한다. 로그인 필요 · 미게시 · 일반 실패의 문구는 호출부가 정한다(여기서는 바꾸지 않는다).

import type { SubscribeResult } from '@/app/(main)/library/vocab/actions'

export type SubscribeFailure = Extract<SubscribeResult, { ok: false }>

/** 부분 성공 문구 — 「다시 담기」 는 같은 세트의 담기 단추(또는 다시 담기 단추)를 다시 누르는 것이다 */
export const IMPORT_PENDING_COPY = '구독은 됐지만 단어를 담지 못했어요. 「다시 담기」를 누르면 단어 담기만 다시 해요.'

/** 구독 행은 남았는데 단어 적재만 끝내지 못한 실패인가 */
export function isImportPending(res: SubscribeFailure): boolean {
  return res.reason === 'error' && res.subscribed === true
}

/**
 * 실패 응답의 화면 문구. 부분 성공이면 고정 문구(서버 원문 대신)와 importPending=true,
 * 그 밖은 호출부가 넘긴 기존 판정(fallback)을 그대로 쓴다.
 */
export function describeSubscribeFailure(res: SubscribeFailure, fallback: string): { message: string; importPending: boolean } {
  if (isImportPending(res)) return { message: IMPORT_PENDING_COPY, importPending: true }
  return { message: fallback, importPending: false }
}
