// apps/web/src/app/kids/_data/__tests__/guardian-grant-r64.test.ts
// R64 검수 01 — 보호자 재확인 권한: 서명·만료·계정 묶음, 그리고 시간 설정·기록 내려받기·학년·들고 갈 것 서버 경로가
// 권한 없이(숫자 관문만으로) 거절되는지, 다른 계정의 권한·비밀번호·아이로는 열리지 않는지를 가짜 의존으로 확인한다.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const jar = vi.hoisted(() => ({ value: undefined as string | undefined }))
const auth = vi.hoisted(() => ({ guardianClient: vi.fn(), ownedChild: vi.fn() }))
vi.mock('server-only', () => ({}))
vi.mock('next/headers', () => ({ cookies: async () => ({ get: (name: string) => (name === 'everyen_play_guardian' && jar.value ? { value: jar.value } : undefined) }) }))
vi.mock('../profiles', () => ({ ...auth, UUID: /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i }))
const rewards = vi.hoisted(() => ({ context: vi.fn(), rpc: vi.fn() }))
vi.mock('../rewards-server', () => ({ kidsRewardsContext: rewards.context, loadKidsRewards: vi.fn(), kidsRewardsEnabled: () => true, REWARDS_ERROR: 'Rewards unavailable' }))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => ({ rpc: rewards.rpc }) }))
vi.mock('../load-course', () => ({ loadKidsCourse: vi.fn() }))
vi.mock('../day-plan-server', () => ({ markDailyLimitChosen: vi.fn(async () => undefined) }))
vi.mock('../record-export', () => ({ readPlayRecordExport: vi.fn(async () => ({ ok: true })) }))
vi.mock('../guide-moments-store', () => ({ guideMomentsStore: () => ({ list: async () => [] }) }))
vi.mock('../word-memory-server', () => ({ loadPlayGrowth: async () => null }))

import { GUARDIAN_GRANT_TTL_SECONDS, guardianGrantKey, issueGuardianGrant, verifyGuardianGrant } from '@/lib/play-guardian/grant'
import { runPlayRequest } from '@/lib/play-api/context'
import { requireGuardianGrant } from '../guardian-grant'
import { guardianGrantPost } from '../guardian-grant-http'
import { setKidsDailyLimit } from '../rewards-actions'
import { exportPlayCarryOver, saveChildGrade } from '../scope-actions'
import { GET as recordsGet } from '@/app/everyen/play/records/route'

const A = '11111111-1111-4111-8111-111111111111', B = '22222222-2222-4222-8222-222222222222'
const childA = '33333333-3333-4333-8333-333333333333', childB = '44444444-4444-4444-8444-444444444444'
const NOW = Date.parse('2026-12-29T03:00:00Z')
const db = { rpc: vi.fn(async () => ({ error: null })), auth: { getUser: async () => ({ data: { user: { id: A, email: 'a@example.invalid' } } }) } }

beforeEach(() => {
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test-service-role-key-not-a-secret-0123456789')
  vi.stubEnv('PLAY_GUARDIAN_GRANT_SECRET', '')
  jar.value = undefined
  vi.clearAllMocks()
  auth.guardianClient.mockResolvedValue({ db, guardianId: A })
  // 계정 A 는 아이 A 만 가진다 — 아이 B(다른 계정의 아이)는 소유 확인에서 거절.
  auth.ownedChild.mockImplementation(async (_db: unknown, guardian: string, child: string) => { if (!(guardian === A && child === childA)) throw new Error('unowned') })
  rewards.context.mockResolvedValue({ guardianId: A, state: { available: true, timeBudget: { limitMinutes: 15 } } })
  rewards.rpc.mockResolvedValue({ data: {}, error: null })
})
afterEach(() => { vi.unstubAllEnvs(); vi.useRealTimers() })

describe('signed guardian grant', () => {
  it('verifies only for the same account, inside ten minutes, untampered', () => {
    const { token, expiresAt } = issueGuardianGrant(A, NOW)
    expect(expiresAt - NOW / 1000).toBe(GUARDIAN_GRANT_TTL_SECONDS)
    expect(verifyGuardianGrant(token, A, NOW)).toBe(true)
    expect(verifyGuardianGrant(token, B, NOW)).toBe(false)
    expect(verifyGuardianGrant(token, A, NOW + GUARDIAN_GRANT_TTL_SECONDS * 1000)).toBe(false)
    expect(verifyGuardianGrant(token.replace(A, B), B, NOW)).toBe(false)
    expect(verifyGuardianGrant(`${token.slice(0, -2)}AA`, A, NOW)).toBe(false)
    expect(verifyGuardianGrant(null, A, NOW)).toBe(false)
  })
  it('rejects a grant signed with another key and fails closed without any server secret', () => {
    const other = issueGuardianGrant(A, NOW, Buffer.alloc(32, 7)).token
    expect(verifyGuardianGrant(other, A, NOW)).toBe(false)
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', '')
    expect(() => guardianGrantKey()).toThrow('guardian_grant_unconfigured')
    expect(() => issueGuardianGrant(A, NOW)).toThrow()
    expect(verifyGuardianGrant(other, A, NOW)).toBe(false)
  })
  it('prefers PLAY_GUARDIAN_GRANT_SECRET when set', () => {
    const derived = issueGuardianGrant(A, NOW).token
    vi.stubEnv('PLAY_GUARDIAN_GRANT_SECRET', 'x'.repeat(40))
    expect(verifyGuardianGrant(derived, A, NOW)).toBe(false)
    expect(verifyGuardianGrant(issueGuardianGrant(A, NOW).token, A, NOW)).toBe(true)
  })
  it('reads the cookie on the web and only the header inside a pad request', async () => {
    await expect(requireGuardianGrant(A, NOW)).rejects.toThrow('guardian_grant_required')
    jar.value = issueGuardianGrant(A, NOW).token
    await expect(requireGuardianGrant(A, NOW)).resolves.toBeUndefined()
    await expect(requireGuardianGrant(B, NOW)).rejects.toThrow()
    // 패드 요청 안에서는 쿠키를 보지 않는다.
    await expect(runPlayRequest({ token: 't', childId: null }, () => requireGuardianGrant(A, NOW))).rejects.toThrow()
    await expect(runPlayRequest({ token: 't', childId: null, guardianGrant: jar.value }, () => requireGuardianGrant(A, NOW))).resolves.toBeUndefined()
  })
})

describe('guardian-only server paths need the grant (number gate alone is not enough)', () => {
  const live = () => { vi.useFakeTimers(); vi.setSystemTime(NOW); jar.value = issueGuardianGrant(A, NOW).token }
  it('setKidsDailyLimit: no grant → no service write; grant → saved', async () => {
    await expect(setKidsDailyLimit(childA, 15)).rejects.toThrow('guardian_grant_required')
    expect(rewards.rpc).not.toHaveBeenCalled()
    live()
    await expect(setKidsDailyLimit(childA, 15)).resolves.toMatchObject({ timeBudget: { limitMinutes: 15 } })
    expect(rewards.rpc).toHaveBeenCalledWith('kids_rewards_write', expect.objectContaining({ p_guardian: A, p_child: childA, p_operation: 'limit' }))
  })
  it('setKidsDailyLimit: grant of another account does not open account A', async () => {
    vi.useFakeTimers(); vi.setSystemTime(NOW); jar.value = issueGuardianGrant(B, NOW).token
    await expect(setKidsDailyLimit(childA, 15)).rejects.toThrow()
    expect(rewards.rpc).not.toHaveBeenCalled()
  })
  it('saveChildGrade and exportPlayCarryOver: rejected without grant, other account child rejected even with grant', async () => {
    await expect(saveChildGrade(childA, 3)).rejects.toThrow('guardian_grant_required')
    await expect(exportPlayCarryOver(childA)).rejects.toThrow('guardian_grant_required')
    expect(db.rpc).not.toHaveBeenCalled()
    live()
    await expect(saveChildGrade(childA, 3)).resolves.toBeUndefined()
    await expect(saveChildGrade(childB, 3)).rejects.toThrow('unowned')
    await expect(exportPlayCarryOver(childB)).rejects.toThrow('unowned')
  })
  it('records route: 403 without grant, 403 for another account child, 200 with own grant', async () => {
    const get = (child: string) => recordsGet(new Request(`https://play.example.invalid/everyen/play/records?childId=${child}`))
    expect((await get(childA)).status).toBe(403)
    live()
    expect((await get(childB)).status).toBe(403)
    expect((await get(childA)).status).toBe(200)
  })
})

describe('re-authentication endpoint', () => {
  const origin = 'https://play.example.invalid'
  const post = (body: unknown, headers: Record<string, string> = { origin }) => new Request(`${origin}/everyen/play/guardian-grant`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) })
  it('wrong password and another account password are refused; correct one sets an httpOnly cookie only', async () => {
    const passwordCheck = vi.fn(async (_email: string, password: string) => (password === 'right' ? A : password === 'b-password' ? B : null))
    expect((await guardianGrantPost(post({ password: 'nope' }), { passwordCheck, now: () => NOW })).status).toBe(403)
    expect((await guardianGrantPost(post({ password: 'b-password' }), { passwordCheck, now: () => NOW })).status).toBe(403)
    const ok = await guardianGrantPost(post({ password: 'right' }), { passwordCheck, now: () => NOW })
    expect(ok.status).toBe(200)
    const cookie = ok.headers.get('set-cookie') ?? ''
    expect(cookie).toMatch(/^everyen_play_guardian=v1\./); expect(cookie).toContain('HttpOnly'); expect(cookie).toContain('SameSite=Strict'); expect(cookie).toContain(`Max-Age=${GUARDIAN_GRANT_TTL_SECONDS}`)
    const body = await ok.json() as Record<string, unknown>
    expect(body.active).toBe(true); expect(body.grant).toBeUndefined()
    expect(passwordCheck).toHaveBeenCalledWith('a@example.invalid', 'right')
  })
  it('refuses cross-site cookie posts and locks after five failures', async () => {
    const passwordCheck = vi.fn(async () => null)
    expect((await guardianGrantPost(post({ password: 'x' }, { origin: 'https://evil.invalid' }), { passwordCheck, now: () => NOW })).status).toBe(403)
    expect(passwordCheck).not.toHaveBeenCalled()
    const lockedUser = '55555555-5555-4555-8555-555555555555'
    auth.guardianClient.mockResolvedValue({ db: { auth: { getUser: async () => ({ data: { user: { id: lockedUser, email: 'l@example.invalid' } } }) } }, guardianId: lockedUser })
    for (let i = 0; i < 5; i++) await guardianGrantPost(post({ password: 'x' }), { passwordCheck, now: () => NOW })
    expect((await guardianGrantPost(post({ password: 'x' }), { passwordCheck: async () => lockedUser, now: () => NOW })).status).toBe(429)
  })
  it('pad bearer request receives the grant in the body (no cookie) and fails closed for accounts without email', async () => {
    const ok = await guardianGrantPost(post({ password: 'right' }, { authorization: `Bearer ${'t'.repeat(40)}` }), { passwordCheck: async () => A, now: () => NOW })
    expect(ok.headers.get('set-cookie')).toBeNull()
    const body = await ok.json() as { grant?: string }
    expect(verifyGuardianGrant(body.grant, A, NOW)).toBe(true)
    auth.guardianClient.mockResolvedValue({ db: { auth: { getUser: async () => ({ data: { user: { id: A } } }) } }, guardianId: A })
    expect((await guardianGrantPost(post({ password: 'right' }), { passwordCheck: async () => A, now: () => NOW })).status).toBe(409)
  })
})
