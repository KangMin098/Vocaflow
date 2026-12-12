// apps/web/src/lib/course/__tests__/progress-server.test.ts
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CourseOutcome, CourseSnapshot } from '../model'
const mocks = vi.hoisted(() => ({ snapshot: vi.fn(), client: vi.fn(), auth: vi.fn(), from: vi.fn(), support: vi.fn(), lesson: vi.fn(), eq: vi.fn() }))
vi.mock('server-only', () => ({}))
vi.mock('../actions', () => ({ getCourseSnapshot: mocks.snapshot }))
vi.mock('@/lib/supabase/server', () => ({ createClient: mocks.client }))
vi.mock('../support-actions', () => ({ getCourseSupport: mocks.support }))
vi.mock('../support-lessons', () => ({ getSupportLesson: mocks.lesson }))
import { getCourseProgressSnapshot } from '../progress-server'
let data: CourseSnapshot, rows: Record<string, unknown>[], error: unknown
describe('course progress actual owned evidence', () => {
  beforeEach(() => {
    vi.clearAllMocks(); error = null; rows = []
    data = { viewerId: 'owner', available: true, enrollment: { course_id: 'course', active: true, budget_minutes: 20 }, outcomes: [], courses: [{ id: 'course', title: 'Course', series: 'reading', volume_step: 2, units: [{ id: 'unit', goal: 'Goal', wordTags: [], structureTags: [], steps: [{ id: 'check', activity: 'syntax', materialId: 'article', itemIds: ['item'], minutes: 5 }] }] }] }
    mocks.snapshot.mockImplementation(async () => data)
    mocks.client.mockResolvedValue({ auth: { getUser: mocks.auth }, from: mocks.from })
    mocks.auth.mockResolvedValue({ data: { user: { id: 'owner' } }, error: null })
    mocks.from.mockImplementation(() => { const q = { select: vi.fn(), eq: mocks.eq, in: vi.fn().mockImplementation(async () => ({ data: rows, error })) }; q.select.mockReturnValue(q); q.eq.mockReturnValue(q); return q })
    mocks.lesson.mockReturnValue({}); mocks.support.mockResolvedValue({ ok: true, support: { state: 'waiting' } })
  })
  function referenced() {
    data.outcomes = [{ attempt_id: 'attempt', course_id: 'course', unit_id: 'unit', step_id: 'check', activity: 'syntax', status: 'paused', elapsed_ms: 0, resume: { index: 0, itemId: 'item' }, evidence: [{ itemId: 'item', recordId: 'receipt' }], revision: 1, updated_at: '2026-12-07T00:00:00Z' } satisfies CourseOutcome]
    rows = [{ id: 'receipt', user_id: 'owner', dcp_item_id: 'item', text_id: 'article', is_correct: false }]
  }
  it('returns no enrollment without pretending an inactive course has zero progress', async () => {
    data.enrollment = null
    expect(await getCourseProgressSnapshot()).toMatchObject({ available: true, course: null })
    expect(mocks.client).not.toHaveBeenCalled()
  })
  it('denies account swap before receipt query', async () => {
    mocks.auth.mockResolvedValue({ data: { user: { id: 'other' } }, error: null })
    expect((await getCourseProgressSnapshot()).available).toBe(false)
    expect(mocks.from).not.toHaveBeenCalled()
  })
  it('reads actual owner/item/article receipt and reuses bound support loader', async () => {
    referenced()
    expect((await getCourseProgressSnapshot()).course!.units[0].check).toMatchObject({ state: 'recorded', correct: 0, total: 1 })
    expect(mocks.eq).toHaveBeenCalledWith('user_id', 'owner')
    expect(mocks.support).toHaveBeenCalledWith('owner', 'course', 'unit')
  })
  it('does not diagnose a cause from a correct item or completion alone', async () => {
    referenced(); rows[0].is_correct = true
    expect((await getCourseProgressSnapshot()).course!.units[0].check.correct).toBe(1)
    expect(mocks.support).not.toHaveBeenCalled()
  })
  it.each(['user_id', 'dcp_item_id', 'text_id'])('rejects receipt binding mismatch %s without hiding navigation', async field => {
    referenced(); rows[0][field] = 'other'
    const result = await getCourseProgressSnapshot()
    expect(result).toMatchObject({ available: true, evidenceAvailable: false })
    expect(result.course!.units[0].check.state).toBe('unavailable')
    expect(mocks.support).not.toHaveBeenCalled()
  })
  it('marks missing/query-failed evidence unavailable rather than false correctness', async () => {
    referenced(); error = { message: 'denied' }
    expect((await getCourseProgressSnapshot()).course!.units[0].check.state).toBe('unavailable')
    error = null; rows = []
    expect((await getCourseProgressSnapshot()).evidenceAvailable).toBe(false)
  })
  it('keeps support-read failure separate from existing verified check result', async () => {
    referenced(); mocks.support.mockResolvedValue({ ok: false, error: 'content changed' })
    const result = await getCourseProgressSnapshot()
    expect(result.course!.units[0].check).toMatchObject({ state: 'recorded', support: { state: 'unavailable' } })
    expect(result.evidenceAvailable).toBe(false)
  })
})
