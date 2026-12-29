// apps/web/src/app/kids/_data/__tests__/rewards-actions.test.ts
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { KIDS_COURSES } from '../catalog'
import { unavailableKidsRewards, type KidsBookReceipt } from '../rewards'
const mocks = vi.hoisted(() => ({ context: vi.fn(), load: vi.fn(), enabled: vi.fn(), guardian: vi.fn(), owned: vi.fn(), rpc: vi.fn(), admin: vi.fn(), course: vi.fn(), from: vi.fn(), invalidate: vi.fn() }))
vi.mock('server-only', () => ({}))
vi.mock('next/cache', () => ({ revalidatePath: mocks.invalidate }))
vi.mock('../rewards-server', () => ({ kidsRewardsContext: mocks.context, loadKidsRewards: mocks.load, kidsRewardsEnabled: mocks.enabled, REWARDS_ERROR: 'Rewards unavailable' }))
vi.mock('../profiles', () => ({ guardianClient: mocks.guardian, ownedChild: mocks.owned, UUID: /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i }))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: mocks.admin }))
vi.mock('../load-course', () => ({ loadKidsCourse: mocks.course }))
// 보호자 재확인 권한(R64) — 여기서는 통과시킨다. 거절 경로는 guardian-grant-r64.test.ts
vi.mock('../guardian-grant', () => ({ requireGuardianGrant: async () => undefined }))
import { beginKidsBookRead, beginKidsCourse, beginKidsUsage, equipKidsRoomItem, purchaseKidsRoomItem, recordKidsBookPage, recordKidsUsage, reloadKidsRewards, setKidsDailyLimit } from '../rewards-actions'
const now = new Date('2026-12-07T03:00:00Z'), child = 'child', guardian = 'guardian'
const reference = '10000000-0000-4000-8000-000000000001', course = KIDS_COURSES[0]
function bookRead(courseIndex = 0, pages = 0, readId = reference): KidsBookReceipt {
  const selected = KIDS_COURSES[courseIndex], count = courseIndex === 0 ? 1 : 5
  return { read_id: readId, course_id: selected.id, revision: '1', book_id: courseIndex === 0 ? 'sun-moon' : selected.unitId!, page_count: count, page_receipts: Array.from({ length: pages }, (_, page) => ({ page, at: now.toISOString() })), opened_at: now.toISOString(), completed_at: pages === count ? now.toISOString() : null }
}
function context() {
  const state = unavailableKidsRewards(now)
  state.available = true; state.balance = 10; state.timeBudget.mayStartCourse = true; state.timeBudget.mayStartFreeActivity = true; state.timeBudget.mayContinueCourse = true
  return { guardianId: guardian, state, books: [] as KidsBookReceipt[], starts: [] as { course_id: string; revision: string; started_at: string }[], progress: [] as { course_id: string; revision: string; activity_index: number }[], curriculumState: { status: 'course', courseId: course.id } }
}
let initial: ReturnType<typeof context>, actual: ReturnType<typeof context>

describe('Kids reward mutations', () => {
  afterEach(()=>{vi.unstubAllEnvs()})
  beforeEach(() => {
    vi.stubEnv('PLAY_BUNDLES_ENABLED', '')
    vi.clearAllMocks(); initial = context(); actual = context()
    mocks.context.mockImplementation(async () => initial); mocks.load.mockResolvedValue(initial.state); mocks.enabled.mockReturnValue(true)
    mocks.guardian.mockResolvedValue({ db: { from: mocks.from }, guardianId: guardian }); mocks.owned.mockResolvedValue(undefined)
    mocks.admin.mockReturnValue({ rpc: mocks.rpc }); mocks.rpc.mockResolvedValue({ data: { saved: true }, error: null })
    mocks.course.mockImplementation(async (id: string) => ({ course: KIDS_COURSES.find(c => c.id === id), reason: 'ready' }))
    mocks.from.mockImplementation(() => {
      const query = { select: vi.fn(), eq: vi.fn(), maybeSingle: vi.fn().mockResolvedValue({ data: { active: true }, error: null }) }
      query.select.mockReturnValue(query); query.eq.mockReturnValue(query); return query
    })
  })
  function confirmed() { mocks.context.mockResolvedValueOnce(initial).mockResolvedValueOnce(actual) }
  it('opens an approved future published book only in the independent library rollout',async()=>{
    vi.stubEnv('PLAY_BUNDLES_ENABLED','1')
    const selected=KIDS_COURSES[5]
    actual.books=[bookRead(5)];confirmed()
    expect(await beginKidsBookRead(child,selected.id,'1',reference)).toEqual({readId:reference,pageIndex:0})
    expect(mocks.rpc).toHaveBeenCalledWith('play_rewards_write',expect.objectContaining({p_operation:'book_begin',p_key:selected.id}))
    initial.state.timeBudget.mayStartFreeActivity=false
    await expect(beginKidsBookRead(child,selected.id,'1',reference)).rejects.toThrow('내일')
  })
  it('exports reload action and never remounts active book or room with layout invalidation', async () => {
    expect(await reloadKidsRewards(child)).toBe(initial.state)
    actual.state.purchasedItemIds = ['shell-seat']; confirmed()
    await purchaseKidsRoomItem(child, 'shell-seat')
    expect(mocks.invalidate).not.toHaveBeenCalled()
  })
  it('authenticates and checks owned child before service write; rejects account swap', async () => {
    mocks.guardian.mockResolvedValue({ db: {}, guardianId: 'other' })
    await expect(purchaseKidsRoomItem(child, 'shell-seat')).rejects.toThrow()
    expect(mocks.admin).not.toHaveBeenCalled()
    mocks.guardian.mockResolvedValue({ db: {}, guardianId: guardian }); mocks.owned.mockRejectedValue(new Error('unowned'))
    await expect(purchaseKidsRoomItem(child, 'shell-seat')).rejects.toThrow('unowned')
    expect(mocks.admin).not.toHaveBeenCalled()
  })
  it('rejects unknown or unaffordable purchases before RPC and replays owned items', async () => {
    await expect(purchaseKidsRoomItem(child, 'fake')).rejects.toThrow()
    initial.state.balance = 0
    await expect(purchaseKidsRoomItem(child, 'shell-seat')).rejects.toThrow()
    initial.state.purchasedItemIds = ['shell-seat']
    expect(await purchaseKidsRoomItem(child, 'shell-seat')).toBe(initial.state)
    expect(mocks.rpc).not.toHaveBeenCalled()
  })
  it('sends only canonical item ID and requires actual post-write receipt', async () => {
    await expect(purchaseKidsRoomItem(child, 'shell-seat')).rejects.toThrow()
    expect(mocks.rpc).toHaveBeenCalledWith('kids_rewards_write', { p_guardian: guardian, p_child: child, p_operation: 'purchase', p_key: 'shell-seat' })
    actual.state.purchasedItemIds = ['shell-seat']; confirmed()
    expect((await purchaseKidsRoomItem(child, 'shell-seat')).purchasedItemIds).toEqual(['shell-seat'])
  })
  it('does not return success after RPC error or post-write account change', async () => {
    mocks.rpc.mockResolvedValueOnce({ error: { message: 'unavailable' } })
    await expect(purchaseKidsRoomItem(child, 'shell-seat')).rejects.toThrow()
    actual.guardianId = 'other'; actual.state.purchasedItemIds = ['shell-seat']; confirmed()
    await expect(purchaseKidsRoomItem(child, 'shell-seat')).rejects.toThrow()
  })
  it('enforces equipment ownership/slot and closed guardian limits', async () => {
    await expect(equipKidsRoomItem(child, 'shell-seat', 'seat')).rejects.toThrow()
    initial.state.purchasedItemIds = ['shell-seat']
    await expect(equipKidsRoomItem(child, 'shell-seat', 'lamp')).rejects.toThrow()
    await expect(setKidsDailyLimit(child, 60 as 30)).rejects.toThrow()
    expect(mocks.rpc).not.toHaveBeenCalled()
    actual.state.timeBudget.limitMinutes = 15; confirmed()
    expect((await setKidsDailyLimit(child, 15)).timeBudget.limitMinutes).toBe(15)
  })
  it('records course start once and permits cursor-zero resume at the time limit', async () => {
    actual.starts = [{ course_id: course.id, revision: '1', started_at: now.toISOString() }]; confirmed()
    await beginKidsCourse(child, course.id, '1')
    expect(mocks.rpc).toHaveBeenCalledWith('kids_rewards_write', expect.objectContaining({ p_operation: 'course_begin' }))
    initial.starts = actual.starts; initial.state.timeBudget.mayContinueCourse = false
    await beginKidsCourse(child, course.id, '1')
    expect(mocks.rpc).toHaveBeenCalledTimes(1)
  })
  it('blocks new course past limit, future identity and unavailable source', async () => {
    initial.state.timeBudget.mayContinueCourse = false
    await expect(beginKidsCourse(child, course.id, '1')).rejects.toThrow()
    await expect(beginKidsCourse(child, KIDS_COURSES[1].id, '1')).rejects.toThrow()
    mocks.course.mockResolvedValue({ course: null })
    await expect(beginKidsCourse(child, course.id, '1')).rejects.toThrow()
    expect(mocks.rpc).not.toHaveBeenCalled()
  })
  it('allows current home book before course progress, but rejects future book', async () => {
    actual.books = [bookRead()]; confirmed()
    await beginKidsBookRead(child, course.id, '1', reference)
    expect(mocks.rpc).toHaveBeenCalledWith('kids_rewards_write', expect.objectContaining({ p_operation: 'book_begin' }))
    await expect(beginKidsBookRead(child, KIDS_COURSES[1].id, '1', reference)).rejects.toThrow()
  })
  it('blocks new free book at limit but permits finishing actual course book activity', async () => {
    initial.state.timeBudget.mayStartFreeActivity = false
    await expect(beginKidsBookRead(child, course.id, '1', reference)).rejects.toThrow()
    initial.progress = [{ course_id: course.id, revision: '1', activity_index: 4 }]
    actual.books = [bookRead()]; confirmed()
    await beginKidsBookRead(child, course.id, '1', reference)
    expect(mocks.rpc).toHaveBeenCalledTimes(1)
  })
  it('resumes latest unfinished same-course book at its next unconfirmed page even after limit', async () => {
    const selected = KIDS_COURSES[5], older = bookRead(5, 1), latest = bookRead(5, 3, '10000000-0000-4000-8000-000000000002')
    older.opened_at = '2026-12-06T03:00:00Z'
    initial.curriculumState.courseId = selected.id; initial.books = [latest, older, bookRead(6, 4, '10000000-0000-4000-8000-000000000003')]
    initial.state.timeBudget.mayStartFreeActivity = false
    expect(await beginKidsBookRead(child, selected.id, '1', '10000000-0000-4000-8000-000000000004')).toEqual({ readId: latest.read_id, pageIndex: 3 })
    expect(mocks.rpc).not.toHaveBeenCalled()
  })
  it('prioritizes exact read ID over a newer unfinished read', async () => {
    initial.curriculumState.courseId = KIDS_COURSES[5].id
    initial.books = [bookRead(5, 2), bookRead(5, 4, '10000000-0000-4000-8000-000000000002')]
    initial.books[1].opened_at = '2026-12-07T04:00:00Z'
    expect(await beginKidsBookRead(child, KIDS_COURSES[5].id, '1', reference)).toEqual({ readId: reference, pageIndex: 2 })
    expect(mocks.rpc).not.toHaveBeenCalled()
  })
  it('resumes a completed final book at last page when course completion is still pending', async () => {
    const selected = KIDS_COURSES[5], completed = bookRead(5, 5)
    initial.curriculumState.courseId = selected.id; initial.books = [completed]
    initial.progress = [{ course_id: selected.id, revision: '1', activity_index: 4 }]
    initial.state.timeBudget.mayStartFreeActivity = false
    expect(await beginKidsBookRead(child, selected.id, '1', '10000000-0000-4000-8000-000000000002')).toEqual({ readId: reference, pageIndex: 4 })
    expect(await recordKidsBookPage(child, selected.id, '1', reference, 4)).toBe(initial.state)
    expect(mocks.rpc).not.toHaveBeenCalled()
  })
  it('starts a fresh free replay after completed book and completed course', async () => {
    const proposed = '10000000-0000-4000-8000-000000000002'
    initial.books = [bookRead(0, 1)]; initial.progress = [{ course_id: course.id, revision: '1', activity_index: 5 }]
    actual.books = [...initial.books, bookRead(0, 0, proposed)]; confirmed()
    expect(await beginKidsBookRead(child, course.id, '1', proposed)).toEqual({ readId: proposed, pageIndex: 0 })
    expect(mocks.rpc).toHaveBeenCalledWith('kids_rewards_write', expect.objectContaining({ p_operation: 'book_begin', p_reference: proposed }))
  })
  it('never resumes another course even when it shares the same authored book', async () => {
    const selected = KIDS_COURSES[5]
    initial.curriculumState.courseId = selected.id; initial.books = [bookRead(6, 3)]
    initial.state.timeBudget.mayStartFreeActivity = false
    await expect(beginKidsBookRead(child, selected.id, '1', '10000000-0000-4000-8000-000000000002')).rejects.toThrow()
    await expect(beginKidsBookRead(child, selected.id, '1', reference)).rejects.toThrow()
    expect(mocks.rpc).not.toHaveBeenCalled()
  })
  it('requires open book, ordered page and actual confirmed page; repeated page is idempotent', async () => {
    await expect(recordKidsBookPage(child, course.id, '1', reference, 0)).rejects.toThrow()
    const read: KidsBookReceipt = { read_id: reference, course_id: course.id, revision: '1', book_id: 'sun-moon', page_count: 1, page_receipts: [], opened_at: now.toISOString(), completed_at: null }
    initial.books = [read]; actual.books = [{ ...read, page_receipts: [{ page: 0, at: now.toISOString() }], completed_at: now.toISOString() }]
    await expect(recordKidsBookPage(child, course.id, '1', reference, 1)).rejects.toThrow()
    confirmed(); await recordKidsBookPage(child, course.id, '1', reference, 0)
    initial.books = actual.books
    await recordKidsBookPage(child, course.id, '1', reference, 0)
    expect(mocks.rpc).toHaveBeenCalledTimes(1)
    expect(mocks.invalidate).not.toHaveBeenCalled()
  })
  it('requires explicit rollout and UUID usage session; never accepts client timestamps', async () => {
    mocks.enabled.mockReturnValue(false)
    await expect(beginKidsUsage(child, reference)).rejects.toThrow()
    mocks.enabled.mockReturnValue(true)
    await expect(beginKidsUsage(child, 'fake')).rejects.toThrow()
    expect(mocks.rpc).not.toHaveBeenCalled()
    mocks.rpc.mockResolvedValue({ data: { sessionId: reference, nextSequence: 1 }, error: null })
    expect(await beginKidsUsage(child, reference)).toEqual({ sessionId: reference, nextSequence: 1 })
    expect(mocks.rpc).toHaveBeenCalledWith('kids_rewards_write', { p_guardian: guardian, p_child: child, p_operation: 'usage_begin', p_reference: reference })
  })
  it('validates heartbeat sequence, confirms raw active value, and returns actual budget', async () => {
    await expect(recordKidsUsage(child, reference, 0, true)).rejects.toThrow()
    await expect(recordKidsUsage(child, reference, 1, 'true' as unknown as boolean)).rejects.toThrow()
    expect(await recordKidsUsage(child, reference, 1, true)).toBe(initial.state.timeBudget)
    expect(mocks.rpc).toHaveBeenCalledWith('kids_rewards_write', { p_guardian: guardian, p_child: child, p_operation: 'usage_tick', p_reference: reference, p_index: 1, p_active: true })
    await expect(recordKidsUsage(child, reference, 2, false)).rejects.toThrow()
  })
})
