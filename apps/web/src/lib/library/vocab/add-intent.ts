// apps/web/src/lib/library/vocab/add-intent.ts
//
// 비로그인 「내 단어장에 추가」 의도를 로그인 왕복 너머로 나르는 규칙.
//
// 복귀 경로는 기존 `?next=` 계약(lib/auth/redirect.ts)을 그대로 쓰고, 그 경로 안에
// `?add=<setId>` 하나만 싣는다. 돌아온 화면은 이 값을 **세트 식별자 후보로만** 쓴다 —
// uuid 형식 + 서가에 실린(게시된) 세트 목록에 있는지 확인하고, 실제 구독은 서버 액션이
// 다시 게시 여부를 검증한다. 다른 어떤 판단에도 이 값을 쓰지 않는다.

import { loginUrlWithReturn } from '@/lib/auth/redirect'

/** 복귀 경로에 실리는 추가 의도 파라미터 이름. */
export const ADD_INTENT_PARAM = 'add'

/** 공용 단어장 서가 경로. */
export const VOCAB_SHELF_PATH = '/library/vocab'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** uuid 형식이면 소문자 정규화한 값을, 아니면 null. */
export function parseAddIntentId(raw: string | null | undefined): string | null {
  if (typeof raw !== 'string') return null
  const v = raw.trim()
  return UUID_RE.test(v) ? v.toLowerCase() : null
}

/** 복귀 경로 — 서가 + 추가 의도. 계정 게이트의 returnTo 로 쓴다. */
export function shelfReturnPathWithAddIntent(setId: string): string {
  const id = parseAddIntentId(setId)
  return id ? `${VOCAB_SHELF_PATH}?${ADD_INTENT_PARAM}=${encodeURIComponent(id)}` : VOCAB_SHELF_PATH
}

/** 로그인 링크 — 복귀 시 해당 세트 추가를 이어 가도록 `next` 에 의도를 싣는다. */
export function loginUrlWithAddIntent(setId: string): string {
  return loginUrlWithReturn(shelfReturnPathWithAddIntent(setId))
}

export type AddIntentDecision<T> =
  | { kind: 'none' }
  /** 의도는 있었지만 실행하지 않는다(무효·비게시·비로그인·이미 추가) — 파라미터만 지운다. */
  | { kind: 'discard' }
  | { kind: 'subscribe'; set: T }

/**
 * 복귀 화면에서 추가 의도를 어떻게 처리할지 정한다(순수 함수).
 * - 파라미터 없음 → none
 * - 비로그인·형식 오류·서가에 없는(비게시) 세트·이미 구독 → discard
 * - 그 외 → subscribe (한 번)
 */
export function decideAddIntent<T extends { id: string }>(input: {
  raw: string | null | undefined
  isLoggedIn: boolean
  sets: readonly T[]
  subscribedIds: ReadonlySet<string>
}): AddIntentDecision<T> {
  if (input.raw == null) return { kind: 'none' }
  if (!input.isLoggedIn) return { kind: 'discard' }
  const id = parseAddIntentId(input.raw)
  if (!id) return { kind: 'discard' }
  const set = input.sets.find((s) => s.id.toLowerCase() === id)
  if (!set) return { kind: 'discard' }
  if (input.subscribedIds.has(set.id)) return { kind: 'discard' }
  return { kind: 'subscribe', set }
}
