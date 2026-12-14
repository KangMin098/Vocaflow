// apps/web/src/lib/play-content/response-limits.ts
// 서버 액션이 저장 전에 거르는 응답 크기 상한 — JSON 8 KB · 배열 길이.
export const RESPONSE_MAX_BYTES = 8 * 1024

/** JSON 으로 직렬화해 8 KB(UTF-8) 를 넘거나 직렬화할 수 없으면 true. */
export function responseTooLarge(value: unknown, maxBytes = RESPONSE_MAX_BYTES): boolean {
  let text: string | undefined
  try { text = JSON.stringify(value) } catch { return true }
  if (text === undefined) return false
  return new TextEncoder().encode(text).length > maxBytes
}
