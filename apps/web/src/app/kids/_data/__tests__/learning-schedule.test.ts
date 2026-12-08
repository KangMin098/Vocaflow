// apps/web/src/app/kids/_data/__tests__/learning-schedule.test.ts
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defaultPlayLearningSchedule, parsePlayLearningSchedule } from '../learning-schedule'
const mocks = vi.hoisted(() => ({ guardian: vi.fn(), owned: vi.fn(), admin: vi.fn(), rpc: vi.fn(), read: vi.fn(), headers: vi.fn() }))
vi.mock('server-only', () => ({}))
vi.mock('../profiles', () => ({ guardianClient: mocks.guardian, ownedChild: mocks.owned }))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: mocks.admin }))
vi.mock('next/headers', () => ({ headers: mocks.headers }))
import { loadPlayLearningSchedule } from '../learning-schedule-server'
import { savePlayLearningSchedule } from '../learning-schedule-actions'
const child = '22222222-2222-4222-8222-222222222222', guardian = '11111111-1111-4111-8111-111111111111'
const input = { days: [5, 1], startMinute: 1020, endMinute: 1080 }
let row: Record<string, unknown> | null
beforeEach(() => {
  vi.clearAllMocks()
  row = null
  type Query = { select: () => Query; eq: () => Query; maybeSingle: typeof mocks.read }
  const query: Query = { select: () => query, eq: () => query, maybeSingle: mocks.read }
  mocks.guardian.mockResolvedValue({ guardianId: guardian, db: { from: () => query } })
  mocks.owned.mockResolvedValue(undefined)
  mocks.headers.mockReturnValue(new Headers({ origin: 'http://localhost:3230', host: 'localhost:3230' }))
  mocks.read.mockImplementation(async () => ({ data: row, error: null }))
  mocks.rpc.mockImplementation(async (_name, args) => { row = { child_id: child, guardian_id: guardian, learning_days: args.p_days, learning_start_minute: args.p_start_minute, learning_end_minute: args.p_end_minute }; return { error: null } })
  mocks.admin.mockReturnValue({ rpc: mocks.rpc })
})
describe('guardian learning preferences contract', () => {
  it('normalizes unique ISO weekdays and accepts boundary minutes or absent time', () => {
    expect(parsePlayLearningSchedule(input)).toEqual({ ...input, days: [1, 5] })
    expect(parsePlayLearningSchedule({ days: [7], startMinute: 0, endMinute: 1439 })).toEqual({ days: [7], startMinute: 0, endMinute: 1439 })
    expect(parsePlayLearningSchedule(defaultPlayLearningSchedule())).toEqual(defaultPlayLearningSchedule())
  })
  it.each([
    null, {}, { ...input, days: [] }, { ...input, days: [1, 1] }, { ...input, days: [0] }, { ...input, days: [8] }, { ...input, days: ['1'] }, { ...input, days: [[1]] },
    { ...input, startMinute: null }, { ...input, endMinute: null }, { ...input, startMinute: 1080 }, { ...input, startMinute: 1081 }, { ...input, startMinute: -1 }, { ...input, endMinute: 1440 }, { ...input, startMinute: 1.5 }, { ...input, extra: true },
  ])('rejects malformed or partial preference %j', invalid => { expect(() => parsePlayLearningSchedule(invalid)).toThrow() })
  it('defaults only an absent row, not missing migration columns or corrupt stored data', async () => {
    expect(await loadPlayLearningSchedule(child)).toEqual({ available: true, schedule: defaultPlayLearningSchedule(), reason: 'ready' })
    mocks.read.mockResolvedValueOnce({ error: { code: '42703' }, data: null })
    expect(await loadPlayLearningSchedule(child)).toEqual({ available: false, schedule: null, reason: 'source_unavailable' })
    row = { child_id: child, guardian_id: guardian, learning_days: [] }
    expect((await loadPlayLearningSchedule(child)).available).toBe(false)
  })
  it('authenticates and checks ownership before any privileged construction', async () => {
    mocks.guardian.mockRejectedValueOnce(new Error('signed out'))
    await expect(savePlayLearningSchedule(child, input as never)).rejects.toThrow('signed out')
    mocks.owned.mockRejectedValueOnce(new Error('foreign child'))
    await expect(savePlayLearningSchedule(child, input as never)).rejects.toThrow('foreign child')
    expect(mocks.admin).not.toHaveBeenCalled()
  })
  it.each<Record<string, string>>([{}, { origin: 'https://other.example', host: 'localhost:3230' }, { origin: 'null', host: 'localhost:3230' }, { origin: 'https://localhost:3230.evil.example', host: 'localhost:3230' }])('denies missing/foreign Origin before auth and service access', async incoming => {
    mocks.headers.mockReturnValue(new Headers(incoming))
    await expect(savePlayLearningSchedule(child, input as never)).rejects.toThrow()
    expect(mocks.guardian).not.toHaveBeenCalled(); expect(mocks.admin).not.toHaveBeenCalled()
  })
  it('refuses write before migration and does not treat bare acknowledgement as confirmation', async () => {
    mocks.read.mockResolvedValueOnce({ error: { code: '42703' }, data: null })
    await expect(savePlayLearningSchedule(child, input as never)).rejects.toThrow()
    expect(mocks.admin).not.toHaveBeenCalled()
    mocks.rpc.mockResolvedValue({ error: null })
    await expect(savePlayLearningSchedule(child, input as never)).rejects.toThrow()
    await expect(savePlayLearningSchedule(child, defaultPlayLearningSchedule())).rejects.toThrow()
  })
  it('confirms the normalized owner-bound persisted preferences', async () => {
    expect(await savePlayLearningSchedule(child, input as never)).toEqual({ available: true, schedule: { ...input, days: [1, 5] }, reason: 'ready' })
    expect(mocks.rpc).toHaveBeenCalledWith('play_learning_schedule_write', { p_guardian: guardian, p_child: child, p_days: [1, 5], p_start_minute: 1020, p_end_minute: 1080 })
    expect(mocks.owned).toHaveBeenCalledTimes(2)
  })
  it('rejects foreign-owner reads and changed identity after saving', async () => {
    row = { child_id: 'foreign', guardian_id: guardian, learning_days: [1], learning_start_minute: null, learning_end_minute: null }
    expect((await loadPlayLearningSchedule(child)).available).toBe(false)
    row = null
    mocks.rpc.mockImplementation(async () => { row = { child_id: child, guardian_id: 'foreign', learning_days: [1, 5], learning_start_minute: 1020, learning_end_minute: 1080 }; return { error: null } })
    await expect(savePlayLearningSchedule(child, input as never)).rejects.toThrow()
  })
})
