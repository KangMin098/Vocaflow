// apps/web/src/app/kids/_data/__tests__/profile-actions.test.ts
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { ALLOWED_EVENTS, kidsPropsValid } from '@/lib/analytics/events'

const mocks = vi.hoisted(() => ({ getUser: vi.fn(), from: vi.fn(), rpc: vi.fn(), cookies: vi.fn(), revalidate: vi.fn() }))
vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({ auth: { getUser: mocks.getUser }, from: mocks.from, rpc: mocks.rpc }) }))
vi.mock('next/headers', () => ({ cookies: mocks.cookies }))
vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidate }))
vi.mock('../load-course', () => ({ loadKidsCourse: async () => ({ course: null, reason: 'content_pending' }) }))
import { createKidsProfile, selectKidsProfile, saveKidsProgress } from '../../actions'

describe('guardian account boundary', () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.getUser.mockResolvedValue({ data: { user: { id: 'guardian' } }, error: null }) })
  it('rejects unauthenticated writes before reading or writing profiles', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null }, error: null })
    await expect(createKidsProfile({ name: '아이', avatar: 'seed', guardianConsent: true })).rejects.toThrow('로그인')
    expect(mocks.from).not.toHaveBeenCalled()
  })
  it('requires explicit guardian consent before creating a row', async () => {
    await expect(createKidsProfile({ name: '아이', avatar: 'seed', guardianConsent: false })).rejects.toThrow('동의')
    expect(mocks.from).not.toHaveBeenCalled()
    expect(mocks.rpc).not.toHaveBeenCalled()
  })
  it('uses the acknowledgement RPC without a caller-controlled owner or timestamp', async () => {
    mocks.rpc.mockResolvedValue({ data: '11111111-1111-4111-8111-111111111111', error: null })
    mocks.cookies.mockResolvedValue({ set: vi.fn() })
    await createKidsProfile({ name: ' 아이 ', avatar: 'seed', guardianConsent: true })
    expect(mocks.rpc).toHaveBeenCalledWith('create_kids_child_profile', { p_display_name: '아이', p_avatar: 'seed', p_guardian_consent: true })
    expect(mocks.from).not.toHaveBeenCalled()
  })
  it('does not select or write progress for an unowned child', async () => {
    const query = { select: vi.fn(), eq: vi.fn(), maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }) }
    query.select.mockReturnValue(query); query.eq.mockReturnValue(query); mocks.from.mockReturnValue(query)
    const id = '11111111-1111-4111-8111-111111111111'
    await expect(selectKidsProfile({ id, name: 'ignored', avatar: 'seed' })).rejects.toThrow('확인')
    expect(query.eq).toHaveBeenCalledWith('guardian_id', 'guardian')
    expect(mocks.cookies).not.toHaveBeenCalled()
    await expect(saveKidsProgress(id, 'course', '1', 1)).rejects.toThrow('확인')
    expect(mocks.from.mock.calls.every(([table]) => table === 'kids_child_profiles')).toBe(true)
  })
  it('keeps progress child ownership in the DB as well as the server action', () => {
    const sql = readFileSync(resolve(process.cwd(), '../../supabase/migrations/20261207140000_kids_profiles_progress.sql'), 'utf8')
    expect(sql).toContain('FOREIGN KEY (child_id, guardian_id) REFERENCES public.kids_child_profiles(id, guardian_id)')
    expect(sql.match(/ENABLE ROW LEVEL SECURITY/g)).toHaveLength(2)
    expect(sql).not.toMatch(/FOR DELETE|GRANT[^;]*DELETE|service_role/i)
    expect(sql).toContain('REVOKE INSERT, UPDATE, DELETE ON public.kids_child_profiles FROM authenticated')
    expect(sql).toContain('p_guardian_consent IS DISTINCT FROM true')
    expect(sql).not.toContain('guardian_consent_at timestamptz NOT NULL DEFAULT')
    expect(sql).toContain('greatest(OLD.activity_index, NEW.activity_index)')
    expect(sql).toContain('BEFORE UPDATE ON public.kids_course_progress')
  })
  it('rejects profile names or ids in analytics', () => {
    expect(kidsPropsValid('kids_action', { action: 'listen', activity: 'book' })).toBe(true)
    expect(kidsPropsValid('kids_action', { action: 'listen', activity: 'book', name: 'child' })).toBe(false)
    expect(kidsPropsValid('kids_viewed', { surface: 'child-name' })).toBe(false)
    const sql = readFileSync(resolve(process.cwd(), '../../supabase/migrations/20261207141000_kids_analytics_events.sql'), 'utf8')
    for (const event of ['kids_viewed', 'kids_action']) { expect(ALLOWED_EVENTS).toContain(event); expect(sql).toContain(event) }
  })
})
