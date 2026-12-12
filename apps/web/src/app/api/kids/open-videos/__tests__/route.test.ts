// apps/web/src/app/api/kids/open-videos/__tests__/route.test.ts
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
const mocks = vi.hoisted(() => ({ load: vi.fn() }))
vi.mock('@/app/kids/_data/open-videos', () => ({ loadOpenVideoLessons: mocks.load }))
vi.mock('@/app/kids/_data/profiles', () => ({ UUID: /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12}$/ }))
import { GET } from '../route'
const childId = '00000000-0000-4000-8000-000000000001'
const request = (query: string) => new NextRequest(`https://example.test/api/kids/open-videos?${query}`)
beforeEach(() => { vi.resetAllMocks(); mocks.load.mockResolvedValue({ status: 'ok', lessons: [] }) })
describe('open video catalog route', () => {
  it('returns the loader status object privately for an owned child id', async () => {
    mocks.load.mockResolvedValueOnce({ status: 'unavailable', lessons: [] })
    const response = await GET(request(`childId=${childId}`))
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ status: 'unavailable', lessons: [] })
    expect(mocks.load).toHaveBeenCalledWith(childId)
    expect(response.headers.get('cache-control')).toBe('private, no-store, max-age=0')
    expect(response.headers.get('x-content-type-options')).toBe('nosniff')
  })
  it.each([['missing', ''], ['malformed', 'childId=not-a-uuid'], ['duplicated', `childId=${childId}&childId=${childId}`], ['extra key', `childId=${childId}&lesson=x`]])('rejects a %s child id before loading', async (_label, query) => {
    const response = await GET(request(query))
    expect(response.status).toBe(400)
    expect(response.headers.get('cache-control')).toContain('no-store')
    expect(mocks.load).not.toHaveBeenCalled()
  })
})
