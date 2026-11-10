// apps/web/src/lib/supabase/keepalive-client.ts
//
// 페이지를 떠나는 순간에 보내는 마지막 쓰기 전용 브라우저 클라이언트.
//
// 전체 페이지 이동 · 탭 닫기에서 브라우저는 문서를 해제하며 진행 중인 일반 fetch 를 끊는다 —
// EchoMatch 세션 마감 PATCH 가 그렇게 사라져 세션이 영영 「열린 채」 남았다(2026-11-10 실환경 J06 실측).
// `keepalive: true` 요청은 문서가 사라져도 브라우저가 끝까지 보낸다(본문 64 KiB 한도 · 응답은 못 받는다).
//
// - 세션 토큰은 ./client.ts 와 같은 쿠키 저장소를 읽는다(createBrowserClient 기본 쿠키 메서드) — 기존 클라이언트가
//   갱신해 둔 토큰을 그대로 쓴다. 자동 갱신 타이머 · URL 세션 감지는 끈다(같은 저장소를 두 인스턴스가 경쟁하지 않게).
// - `isSingleton: false` — ./client.ts 의 싱글턴을 대신하거나 덮지 않는다.
// - 사전 조회(getUser · select)에 쓰지 않는다. 떠나는 길의 PATCH 1회가 전부다.
//
// ⚠️ SUPABASE_SERVICE_ROLE_KEY 는 절대 import 금지 (RLS 우회 권한).

import { createBrowserClient } from '@supabase/ssr'
import type { Database } from '@vocaflow/types'

type KeepaliveClient = ReturnType<typeof createBrowserClient<Database>>

let cached: KeepaliveClient | null = null

/** keepalive fetch 를 쓰는 브라우저 클라이언트 — 모듈에 하나만 두고 재사용한다(인증 저장소 초기화를 미리 끝내 두기 위해). */
export function createKeepaliveClient(): KeepaliveClient {
  if (cached) return cached
  cached = createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      isSingleton: false,
      auth: { autoRefreshToken: false, detectSessionInUrl: false },
      global: {
        fetch: (input, init) => fetch(input, { ...init, keepalive: true }),
      },
    },
  )
  return cached
}
