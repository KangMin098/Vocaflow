// apps/web/src/app/everyen/play/worksheets/[id]/route.test.ts
import { beforeEach, describe, expect, it, vi } from 'vitest'
const mocks = vi.hoisted(() => ({ guardian: vi.fn(), owned: vi.fn(), read: vi.fn() }))
vi.mock('@/app/kids/_data/profiles', () => ({ guardianClient: mocks.guardian, ownedChild: mocks.owned, UUID: /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i }))
vi.mock('@/app/kids/_data/worksheets-server', () => ({ readPlayWorksheet: mocks.read }))
import { GET } from './route'
const child = '11111111-1111-4111-8111-111111111111', id = 'sky-things-r1'
const request = (suffix = '') => new Request(`http://localhost:3230/everyen/play/worksheets/${id}?childId=${child}${suffix}`)
beforeEach(() => { vi.clearAllMocks(); mocks.guardian.mockResolvedValue({ db: {}, guardianId: 'owner' }); mocks.owned.mockResolvedValue(undefined); mocks.read.mockResolvedValue({ summary: { id }, html: '<html data-play-worksheet-id="sky-things-r1"></html>' }) })
describe('private guardian worksheet byte GET', () => {
  it('requires valid child selection, real auth and profile ownership before document access', async () => {
    expect((await GET(new Request('http://localhost:3230/everyen/play/worksheets/sky-things-r1'), { params: { id } })).status).toBe(400)
    mocks.guardian.mockRejectedValueOnce(new Error('signed out')); expect((await GET(request(), { params: { id } })).status).toBe(401)
    mocks.owned.mockRejectedValueOnce(new Error('foreign profile')); expect((await GET(request(), { params: { id } })).status).toBe(403)
    expect(mocks.read).not.toHaveBeenCalled()
  })
  it('returns byte-exact verified HTML with sandbox, same-origin framing and no-store headers', async () => {
    const result = await GET(request(), { params: { id } })
    expect(result.status).toBe(200); expect(await result.text()).toBe('<html data-play-worksheet-id="sky-things-r1"></html>')
    expect(result.headers.get('Cache-Control')).toContain('no-store')
    expect(result.headers.get('Content-Security-Policy')).toContain("sandbox allow-same-origin allow-modals; default-src 'none'")
    expect(result.headers.get('Content-Security-Policy')).toContain("script-src 'none'")
    expect(result.headers.get('Content-Security-Policy')).toContain("form-action 'none'")
    expect(result.headers.get('X-Frame-Options')).toBe('SAMEORIGIN'); expect(result.headers.get('X-Content-Type-Options')).toBe('nosniff'); expect(result.headers.get('Referrer-Policy')).toBe('no-referrer')
    expect(result.headers.get('Content-Disposition')).toBe('inline; filename="sky-things-r1.html"')
    expect(mocks.read).toHaveBeenCalledWith(child, id)
  })
  it('only supports the explicit HTML attachment option and never exposes paths/errors', async () => {
    expect((await GET(request('&download=1'), { params: { id } })).headers.get('Content-Disposition')).toBe('attachment; filename="sky-things-r1.html"')
    expect((await GET(request('&download=other'), { params: { id } })).status).toBe(400)
    mocks.read.mockRejectedValueOnce(new Error('private/path/.env'))
    const result = await GET(request(), { params: { id } }); expect(result.status).toBe(503); expect(await result.text()).not.toContain('.env')
  })
  it('returns not found after source withdrawal/unknown ID and does not cache failure', async () => {
    mocks.read.mockResolvedValue(null)
    const result = await GET(request(), { params: { id } }); expect(result.status).toBe(404); expect(result.headers.get('Cache-Control')).toContain('no-store')
  })
})
