// apps/web/src/app/admin/curation/__tests__/redesign-actions.test.ts
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ createClient: vi.fn(), requireStoryStaff: vi.fn(), callStoryRpc: vi.fn(), loadStoryBundle: vi.fn() }))
vi.mock('@/lib/supabase/server', () => ({ createClient: mocks.createClient }))
vi.mock('@/lib/library/story/admin', async () => {
  const actual = await vi.importActual<typeof import('@/lib/library/story/admin')>('@/lib/library/story/admin')
  return { ...actual, requireStoryStaff: mocks.requireStoryStaff, callStoryRpc: mocks.callStoryRpc, loadStoryBundle: mocks.loadStoryBundle }
})
import { arrangeStorySeriesAction, measureStoryVersionAction, readStoryMeasurementAction } from '../redesign-actions'

describe('Story admin redesign actions', () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.createClient.mockResolvedValue({}); mocks.requireStoryStaff.mockResolvedValue({ ok: false, code: 'auth_required' }) })
  it('does not call arrangement RPC for unauthenticated requests', async () => {
    const result = await arrangeStorySeriesAction({ seriesKey: 'holmes', title: 'Holmes', releaseKey: `lsr_${'a'.repeat(32)}`, position: 0 })
    expect(result.ok).toBe(false)
    expect(mocks.callStoryRpc).not.toHaveBeenCalled()
  })
  it('rejects invalid series positions before creating a client', async () => {
    const result = await arrangeStorySeriesAction({ seriesKey: 'holmes', title: 'Holmes', releaseKey: `lsr_${'a'.repeat(32)}`, position: -1 })
    expect(result.ok).toBe(false)
    expect(mocks.createClient).not.toHaveBeenCalled()
  })
  it('matches the database limits for series keys, titles and positions', async () => {
    const base = { seriesKey: 'holmes', title: 'Holmes', releaseKey: `lsr_${'a'.repeat(32)}`, position: 0 }
    for (const input of [{ ...base, seriesKey: 'a'.repeat(65) }, { ...base, title: 'A'.repeat(161) }, { ...base, position: 10000 }]) {
      expect((await arrangeStorySeriesAction(input)).ok).toBe(false)
    }
    expect(mocks.createClient).not.toHaveBeenCalled()
  })
  it('keeps missing measurement distinct from a failed fetch', async () => {
    mocks.requireStoryStaff.mockResolvedValue({ ok: true, viewer: { uid: 'staff', role: 'curator' } })
    mocks.callStoryRpc.mockResolvedValue({ ok: true, data: null })
    const result = await readStoryMeasurementAction('11111111-1111-4111-8111-111111111111')
    expect(result).toMatchObject({ ok: true, data: null })
    mocks.callStoryRpc.mockResolvedValue({ ok: false, code: 'rpc_failed' })
    expect(await readStoryMeasurementAction('11111111-1111-4111-8111-111111111111')).toMatchObject({ ok: false })
  })
  it('does not read dictionary or store a report when guarded bundle access fails', async () => {
    mocks.loadStoryBundle.mockResolvedValue({ ok: false, code: 'auth_required' })
    const result = await measureStoryVersionAction('11111111-1111-4111-8111-111111111111')
    expect(result.ok).toBe(false)
    expect(mocks.callStoryRpc).not.toHaveBeenCalled()
  })
})
