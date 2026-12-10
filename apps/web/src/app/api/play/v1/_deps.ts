// apps/web/src/app/api/play/v1/_deps.ts
// 패드 앱 API 가 쓰는 실제 의존: 요청 맥락 안의 createClient()(= Bearer 토큰)로 Supabase Auth 가 토큰을 검증한다.
// 거절(만료·위조)은 PlayAuthRejected → 401, 네트워크·Auth 장애는 일반 오류 → 503(재시도) 로 나눈다.
import 'server-only'
import { createClient } from '@/lib/supabase/server'
import { PlayAuthRejected, type PlayApiDeps } from '@/lib/play-api/handler'

export const playApiDeps: PlayApiDeps = {
  verify: async () => {
    const { data, error } = await (await createClient()).auth.getUser()
    if (!error && data.user) return data.user.id
    const status = (error as { status?: number } | null)?.status
    if (error && (status === undefined || status >= 500 || error.name === 'AuthRetryableFetchError')) throw new Error('auth_unavailable')
    throw new PlayAuthRejected()
  },
}
