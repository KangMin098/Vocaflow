// apps/web/src/app/api/kids/story-media/__tests__/route.test.ts
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
const mocks = vi.hoisted(() => ({ authorize: vi.fn(), read: vi.fn() }))
vi.mock('@/app/kids/_data/published-stories', () => ({ authorizePlayStories: mocks.authorize }))
vi.mock('@/app/kids/_data/profiles', () => ({ UUID: /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12}$/ }))
vi.mock('@/lib/play-factory/story-publication', () => ({ readPublishedStoryMedia: mocks.read }))
import { GET, HEAD } from '../route'
const childId = '00000000-0000-4000-8000-000000000001', publicationHash = 'a'.repeat(64)
const params = () => new URLSearchParams({ childId, id: 'pip-snack', revision: '2', publicationHash, file: 'scene-1' })
const request = (query = params(), range?: string) => new NextRequest(`https://example.test/api/kids/story-media?${query}`, { headers: range ? { Range: range } : {} })
beforeEach(() => { vi.resetAllMocks(); mocks.authorize.mockResolvedValue(undefined); mocks.read.mockResolvedValue({ bytes: Buffer.from('0123456789'), contentType: 'audio/wav' }) })
describe('published story private media', () => {
  it('authorizes child ownership before fresh publication verification and returns private bytes', async () => {
    const response = await GET(request())
    expect(response.status).toBe(200); expect(await response.text()).toBe('0123456789')
    expect(mocks.authorize).toHaveBeenCalledWith(childId)
    expect(mocks.authorize.mock.invocationCallOrder[0]).toBeLessThan(mocks.read.mock.invocationCallOrder[0])
    expect(mocks.read).toHaveBeenCalledWith({ id: 'pip-snack', revision: 2, publicationHash, file: 'scene-1' })
    expect(response.headers.get('cache-control')).toContain('no-store'); expect(response.headers.get('x-content-type-options')).toBe('nosniff')
  })
  it.each(['anonymous', 'foreign child', 'suspended'])('never reads assets after %s denial', async reason => {
    mocks.authorize.mockRejectedValue(new Error(reason)); expect((await GET(request())).status).toBe(403); expect(mocks.read).not.toHaveBeenCalled()
  })
  it('does not leak reader errors or use old bytes after withdrawal, word safety change or corruption', async () => {
    mocks.read.mockRejectedValue(new Error('private path and reviewer details'))
    const response = await GET(request()); expect(response.status).toBe(404); expect(await response.text()).not.toContain('private path')
  })
  it.each(['../atlas.png', 'scene-5', 'image.png'])('rejects non-closed file %s', async file => {
    const query = params(); query.set('file', file); expect((await GET(request(query))).status).toBe(400); expect(mocks.read).not.toHaveBeenCalled()
  })
  it('rejects duplicate and additional locator keys before authorization', async () => {
    const duplicate = params(); duplicate.append('id', 'other'); expect((await GET(request(duplicate))).status).toBe(400)
    const extra = params(); extra.set('path', '/secret'); expect((await GET(request(extra))).status).toBe(400)
    expect(mocks.authorize).not.toHaveBeenCalled()
  })
  it.each([['bytes=2-5', '2345', 'bytes 2-5/10'], ['bytes=7-', '789', 'bytes 7-9/10'], ['bytes=-3', '789', 'bytes 7-9/10'], ['bytes=8-999', '89', 'bytes 8-9/10']])('supports %s after full verification', async (range, body, contentRange) => {
    const response = await GET(request(params(), range)); expect(response.status).toBe(206); expect(await response.text()).toBe(body); expect(response.headers.get('content-range')).toBe(contentRange); expect(mocks.read).toHaveBeenCalledTimes(1)
  })
  it.each(['bytes=0-1,4-5', 'bytes=-0', 'bytes=10-', 'bytes=8-3', 'other=0-1'])('rejects invalid range %s', async range => { const response = await GET(request(params(), range)); expect(response.status).toBe(416); expect(response.headers.get('content-range')).toBe('bytes */10') })
  it('HEAD verifies fresh bytes, ignores Range and returns no body', async () => {
    const response = await HEAD(request(params(), 'bytes=0-2')); expect(response.status).toBe(200); expect(response.headers.get('content-length')).toBe('10'); expect(await response.text()).toBe(''); expect(mocks.read).toHaveBeenCalledOnce()
  })
})
