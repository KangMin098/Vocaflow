// apps/web/src/app/api/fit/trial/route.ts
//
// @auth public(record · abandon) · session(prepare · claim · decline · GET) — `/fit` 고정 예시 체험 기록과
//   명시 동의 계정 연결(T-0359). 처리 · 검사 순서는 lib/textfit/trial-link-server.ts.
//
// ⚠️ 서버 관문 FIT_TRIAL_LINK_ENABLED 가 '1' 이 아니면(기본) 서비스 클라이언트 · 세션을 만들기 전에 404 로 거부한다.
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

export async function POST(req: Request): Promise<Response> {
  return handleTrialLink(req, deps())
}

export async function GET(req: Request): Promise<Response> {
  return handleTrialLink(req, deps())
}
