// apps/web/src/app/kids/_data/guardian-grant.ts
// 보호자 재확인 권한을 요청에서 읽고 확인한다(R64 검수 01). 웹은 httpOnly 쿠키, 패드 앱은 X-Play-Guardian-Grant 머리글.
// 재확인은 Supabase Auth 비밀번호 로그인을 세션을 남기지 않는 별도 클라이언트로 한 번 더 해 본다 — 지금 로그인한 계정과 같은 ID 여야 한다.
import 'server-only'
import { cookies } from 'next/headers'
import { createClient as createStatelessClient } from '@supabase/supabase-js'
import { playRequest } from '@/lib/play-api/context'
import { GUARDIAN_GRANT_COOKIE, GuardianGrantRequired, verifyGuardianGrant } from '@/lib/play-guardian/grant'

/** 지금 요청에 실린 권한 토큰(패드 머리글 우선, 없으면 쿠키). */
export async function requestGuardianGrant(): Promise<string | null> {
  const play = playRequest()
  if (play) return play.guardianGrant ?? null
  return (await cookies()).get(GUARDIAN_GRANT_COOKIE)?.value ?? null
}

/** 보호자 전용 서버 동작의 입구 — 권한이 이 보호자 것이고 살아 있어야 한다. */
export async function requireGuardianGrant(guardianId: string, nowMs: number = Date.now()): Promise<void> {
  if (!verifyGuardianGrant(await requestGuardianGrant(), guardianId, nowMs)) throw new GuardianGrantRequired()
}

export async function hasGuardianGrant(guardianId: string, nowMs: number = Date.now()): Promise<boolean> {
  return verifyGuardianGrant(await requestGuardianGrant(), guardianId, nowMs)
}

export type PasswordCheck = (email: string, password: string) => Promise<string | null>
/** 비밀번호가 맞으면 그 계정 ID. 세션을 저장·갱신하지 않는 클라이언트라 지금 로그인 쿠키·토큰을 건드리지 않는다. */
export const supabasePasswordCheck: PasswordCheck = async (email, password) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !anon) throw new Error('auth_unconfigured')
  const client = createStatelessClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } })
  const { data, error } = await client.auth.signInWithPassword({ email, password })
  if (error || !data.user) return null
  return data.user.id
}

/** 보호자별 실패 횟수 — 10분에 5번 틀리면 그 10분 동안 막는다(같은 서버 프로세스 안). */
const WINDOW_MS = 10 * 60 * 1000, MAX_FAILURES = 5
const failures = new Map<string, number[]>()
export function reauthLocked(guardianId: string, nowMs: number): boolean {
  const recent = (failures.get(guardianId) ?? []).filter(at => nowMs - at < WINDOW_MS)
  failures.set(guardianId, recent)
  return recent.length >= MAX_FAILURES
}
export function noteReauthFailure(guardianId: string, nowMs: number) { failures.set(guardianId, [...(failures.get(guardianId) ?? []), nowMs]) }
export function clearReauthFailures(guardianId: string) { failures.delete(guardianId) }
