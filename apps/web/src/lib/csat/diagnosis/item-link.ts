// apps/web/src/lib/csat/diagnosis/item-link.ts
//
// 시험 기록 → 문항 화면 링크(공통 계약 §4). `?dx=<세션 id>` 를 붙이면 문항 화면이 본인 답안에서 그 문항의 고른 답을 읽어
// 판단 단계를 채운 채로 연다. 세션 id 형식이 아니면 붙이지 않는다(주소에 임의 문자열을 싣지 않는다).
import { toItemSlug } from '../item-slug'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function itemDxHref(itemId: string, sessionId: string | null | undefined): string {
  const base = `/csat/item/${toItemSlug(itemId)}`
  return sessionId && UUID.test(sessionId) ? `${base}?dx=${sessionId}` : base
}
