// apps/web/src/lib/play-api/context.ts
// 패드 앱 요청 한 건의 인증 맥락(보호자 세션 토큰 · 고른 아이). /api/play/v1 입구만 이 맥락을 연다.
// 맥락 안에서는 createClient() 가 쿠키 대신 이 토큰으로 Supabase 에 붙는다(RLS·소유 확인은 그대로).
import 'server-only'
import { AsyncLocalStorage } from 'node:async_hooks'

/** guardianGrant — 보호자 재확인 권한(X-Play-Guardian-Grant). 없으면 보호자 전용 동작은 거절된다(R64). */
export interface PlayRequestContext { token: string; childId: string | null; guardianGrant?: string | null }

const store = new AsyncLocalStorage<PlayRequestContext>()

export function runPlayRequest<T>(context: PlayRequestContext, fn: () => Promise<T>): Promise<T> {
  return store.run(context, fn)
}

/** 지금 패드 앱 요청 안이면 그 맥락, 아니면(웹 쿠키 경로) null. */
export function playRequest(): PlayRequestContext | null {
  return store.getStore() ?? null
}
