// apps/web/src/app/kids/_data/guardian-grant-http.ts
// 보호자 재확인(R64 검수 01). POST { password } → 지금 로그인한 계정의 비밀번호를 서버에서 다시 확인하고 10분 권한을 준다.
// 웹: httpOnly·SameSite=Strict 쿠키. 패드 앱(Bearer): 본문의 grant 를 X-Play-Guardian-Grant 머리글로 다시 보낸다.
// GET → 권한이 살아 있는지 · DELETE → 권한 지우기(로그아웃·보호자 화면 닫기).
import { guardianClient } from './profiles'
import { clearReauthFailures, hasGuardianGrant, noteReauthFailure, reauthLocked, supabasePasswordCheck, type PasswordCheck } from './guardian-grant'
import { withPlayBearer } from '@/lib/play-api/bearer'
import { GUARDIAN_GRANT_COOKIE, GUARDIAN_GRANT_TTL_SECONDS, issueGuardianGrant } from '@/lib/play-guardian/grant'
import 'server-only'
const headers = { 'Cache-Control': 'private, no-store, max-age=0', 'X-Content-Type-Options': 'nosniff', Vary: 'Cookie' }
const json = (body: unknown, status = 200, extra: Record<string, string> = {}) => Response.json(body, { status, headers: { ...headers, ...extra } })

function cookie(value: string, maxAge: number) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : ''
  return `${GUARDIAN_GRANT_COOKIE}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Strict${secure}`
}
const crossSite = (request: Request) => request.headers.get('origin') !== new URL(request.url).origin || request.headers.get('sec-fetch-site') === 'cross-site'

export interface GuardianGrantDeps { passwordCheck: PasswordCheck; now: () => number }
const defaultDeps: GuardianGrantDeps = { passwordCheck: supabasePasswordCheck, now: () => Date.now() }

export function guardianGrantGet(request: Request): Promise<Response> {
  return withPlayBearer(request, async () => {
    let account: Awaited<ReturnType<typeof guardianClient>>
    try { account = await guardianClient() } catch { return json({ active: false }, 401) }
    return json({ active: await hasGuardianGrant(account.guardianId) })
  })
}

export function guardianGrantDelete(request: Request): Promise<Response> {
  return withPlayBearer(request, async bearer => {
    if (!bearer && crossSite(request)) return json({ error: 'forbidden' }, 403)
    return json({ active: false }, 200, { 'Set-Cookie': cookie('', 0) })
  })
}


export function guardianGrantPost(request: Request, deps: GuardianGrantDeps = defaultDeps): Promise<Response> {
  return withPlayBearer(request, async bearer => {
    if (!bearer && crossSite(request)) return json({ error: 'forbidden' }, 403)
    if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') return json({ error: 'bad_request' }, 415)
    let password: unknown
    try { password = ((await request.json()) as { password?: unknown })?.password } catch { return json({ error: 'bad_request' }, 400) }
    if (typeof password !== 'string' || password.length < 1 || password.length > 256) return json({ error: 'bad_request' }, 400)
    let guardianId: string, email: string | undefined
    try {
      const account = await guardianClient()
      guardianId = account.guardianId
      email = (await account.db.auth.getUser()).data.user?.email ?? undefined
    } catch { return json({ error: 'unauthorized' }, 401) }
    // 비밀번호가 없는 계정(소셜 로그인 등)은 재확인할 수 없다 — 닫힌 실패.
    if (!email) return json({ error: 'reauth_unavailable' }, 409)
    const now = deps.now()
    if (reauthLocked(guardianId, now)) return json({ error: 'too_many_attempts' }, 429)
    let confirmed: string | null
    try { confirmed = await deps.passwordCheck(email, password) } catch { return json({ error: 'unavailable' }, 503) }
    if (confirmed !== guardianId) { noteReauthFailure(guardianId, now); return json({ error: 'wrong_password' }, 403) }
    clearReauthFailures(guardianId)
    let grant: ReturnType<typeof issueGuardianGrant>
    try { grant = issueGuardianGrant(guardianId, now) } catch { return json({ error: 'unavailable' }, 503) }
    // 패드 앱만 토큰을 본문으로 받는다(쿠키가 없다). 웹은 스크립트가 읽을 수 없는 쿠키로만.
    return json({ active: true, expiresAt: grant.expiresAt, ...(bearer ? { grant: grant.token } : {}) }, 200, bearer ? {} : { 'Set-Cookie': cookie(grant.token, GUARDIAN_GRANT_TTL_SECONDS) })
  })
}
