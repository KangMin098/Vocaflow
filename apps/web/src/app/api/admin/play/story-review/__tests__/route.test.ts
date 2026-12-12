// apps/web/src/app/api/admin/play/story-review/__tests__/route.test.ts
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest, NextResponse } from 'next/server'

const mocks = vi.hoisted(() => ({ guard: vi.fn(), bypass: vi.fn(), read: vi.fn(), file: vi.fn(), submit: vi.fn() }))
vi.mock('server-only', () => ({}))
vi.mock('@/lib/auth/require-admin-api', () => ({ requireAdminApi: mocks.guard }))
vi.mock('@/lib/auth/dev-bypass', () => ({ devAdminBypass: mocks.bypass }))
vi.mock('@/lib/play-factory/story-review', async importOriginal => ({ ...await importOriginal<typeof import('@/lib/play-factory/story-review')>(), readStoryReview: mocks.read, submitStoryReview: mocks.submit }))
vi.mock('@/lib/play-factory/story-assets', () => ({ readPlayStoryAssetFile: mocks.file }))

import { GET, HEAD, POST } from '../route'

const origin = 'http://localhost:3000'
const endpoint = `${origin}/api/admin/play/story-review`
const locator = { id: 'pip-snack', revision: 2, briefHash: 'a'.repeat(64) }
const actorId = '11111111-1111-4111-8111-111111111111'
const checks = { word_picture: 'pass', character_style: 'pass', child_safety: 'pass', provenance: 'pass', pronunciation: 'unknown' }
const payload = { ...locator, receiptHash: 'b'.repeat(64), model: 'codex', checks, notes: 'Four scenes inspected; pronunciation remains unverified.' }

function get(parameters: Record<string, string | number> = locator, headers: Record<string, string> = {}) {
  return new NextRequest(`${endpoint}?${new URLSearchParams(Object.entries(parameters).map(([key, value]) => [key, String(value)]))}`, { headers })
}
function post(value: unknown = payload, headers: Record<string, string> = {}) {
  return new NextRequest(endpoint, { method: 'POST', headers: { origin, 'content-type': 'application/json', ...headers }, body: JSON.stringify(value) })
}

describe('authenticated independent Play story review API', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.guard.mockResolvedValue({ id: actorId, role: 'admin' })
    mocks.bypass.mockReturnValue(null)
    mocks.read.mockResolvedValue({ receiptHash: payload.receiptHash, receipt: { state: 'awaiting_review' }, reviews: [] })
    mocks.file.mockResolvedValue({ bytes: Buffer.from([1, 2, 3]), contentType: 'image/png' })
    mocks.submit.mockResolvedValue({ state: 'pending', replayed: false })
  })

  it.each([401, 403])('GET preserves denied guard response before any private I/O: %s', async status => {
    const denied = NextResponse.json({ error: 'denied' }, { status })
    mocks.guard.mockResolvedValue(denied)
    expect(await GET(get())).toBe(denied)
    expect(mocks.read).not.toHaveBeenCalled()
    expect(mocks.file).not.toHaveBeenCalled()
  })

  it.each([401, 403])('POST preserves denied guard response before body parsing or writes: %s', async status => {
    const denied = NextResponse.json({ error: 'denied' }, { status })
    mocks.guard.mockResolvedValue(denied)
    const request = post()
    const json = vi.spyOn(request, 'json')
    expect(await POST(request)).toBe(denied)
    expect(json).not.toHaveBeenCalled()
    expect(mocks.read).not.toHaveBeenCalled()
    expect(mocks.submit).not.toHaveBeenCalled()
  })

  it('returns only the current private review snapshot with no-store caching', async () => {
    const response = await GET(get())
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(await response.json()).toEqual(await mocks.read.mock.results[0].value)
    expect(mocks.read).toHaveBeenCalledWith(locator)
    expect(mocks.file).not.toHaveBeenCalled()
    expect(mocks.guard.mock.invocationCallOrder[0]).toBeLessThan(mocks.read.mock.invocationCallOrder[0])
  })

  it.each(['image', 'scene-1', 'scene-2', 'scene-3', 'scene-4'])('serves closed private media selector %s with security headers', async file => {
    const contentType = file === 'image' ? 'image/png' : 'audio/wav'
    mocks.file.mockResolvedValue({ bytes: Buffer.from([1, 2, 3]), contentType })
    const response = await GET(get({ ...locator, file }))
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(response.headers.get('x-content-type-options')).toBe('nosniff')
    expect(response.headers.get('content-type')).toBe(contentType)
    expect(response.headers.get('accept-ranges')).toBe('bytes')
    expect(response.headers.get('content-length')).toBe('3')
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]))
    expect(mocks.file).toHaveBeenCalledWith({ ...locator, file })
    expect(mocks.guard.mock.invocationCallOrder[0]).toBeLessThan(mocks.file.mock.invocationCallOrder[0])
  })

  it.each([
    ['bytes=0-1', 'bytes 0-1/6', [10, 20]],
    ['bytes=2-', 'bytes 2-5/6', [30, 40, 50, 60]],
    ['bytes=-2', 'bytes 4-5/6', [50, 60]],
    ['bytes=0-999', 'bytes 0-5/6', [10, 20, 30, 40, 50, 60]],
    ['bytes=-999', 'bytes 0-5/6', [10, 20, 30, 40, 50, 60]],
  ] as const)('serves exact private audio byte range %s for native media playback', async (range, contentRange, expected) => {
    mocks.file.mockResolvedValue({ bytes: Buffer.from([10, 20, 30, 40, 50, 60]), contentType: 'audio/wav' })
    const response = await GET(get({ ...locator, file: 'scene-1' }, { range }))
    expect(response.status).toBe(206)
    expect(response.headers.get('content-range')).toBe(contentRange)
    expect(response.headers.get('content-length')).toBe(String(expected.length))
    expect(response.headers.get('accept-ranges')).toBe('bytes')
    expect(response.headers.get('content-type')).toBe('audio/wav')
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(response.headers.get('x-content-type-options')).toBe('nosniff')
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(new Uint8Array(expected))
    expect(mocks.file).toHaveBeenCalledWith({ ...locator, file: 'scene-1' })
    expect(mocks.guard.mock.invocationCallOrder[0]).toBeLessThan(mocks.file.mock.invocationCallOrder[0])
  })

  it.each(['bytes=6-', 'bytes=99-100', 'bytes=3-2', 'bytes=-0', 'bytes=abc', 'bytes=0-1,3-4', 'items=0-1', 'bytes=-'])('rejects invalid, multiple, or unsatisfiable private range %s', async range => {
    mocks.file.mockResolvedValue({ bytes: Buffer.from([10, 20, 30, 40, 50, 60]), contentType: 'audio/wav' })
    const response = await GET(get({ ...locator, file: 'scene-1' }, { range }))
    expect(response.status).toBe(416)
    expect(response.headers.get('content-range')).toBe('bytes */6')
    expect(response.headers.get('content-length')).toBe('0')
    expect(response.headers.get('accept-ranges')).toBe('bytes')
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(response.headers.get('x-content-type-options')).toBe('nosniff')
    expect((await response.arrayBuffer()).byteLength).toBe(0)
  })

  it.each([401, 403])('does not read private audio for an unauthorized Range request: %s', async status => {
    mocks.guard.mockResolvedValue(NextResponse.json({ error: 'denied' }, { status }))
    expect((await GET(get({ ...locator, file: 'scene-1' }, { range: 'bytes=0-1' }))).status).toBe(status)
    expect(mocks.file).not.toHaveBeenCalled()
    expect(mocks.read).not.toHaveBeenCalled()
  })

  it('ignores HEAD Range and returns complete authenticated media metadata without exposing the body', async () => {
    const request = new NextRequest(get({ ...locator, file: 'scene-1' }).url, { method: 'HEAD', headers: { range: 'bytes=0-1' } })
    mocks.file.mockResolvedValue({ bytes: Buffer.from([10, 20, 30]), contentType: 'audio/wav' })
    const response = await HEAD(request)
    expect(response.status).toBe(200)
    expect(response.headers.get('accept-ranges')).toBe('bytes')
    expect(response.headers.get('content-length')).toBe('3')
    expect(response.headers.get('content-range')).toBeNull()
    expect(response.headers.get('content-type')).toBe('audio/wav')
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect((await response.arrayBuffer()).byteLength).toBe(0)
  })

  it('keeps HEAD subject to the same authorization guard before private file access', async () => {
    mocks.guard.mockResolvedValue(NextResponse.json({ error: 'denied' }, { status: 403 }))
    expect((await HEAD(new NextRequest(get({ ...locator, file: 'scene-1' }).url, { method: 'HEAD' }))).status).toBe(403)
    expect(mocks.file).not.toHaveBeenCalled()
    expect(mocks.read).not.toHaveBeenCalled()
  })

  it.each(['../../receipt.json', 'receipt.json', 'atlas.png', 'scene-0', 'scene-5', 'https://outside.test/atlas.png'])('rejects non-enumerated media selector %s before file I/O', async file => {
    expect((await GET(get({ ...locator, file }))).status).toBe(400)
    expect(mocks.read).not.toHaveBeenCalled()
    expect(mocks.file).not.toHaveBeenCalled()
  })

  it.each([
    { ...locator, id: '../pip' },
    { ...locator, id: '' },
    { ...locator, revision: '0' },
    { ...locator, revision: '2.5' },
    { ...locator, revision: '10000' },
    { ...locator, revision: '2junk' },
    { ...locator, briefHash: 'not-a-hash' },
  ])('rejects an invalid GET locator before storage access: %j', async parameters => {
    expect((await GET(get(parameters))).status).toBe(400)
    expect(mocks.read).not.toHaveBeenCalled()
    expect(mocks.file).not.toHaveBeenCalled()
  })

  it('rejects an absent locator before private I/O', async () => {
    expect((await GET(new NextRequest(endpoint))).status).toBe(400)
    expect(mocks.read).not.toHaveBeenCalled()
    expect(mocks.file).not.toHaveBeenCalled()
  })

  it.each(['id=pip-snack', 'revision=2', 'briefHash=' + locator.briefHash, 'file=image&file=scene-1', 'unknown=1'])('rejects ambiguous or extra GET query fields: %s', async extra => {
    const request = get()
    expect((await GET(new NextRequest(`${request.url}&${extra}`))).status).toBe(400)
    expect(mocks.read).not.toHaveBeenCalled()
    expect(mocks.file).not.toHaveBeenCalled()
  })

  it.each(['admin', '', '00000000-0000-0000-0000-000000000000'])('does not accept bypass or unbound account identity %s', async id => {
    mocks.guard.mockResolvedValue({ id, role: 'admin' })
    expect((await GET(get())).status).toBe(400)
    expect((await POST(post())).status).toBe(400)
    expect(mocks.read).not.toHaveBeenCalled()
    expect(mocks.file).not.toHaveBeenCalled()
    expect(mocks.submit).not.toHaveBeenCalled()
  })

  it('rejects development bypass even when configured with a real-looking UUID', async () => {
    mocks.bypass.mockReturnValue({ id: actorId, role: 'admin' })
    expect((await GET(get())).status).toBe(403)
    expect((await POST(post())).status).toBe(403)
    expect(mocks.read).not.toHaveBeenCalled()
    expect(mocks.file).not.toHaveBeenCalled()
    expect(mocks.submit).not.toHaveBeenCalled()
  })

  it.each(['https://outside.test', 'null', ''])('POST rejects cross-site or absent origin %s before review submission', async requestOrigin => {
    expect((await POST(post(payload, { origin: requestOrigin }))).status).toBe(403)
    expect(mocks.submit).not.toHaveBeenCalled()
  })

  it('submits current receipt checks with authenticated identity outside client input', async () => {
    const response = await POST(post())
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(mocks.submit).toHaveBeenCalledWith(locator, { receiptHash: payload.receiptHash, model: 'codex', checks, notes: payload.notes }, { actorId })
    expect(await response.json()).toEqual({ state: 'pending', replayed: false })
    expect(mocks.guard.mock.invocationCallOrder[0]).toBeLessThan(mocks.submit.mock.invocationCallOrder[0])
  })

  it.each(['actorId', 'reviewerId', 'producerId', 'approved', 'published'])('rejects client-controlled extra field %s rather than forwarding authority', async key => {
    const response = await POST(post({ ...payload, [key]: key.endsWith('Id') ? 'forged-identity' : true }))
    expect(response.status).toBe(400)
    expect(mocks.submit).not.toHaveBeenCalled()
  })

  it('rejects declared oversize JSON before reading the body', async () => {
    const request = post(payload, { 'content-length': String(64 * 1024 + 1) })
    const reader = vi.spyOn(request.body!, 'getReader')
    expect((await POST(request)).status).toBe(413)
    expect(reader).not.toHaveBeenCalled()
    expect(mocks.submit).not.toHaveBeenCalled()
  })

  it.each([false, true])('cancels actual over-limit stream even with absent or dishonest length: %s', async falseLength => {
    let cancelled = false
    const stream = new ReadableStream<Uint8Array>({
      start(controller) { controller.enqueue(new Uint8Array(64 * 1024 + 1)) },
      cancel() { cancelled = true },
    })
    const headers: Record<string, string> = { origin, 'content-type': 'application/json' }
    if (falseLength) headers['content-length'] = '1'
    const request = new NextRequest(endpoint, { method: 'POST', body: stream, headers, duplex: 'half' } as NonNullable<ConstructorParameters<typeof NextRequest>[1]>)
    const response = await POST(request)
    expect(response.status).toBe(400)
    expect(cancelled).toBe(true)
    expect(mocks.submit).not.toHaveBeenCalled()
    expect(response.headers.get('cache-control')).toBe('private, no-store')
  })

  it.each([null, [], 'text', { ...payload, revision: '2' }, { ...payload, id: '../pip' }, { ...payload, briefHash: '' }])('rejects invalid POST object or locator: %j', async value => {
    expect((await POST(post(value))).status).toBe(400)
    expect(mocks.submit).not.toHaveBeenCalled()
  })

  it('rejects a missing required POST field before submitting', async () => {
    const missing: Record<string, unknown> = { ...payload }
    delete missing.receiptHash
    expect((await POST(post(missing))).status).toBe(400)
    expect(mocks.submit).not.toHaveBeenCalled()
  })

  it.each(['text/plain', 'multipart/form-data; boundary=test'])('rejects non-JSON media type %s', async contentType => {
    expect((await POST(post(payload, { 'content-type': contentType }))).status).toBe(400)
    expect(mocks.submit).not.toHaveBeenCalled()
  })

  it('rejects malformed JSON and absent body without submitting', async () => {
    for (const body of ['{invalid', undefined]) {
      const request = new NextRequest(endpoint, { method: 'POST', headers: { origin, 'content-type': 'application/json' }, ...(body === undefined ? {} : { body }) })
      expect((await POST(request)).status).toBe(400)
    }
    expect(mocks.submit).not.toHaveBeenCalled()
  })

  it('preserves server-side review failure without returning a successful publication', async () => {
    mocks.submit.mockRejectedValue(new Error('Creator and reviewer must differ.'))
    const response = await POST(post())
    expect(response.status).toBe(400)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(await response.json()).toEqual({ error: 'Creator and reviewer must differ.' })
  })

  it('keeps missing or changed private files as a failed GET', async () => {
    mocks.read.mockRejectedValue(new Error('Receipt bytes changed.'))
    const response = await GET(get())
    expect(response.status).toBe(400)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(await response.json()).toEqual({ error: 'Receipt bytes changed.' })
  })
})
