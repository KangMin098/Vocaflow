// apps/web/src/lib/analytics/client-event-id.ts
//
// funnel_events 멱등 키(client_event_id) — 클라이언트 생성 · 서버 검증을 한 곳에 둔다.
// 같은 이벤트의 모든 전송(sendBeacon · fetch 폴백 · 재시도)은 같은 값을 쓰고,
// DB 의 UNIQUE(client_event_id) 가 두 번째부터 버린다(20261112120000_funnel_events_client_event_id).

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

/** 서버: RFC 4122 uuid 문자열만 소문자로 받고 나머지는 null(키 없이 기록). */
export function parseClientEventId(v: unknown): string | null {
  return typeof v === 'string' && UUID_RE.test(v) ? v.toLowerCase() : null
}

/** 클라이언트: crypto.randomUUID, 없으면 getRandomValues(마지막 수단 Math.random)로 v4 를 만든다. */
export function newClientEventId(): string {
  const c = (globalThis as { crypto?: Crypto }).crypto
  if (c && typeof c.randomUUID === 'function') return c.randomUUID()
  const b = new Uint8Array(16)
  if (c && typeof c.getRandomValues === 'function') c.getRandomValues(b)
  else for (let i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256)
  b[6] = (b[6]! & 0x0f) | 0x40
  b[8] = (b[8]! & 0x3f) | 0x80
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}
