// apps/web/src/app/api/fit/trial/route.ts
//
// @auth public(record · abandon) · session(prepare · claim · decline · GET) — `/fit` 고정 예시 체험 기록과
//   명시 동의 계정 연결(T-0359). 처리 · 검사 순서는 lib/textfit/trial-link-server.ts.
//
// ⚠️ 서버 관문 FIT_TRIAL_LINK_ENABLED 가 '0' 이면(기본은 켜짐) 서비스 클라이언트 · 세션을 만들기 전에 404 로 거부한다.
//   SQL(fit_trial_*)은 제안만 있고 미적용이다 — 관문을 켜기 전에 DB 승인 · 적용이 먼저다.
import { TokenBucketLimiter } from '@/lib/textfit/rate-limit'
import { TRIAL_LINK_RATE_LIMIT, handleTrialLink, type TrialLinkDeps } from '@/lib/textfit/trial-link-server'
import { createServiceTrialLinkStore } from '@/lib/textfit/trial-link-store'
import { createClient } from '@/lib/supabase/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const limiter = new TokenBucketLimiter(TRIAL_LINK_RATE_LIMIT)

function deps(): TrialLinkDeps {
  return {
    env: process.env,
    getUserId: async () => {
      const supabase = await createClient()
      const { data, error } = await supabase.auth.getUser()
      return error ? null : (data.user?.id ?? null)
    },
    makeStore: () => createServiceTrialLinkStore(process.env),
    limiter,
    now: () => Date.now(),
  }
}

/**
 * 경계에서 표준 Request 하나로 바꾼다(T-0378). Next 14.2 NextRequest 는 127.0.0.1 요청의 req.url 을 localhost 로
 * 정규화하지만 브라우저 Origin 은 127.0.0.1 그대로라, 엄격한 originAllowed 가 같은 출처를 bad_origin 으로 막았다.
 * new Request(req) 는 원래 전송 URL · 메서드 · 헤더 · signal 을 유지하고 본문을 **옮긴다** — 본문은 사본에서 한 번만 읽힌다.
 * 출처 규칙은 그대로다(예외 · 루프백 별칭 · Host/X-Forwarded 신뢰 없음).
 */
function nativeRequest(req: Request): Request {
  return new Request(req)
}

export async function POST(req: Request): Promise<Response> {
  return handleTrialLink(nativeRequest(req), deps())
}

export async function GET(req: Request): Promise<Response> {
  return handleTrialLink(nativeRequest(req), deps())
}
