// apps/web/src/lib/play-port/guardian-grant.ts
// 보호자 재확인 권한 — 화면 쪽 호출(R64 검수 01). 서버가 비밀번호를 다시 확인하고 10분 권한을 준다.
import { playFetch, setPlayGuardianGrant } from './endpoint'

export type GuardianGrantResult = { ok: true; expiresAt: number } | { ok: false; reason: 'wrong_password' | 'too_many_attempts' | 'reauth_unavailable' | 'unauthorized' | 'failed' }
const REASONS = ['wrong_password', 'too_many_attempts', 'reauth_unavailable', 'unauthorized'] as const

export async function openGuardianGrant(password: string, fetcher: typeof playFetch = playFetch): Promise<GuardianGrantResult> {
  try {
    const response = await fetcher('/everyen/play/guardian-grant', { method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password }) })
    const body = await response.json().catch(() => null) as { active?: boolean; expiresAt?: number; grant?: string; error?: string } | null
    if (response.ok && body?.active === true && typeof body.expiresAt === 'number') {
      if (typeof body.grant === 'string') setPlayGuardianGrant(body.grant)
      return { ok: true, expiresAt: body.expiresAt }
    }
    const reason = (REASONS as readonly string[]).includes(body?.error ?? '') ? body!.error as typeof REASONS[number] : 'failed'
    return { ok: false, reason }
  } catch { return { ok: false, reason: 'failed' } }
}

export async function guardianGrantActive(fetcher: typeof playFetch = playFetch): Promise<boolean> {
  try {
    const response = await fetcher('/everyen/play/guardian-grant', { cache: 'no-store' })
    return response.ok && (await response.json() as { active?: boolean }).active === true
  } catch { return false }
}

export async function dropGuardianGrant(fetcher: typeof playFetch = playFetch): Promise<void> {
  setPlayGuardianGrant(null)
  try { await fetcher('/everyen/play/guardian-grant', { method: 'DELETE', cache: 'no-store' }) } catch { /* 10분 뒤 저절로 만료된다 */ }
}
