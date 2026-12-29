// apps/web/src/app/kids/_data/__tests__/record-export.test.ts
import { describe, expect, it, vi, beforeEach } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { EXPORT_SECTIONS, readPlayRecordExport } from '../record-export'
const auth = vi.hoisted(() => ({ guardianClient: vi.fn(), ownedChild: vi.fn() }))
vi.mock('../profiles', () => ({ ...auth, UUID: /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i }))
// 보호자 재확인 권한(R64) — 여기서는 통과시킨다. 거절 경로는 guardian-grant-r64.test.ts
vi.mock('../guardian-grant', () => ({ hasGuardianGrant: async () => true }))
import { GET } from '@/app/everyen/play/records/route'
const child = '11111111-1111-1111-1111-111111111111', guardian = 'parent'
const now = '2026-12-08T03:00:00Z'
type Row = Record<string, unknown>
function database(overrides: Record<string, Row[]> = {}, alter?: (table: string, offset: number, result: { data: Row[]; count: number; error: unknown }) => void) {
  const calls: { table: string; columns: string; filters: Record<string, string>; order: string[]; offset: number }[] = []
  const db = { from(table: string) {
    const call = { table, columns: '', filters: {} as Record<string, string>, order: [] as string[], offset: 0 }
    const query = {
      select(columns: string) { call.columns = columns; return query },
      eq(key: string, value: string) { call.filters[key] = value; return query },
      order(key: string) { call.order.push(key); return query },
      async range(offset: number, end: number) {
        call.offset = offset; calls.push(call)
        const source = overrides[table] ?? (table === 'kids_child_profiles' ? [{ id: child, guardian_id: guardian, display_name: '별이', avatar: 'seed', guardian_consent_at: now, created_at: now, secret: 'never export' }] : [])
        const result = { data: source.slice(offset, end + 1).map(row => ({ ...Object.fromEntries(call.columns.split(',').map(key => [key, null])), ...row })), count: source.length, error: null as unknown }
        alter?.(table, offset, result); return result
      },
    }; return query
  } } as unknown as SupabaseClient
  return { db, calls }
}
beforeEach(() => { vi.clearAllMocks(); auth.ownedChild.mockResolvedValue(undefined) })
describe('owned Play record export', () => {
  it('exports explicit full-history sections, counts and interpretation without secret columns', async () => {
    const { db, calls } = database()
    const result = await readPlayRecordExport(db, guardian, child, now)
    expect(Object.keys(result.records)).toHaveLength(15)
    expect(result.records.profile[0]).not.toHaveProperty('secret')
    expect(result.counts.profile).toBe(1)
    expect(result.scope).toContain('단일 시점')
    expect(result.excluded.join()).toContain('녹음')
    expect(result.interpretation).toContain('합산하지')
    expect(calls.every(call => call.filters.guardian_id === guardian && (call.filters.child_id ?? call.filters.id) === child)).toBe(true)
    expect(calls.every(call => call.columns !== '*' && call.order.length > 0)).toBe(true)
    expect(calls.map(call => call.table)).not.toContain('play_content_bundles')
  })
  it('pages beyond PostgREST limits and preserves historical intervals', async () => {
    const source = Array.from({ length: 1001 }, (_, sequence) => ({ child_id: child, guardian_id: guardian, session_id: 'session', sequence, received_at: '2020-01-01T00:00:00Z' }))
    const { db, calls } = database({ kids_usage_receipts: source })
    const result = await readPlayRecordExport(db, guardian, child, now)
    expect(result.records.usageIntervals).toHaveLength(1001)
    expect(calls.filter(call => call.table === 'kids_usage_receipts').map(call => call.offset)).toEqual([0, 500, 1000])
    expect(calls.find(call => call.table === 'kids_usage_receipts')?.order).toEqual(['session_id', 'sequence'])
  })
  it.each(['wrongOwner', 'wrongChild', 'dbError', 'missingCount', 'truncated', 'missingIdentity', 'missingColumn', 'missingProfile'])('fails the complete download on %s', async problem => {
    const { db } = database({}, (table, _offset, result) => {
      if (table !== 'kids_child_profiles') return
      if (problem === 'wrongOwner') result.data[0].guardian_id = 'other'
      if (problem === 'wrongChild') result.data[0].id = 'other'
      if (problem === 'dbError') result.error = { message: 'secret diagnostic' }
      if (problem === 'missingCount') result.count = null as unknown as number
      if (problem === 'truncated') result.count = 2
      if (problem === 'missingIdentity') delete result.data[0].id
      if (problem === 'missingColumn') delete result.data[0].avatar
      if (problem === 'missingProfile') { result.data = []; result.count = 0 }
    })
    await expect(readPlayRecordExport(db, guardian, child, now)).rejects.toThrow()
  })
  it.each(['countChange', 'duplicate'])('rejects pagination %s', async problem => {
    const source = Array.from({ length: 501 }, (_, sequence) => ({ child_id: child, guardian_id: guardian, session_id: 's', sequence }))
    const { db } = database({ kids_usage_receipts: source }, (table, offset, result) => {
      if (table === 'kids_usage_receipts' && offset === 500) {
        if (problem === 'countChange') result.count = 502
        else result.data[0].sequence = 0
      }
    })
    await expect(readPlayRecordExport(db, guardian, child, now)).rejects.toThrow()
  })
  it('does not start reads when the request is aborted', async () => {
    const { db, calls } = database(), controller = new AbortController(); controller.abort()
    await expect(readPlayRecordExport(db, guardian, child, now, controller.signal)).rejects.toThrow()
    expect(calls).toHaveLength(0)
  })
})
describe('record download authentication boundary', () => {
  const request = (query = `childId=${child}`) => new Request(`https://example.test/everyen/play/records?${query}`)
  it.each(['', 'childId=bad', `childId=${child}&childId=${child}`, `childId=${child}&table=auth.users`])('rejects invalid input %s', async query => {
    expect((await GET(request(query))).status).toBe(400); expect(auth.guardianClient).not.toHaveBeenCalled()
  })
  it('returns 401 without querying records', async () => {
    auth.guardianClient.mockRejectedValueOnce(new Error('secret'))
    const response = await GET(request()); expect(response.status).toBe(401); expect(await response.text()).not.toContain('secret')
    expect(auth.ownedChild).not.toHaveBeenCalled()
  })
  it('denies another child before any record read', async () => {
    const { db, calls } = database(); auth.guardianClient.mockResolvedValueOnce({ db, guardianId: guardian }); auth.ownedChild.mockRejectedValueOnce(new Error('Denied'))
    expect((await GET(request())).status).toBe(403); expect(calls).toHaveLength(0)
  })
  it('returns a private attachment with no cache on success or failure', async () => {
    const { db } = database(); auth.guardianClient.mockResolvedValue({ db, guardianId: guardian })
    const response = await GET(request())
    expect(response.status).toBe(200)
    expect(response.headers.get('Content-Disposition')).toContain('attachment; filename="everyen-play-records.json"')
    expect(response.headers.get('Cache-Control')).toContain('no-store')
    expect(response.headers.get('Vary')).toBe('Cookie')
    expect((await response.json()).format).toBe('everyen-play-records')
    const broken = database({}, (_table, _offset, result) => { result.error = true })
    auth.guardianClient.mockResolvedValueOnce({ db: broken.db, guardianId: guardian })
    const failure = await GET(request()); expect(failure.status).toBe(503); expect(failure.headers.get('Cache-Control')).toContain('no-store')
  })
  it('keeps all section identities uniquely ordered', () => {
    expect(new Set(EXPORT_SECTIONS.map(section => section[0])).size).toBe(EXPORT_SECTIONS.length)
    for (const section of EXPORT_SECTIONS) for (const key of section[3]) expect(section[2].split(',')).toContain(key)
  })
})
