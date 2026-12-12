// apps/web/src/app/kids/_data/__tests__/rewards-server.test.ts
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { KIDS_COURSES } from '../catalog'
const mocks = vi.hoisted(() => ({ context: vi.fn(), from: vi.fn(), eq: vi.fn() }))
vi.mock('server-only', () => ({}))
vi.mock('../curriculum-server', () => ({ kidsCurriculumContext: mocks.context }))
import { kidsRewardsContext, loadKidsRewards } from '../rewards-server'
type Row = Record<string, unknown>
let tables: Record<string, Row[]>, errors: Record<string, unknown>, missingCount: boolean
const child = 'child', guardian = 'guardian', now = new Date('2026-12-07T03:00:00Z')
const owned = (row: Row) => ({ child_id: child, guardian_id: guardian, ...row })

describe('Kids rewards owner-bound snapshot', () => {
  beforeEach(() => {
    vi.clearAllMocks(); vi.stubEnv('KIDS_REWARDS_ENABLED', '1'); tables = {}; errors = {}; missingCount = false
    mocks.context.mockResolvedValue({ db: { from: mocks.from }, guardianId: guardian, progress: [], quizzes: [], state: { status: 'course', unitId: 'sky-things', dayInUnit: 1, courseId: KIDS_COURSES[0].id, activityIndex: 0, completedCourseIds: [], quizAttemptNo: 1 } })
    mocks.from.mockImplementation((table: string) => {
      const rows = tables[table] ?? []
      const result = { data: rows, count: missingCount ? null : rows.length, error: errors[table] ?? null }
      const query = { select: vi.fn(), eq: mocks.eq, order: vi.fn(), gte: vi.fn(), range: vi.fn().mockResolvedValue(result), maybeSingle: vi.fn().mockResolvedValue({ ...result, data: rows[0] ?? null }), then: (resolve: (value: unknown) => unknown) => Promise.resolve(result).then(resolve) }
      query.select.mockReturnValue(query); query.eq.mockReturnValue(query); query.order.mockReturnValue(query); query.gte.mockReturnValue(query)
      return query
    })
  })
  afterEach(() => { vi.unstubAllEnvs() })
  it('is default off and authenticates through the existing curriculum gate before queries', async () => {
    vi.stubEnv('KIDS_REWARDS_ENABLED', '')
    expect((await loadKidsRewards(child)).available).toBe(false)
    expect(mocks.context).not.toHaveBeenCalled()
    vi.stubEnv('KIDS_REWARDS_ENABLED', '1'); mocks.context.mockRejectedValue(new Error('ownership/source unavailable'))
    await expect(kidsRewardsContext(child, now)).rejects.toThrow('ownership')
    expect(mocks.from).not.toHaveBeenCalled()
  })
  it('reads each ledger with both child and guardian filters', async () => {
    const result = await kidsRewardsContext(child, now)
    expect(result.state).toMatchObject({ available: true, balance: 0, timeBudget: { limitMinutes: 30 } })
    expect(mocks.eq).toHaveBeenCalledWith('child_id', child)
    expect(mocks.eq).toHaveBeenCalledWith('guardian_id', guardian)
  })
  it('fails closed on missing tables and unknown exact counts', async () => {
    errors.kids_course_starts = { code: '42P01' }
    expect((await loadKidsRewards(child)).available).toBe(false)
    errors = {}; missingCount = true
    expect((await loadKidsRewards(child)).available).toBe(false)
  })
  it('rejects cross-owner and noncanonical starts rather than allowing continuation', async () => {
    tables.kids_course_starts = [owned({ course_id: KIDS_COURSES[0].id, revision: '1', started_at: now.toISOString(), guardian_id: 'other' })]
    await expect(kidsRewardsContext(child, now)).rejects.toThrow()
    tables.kids_course_starts[0].guardian_id = guardian; tables.kids_course_starts[0].revision = '2'
    await expect(kidsRewardsContext(child, now)).rejects.toThrow()
  })
  it('validates raw ordered book pages and the completion receipt', async () => {
    tables.kids_book_reads = [owned({ read_id: 'read', course_id: KIDS_COURSES[0].id, revision: '1', book_id: 'sun-moon', page_count: 1, opened_at: now.toISOString(), completed_at: now.toISOString(), page_receipts: [{ page: 0, at: now.toISOString() }] })]
    expect((await kidsRewardsContext(child, now)).state.earnedStars).toBe(1)
    tables.kids_book_reads[0].page_receipts = [{ page: 1, at: now.toISOString() }]
    await expect(kidsRewardsContext(child, now)).rejects.toThrow()
    tables.kids_book_reads[0].page_receipts = [{ page: 0, at: '2026-12-06T00:00:00Z' }]
    await expect(kidsRewardsContext(child, now)).rejects.toThrow()
  })
  it('rejects inflated usage receipts and malformed equipment', async () => {
    tables.kids_usage_receipts = [owned({ session_id: 's', sequence: 1, active: true, received_at: now.toISOString(), interval_start: '2026-12-07T02:00:00Z', interval_end: now.toISOString() })]
    await expect(kidsRewardsContext(child, now)).rejects.toThrow('interval')
    tables.kids_usage_receipts = []; tables.kids_guardian_settings = [owned({ daily_limit: 30, equipped: [] })]
    await expect(kidsRewardsContext(child, now)).rejects.toThrow()
  })
})
