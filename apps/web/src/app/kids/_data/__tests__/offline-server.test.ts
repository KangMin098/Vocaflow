// apps/web/src/app/kids/_data/__tests__/offline-server.test.ts
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { KIDS_COURSES } from '../catalog'
import { expectedActivityResponse } from '@/components/kids/contracts'
const mocks = vi.hoisted(() => ({ context: vi.fn(), load: vi.fn(), save: vi.fn(), enabled: vi.fn(), read: vi.fn(), auth: vi.fn(), owned: vi.fn(), file: vi.fn(), rewards: vi.fn(), rewardsEnabled: vi.fn() }))
vi.mock('server-only', () => ({}))
vi.mock('../curriculum-server', () => ({ kidsCurriculumContext: mocks.context }))
vi.mock('../load-course', () => ({ loadKidsCourse: mocks.load }))
vi.mock('../bundle-server', () => ({ playBundlesEnabled: mocks.enabled }))
vi.mock('../rewards-server', () => ({ kidsRewardsContext: mocks.rewards, kidsRewardsEnabled: mocks.rewardsEnabled }))
vi.mock('../../actions', () => ({ saveKidsProgress: mocks.save }))
vi.mock('../profiles', () => ({ UUID: /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12}$/i, guardianClient: mocks.auth, ownedChild: mocks.owned }))
vi.mock('node:fs/promises', () => ({ readFile: mocks.file }))
import { offlineReceipt, preparePlayOffline, syncPlayOffline } from '../offline-server'
import { GET } from '@/app/everyen/play/offline-data/route'
import { POST } from '@/app/everyen/play/offline-sync/route'

const child = '11111111-1111-4111-8111-111111111111'
const guardian = '22222222-2222-4222-8222-222222222222'
const now = new Date('2026-12-08T01:00:00Z')
const course = KIDS_COURSES[0]
const activity = course.activities[0]
const attempt = { activityId: activity.id, kind: activity.kind, assisted: false, firstCorrect: true, firstResponse: expectedActivityResponse(activity)! }
const input = () => ({ guardianId: guardian, childId: child, courseId: course.id, revision: course.revision, attempts: [{ index: 1, attempt }] })
let stored: Record<string, unknown> | null
let state: Record<string, unknown>
function row(response = offlineReceipt(activity, attempt)) { return { child_id: child, guardian_id: guardian, course_id: course.id, revision: course.revision, activity_id: activity.id, activity_index: 1, response } }
function request(body: unknown = input(), extra: Record<string, string> = {}) { return new Request('http://localhost/everyen/play/offline-sync', { method: 'POST', headers: { origin: 'http://localhost', 'content-type': 'application/json', ...extra }, body: JSON.stringify(body) }) }

beforeEach(() => {
  vi.clearAllMocks(); stored = null
  state = { status: 'course', courseId: course.id, courseRevision: course.revision, activityIndex: 0 }
  const query = { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), maybeSingle: mocks.read }
  const db = { from: vi.fn(() => query) }
  mocks.context.mockImplementation(async () => ({ guardianId: guardian, db, state, catalog: { courses: KIDS_COURSES } }))
  mocks.enabled.mockReturnValue(true)
  mocks.rewardsEnabled.mockReturnValue(false)
  mocks.load.mockImplementation(async (id: string) => ({ course: KIDS_COURSES.find(item => item.id === id) ?? null }))
  mocks.file.mockResolvedValue(Buffer.from('reviewed media'))
  mocks.read.mockImplementation(async () => ({ data: stored, error: null }))
  mocks.save.mockImplementation(async () => { stored = row() })
  mocks.auth.mockResolvedValue({ db, guardianId: guardian })
  mocks.owned.mockResolvedValue(undefined)
})
afterEach(() => { vi.restoreAllMocks() })

describe('owned offline preparation', () => {
  it('prepares source-vetted current and same-unit next materials with actual media digests', async () => {
    const result = await preparePlayOffline(child, now)
    expect(result).toMatchObject({ version: 1, childId: child, guardianId: guardian, preparedAt: now.toISOString(), serverDate: '2026-12-08', current: { course, initialIndex: 0 }, next: KIDS_COURSES[1] })
    expect(result.assets.length).toBeGreaterThan(0)
    expect(result.assets.every(asset => asset.bytes === 14 && /^[0-9a-f]{64}$/.test(asset.sha256))).toBe(true)
    expect(new Set(result.assets.map(asset => asset.path)).size).toBe(result.assets.length)
  })
  it.each(['quiz', 'support', 'complete', 'unavailable'])('does not authorize course materials while %s', async status => {
    state.status = status
    expect(await preparePlayOffline(child, now)).toMatchObject({ current: null, next: null })
  })
  it('never preloads across a unit quiz or promotion boundary', async () => {
    state = { status: 'done_today', courseId: KIDS_COURSES[4].id }
    expect(await preparePlayOffline(child, now)).toMatchObject({ current: null, next: null })
    state = { status: 'course', courseId: course.id, promotionLevelId: 'boundary' }
    expect(await preparePlayOffline(child, now)).toMatchObject({ current: null, next: null })
  })
  it('fails closed when dictionary or media source is unavailable', async () => {
    mocks.load.mockResolvedValue({ course: null })
    await expect(preparePlayOffline(child, now)).rejects.toMatchObject({ status: 503 })
    mocks.load.mockResolvedValue({ course }); mocks.file.mockRejectedValue(new Error('missing'))
    await expect(preparePlayOffline(child, now)).rejects.toThrow('missing')
  })
  it('honors the server course time gate before preparing an active course', async () => {
    mocks.rewardsEnabled.mockReturnValue(true)
    mocks.rewards.mockResolvedValue({ guardianId: guardian, state: { timeBudget: { mayContinueCourse: false } } })
    expect((await preparePlayOffline(child, now)).current).toBeNull()
  })
})

describe('immutable offline synchronization', () => {
  it('delegates grading/save to existing server action and acknowledges verified raw evidence', async () => {
    expect(await syncPlayOffline(input(), now)).toEqual({ acknowledged: [1], serverDate: '2026-12-08' })
    expect(mocks.save).toHaveBeenCalledWith(child, course.id, course.revision, 1, attempt)
    expect(mocks.read).toHaveBeenCalledTimes(2)
  })
  it('replays an identical receipt without another write', async () => {
    stored = row()
    expect((await syncPlayOffline(input(), now)).acknowledged).toEqual([1])
    expect(mocks.save).not.toHaveBeenCalled()
  })
  it('ignores client firstCorrect when deriving canonical evidence', () => {
    expect(offlineReceipt(activity, { ...attempt, firstCorrect: false })).toEqual(offlineReceipt(activity, attempt))
  })
  it.each(['firstResponse', 'assisted', 'kind', 'correct'])('does not acknowledge a conflicting %s', async field => {
    const receipt = offlineReceipt(activity, attempt)
    stored = row({ ...receipt, [field]: field === 'firstResponse' ? ['moon'] : field === 'kind' ? 'book' : !receipt[field] })
    await expect(syncPlayOffline(input(), now)).rejects.toMatchObject({ status: 409 })
    expect(mocks.save).not.toHaveBeenCalled()
  })
  it('detects another device response that won the write race', async () => {
    mocks.save.mockImplementation(async () => { stored = row({ ...offlineReceipt(activity, attempt), assisted: true }) })
    await expect(syncPlayOffline(input(), now)).rejects.toMatchObject({ status: 409 })
  })
  it('does not acknowledge a bare save acknowledgement or owner mismatch', async () => {
    mocks.save.mockResolvedValue(undefined)
    await expect(syncPlayOffline(input(), now)).rejects.toMatchObject({ status: 409 })
    stored = { ...row(), guardian_id: child }
    await expect(syncPlayOffline(input(), now)).rejects.toMatchObject({ status: 409 })
  })
  it('preserves daily/time gates and the queue on server rejection', async () => {
    mocks.save.mockRejectedValue(new Error('One course per KST day'))
    await expect(syncPlayOffline(input(), now)).rejects.toThrow('One course per KST day')
  })
  it('never transfers a queued receipt to a different authenticated guardian', async () => {
    await expect(syncPlayOffline({ ...input(), guardianId: child }, now)).rejects.toMatchObject({ status: 403 })
    expect(mocks.save).not.toHaveBeenCalled()
  })
  it('rejects reordered, oversized, malformed or unapproved attempts before writing', async () => {
    for (const attempts of [[], Array(8).fill(input().attempts[0]), [{ index: 1, attempt }, { index: 3, attempt }], [{ index: 1, attempt: { ...attempt, firstResponse: ['private text'] } }]]) {
      await expect(syncPlayOffline({ ...input(), attempts }, now)).rejects.toMatchObject({ status: 400 })
    }
    expect(mocks.save).not.toHaveBeenCalled()
  })
})

describe('offline HTTP security', () => {
  it('requires authentication and ownership on both routes', async () => {
    mocks.auth.mockRejectedValue(new Error('auth'))
    expect((await GET(new Request(`http://localhost/everyen/play/offline-data?childId=${child}`))).status).toBe(401)
    expect((await POST(request())).status).toBe(401)
    mocks.auth.mockResolvedValue({ db: {}, guardianId: guardian }); mocks.owned.mockRejectedValue(new Error('owner'))
    expect((await GET(new Request(`http://localhost/everyen/play/offline-data?childId=${child}`))).status).toBe(403)
    expect((await POST(request())).status).toBe(403)
    expect(mocks.save).not.toHaveBeenCalled()
  })
  it('rejects foreign origins, wrong content type, malformed JSON and oversized bytes', async () => {
    expect((await POST(request(input(), { origin: 'https://foreign.example' }))).status).toBe(403)
    expect((await POST(request(input(), { 'content-type': 'text/plain' }))).status).toBe(415)
    expect((await POST(new Request('http://localhost/everyen/play/offline-sync', { method: 'POST', headers: { origin: 'http://localhost', 'content-type': 'application/json' }, body: '{' }))).status).toBe(400)
    expect((await POST(request({ ...input(), padding: 'a'.repeat(17000) }))).status).toBe(413)
    expect(mocks.save).not.toHaveBeenCalled()
  })
  it('marks success and failure responses private and no-store', async () => {
    const success = await POST(request())
    expect(success.status).toBe(200)
    expect(success.headers.get('cache-control')).toContain('no-store')
    const failure = await GET(new Request('http://localhost/everyen/play/offline-data?childId=invalid'))
    expect(failure.status).toBe(400)
    expect(failure.headers.get('cache-control')).toContain('private, no-store')
  })
})
