// apps/web/src/lib/play-guardian/grant.ts
// 보호자 재확인 권한(R64 검수 01). 아이 화면의 숫자 관문은 아이 손 막기일 뿐 — 보호자 설정·기록 내려받기·기기 녹음 관리는
// 계정 비밀번호를 서버에서 다시 확인한 뒤 발급하는 짧은(10분) 서명 권한이 있어야 열린다. 권한은 보호자 ID 에 묶인다.
// 서명 키: PLAY_GUARDIAN_GRANT_SECRET(32자 이상)이 있으면 그것, 없으면 기존 서버 비밀(SUPABASE_SERVICE_ROLE_KEY)에서
// 용도 이름으로 HKDF 파생한다. 둘 다 없으면 발급·검증 모두 실패한다(닫힌 실패).
import 'server-only'
import { createHmac, hkdfSync, timingSafeEqual } from 'node:crypto'

export const GUARDIAN_GRANT_COOKIE = 'everyen_play_guardian'
export const GUARDIAN_GRANT_HEADER = 'x-play-guardian-grant'
export const GUARDIAN_GRANT_TTL_SECONDS = 600
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const TOKEN = /^v1\.([0-9a-f-]{36})\.(\d{10,13})\.([A-Za-z0-9_-]{43})$/

/** 보호자 재확인이 없거나 만료됐다 — 호출부는 403 / 「보호자 확인」 화면으로 돌린다. */
export class GuardianGrantRequired extends Error { constructor() { super('guardian_grant_required') } }

export function guardianGrantKey(env: NodeJS.ProcessEnv = process.env): Buffer {
  const own = env.PLAY_GUARDIAN_GRANT_SECRET
  if (own && own.length >= 32) return Buffer.from(own, 'utf8')
  const base = env.SUPABASE_SERVICE_ROLE_KEY
  if (!base || base.length < 20) throw new Error('guardian_grant_unconfigured')
  return Buffer.from(hkdfSync('sha256', base, 'everyen-play', 'guardian-grant-v1', 32))
}

const sign = (key: Buffer, body: string) => createHmac('sha256', key).update(body).digest('base64url')

/** 보호자 ID · 만료(초) 를 서명한 토큰. */
export function issueGuardianGrant(guardianId: string, nowMs: number, key: Buffer = guardianGrantKey()): { token: string; expiresAt: number } {
  if (!UUID.test(guardianId)) throw new Error('guardian_grant_bad_user')
  const expiresAt = Math.floor(nowMs / 1000) + GUARDIAN_GRANT_TTL_SECONDS
  const body = `v1.${guardianId.toLowerCase()}.${expiresAt}`
  return { token: `${body}.${sign(key, body)}`, expiresAt }
}

/** 서명·만료·보호자 일치를 모두 확인한다. 하나라도 어긋나면 false. 키를 만들 수 없으면 false(닫힌 실패). */
export function verifyGuardianGrant(token: string | null | undefined, guardianId: string, nowMs: number, key?: Buffer): boolean {
  if (!token || !UUID.test(guardianId)) return false
  const match = TOKEN.exec(token)
  if (!match || match[1] !== guardianId.toLowerCase()) return false
  const expiresAt = Number(match[2])
  const now = Math.floor(nowMs / 1000)
  if (!(expiresAt > now) || expiresAt > now + GUARDIAN_GRANT_TTL_SECONDS) return false
  let secret: Buffer
  try { secret = key ?? guardianGrantKey() } catch { return false }
  const expected = Buffer.from(sign(secret, `v1.${match[1]}.${match[2]}`))
  const given = Buffer.from(match[3])
  return expected.length === given.length && timingSafeEqual(expected, given)
}
