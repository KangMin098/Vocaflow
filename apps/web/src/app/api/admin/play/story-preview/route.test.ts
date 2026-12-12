// apps/web/src/app/api/admin/play/story-preview/route.test.ts
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest, NextResponse } from 'next/server'
const mocks = vi.hoisted(() => ({ guard: vi.fn(), bypass: vi.fn(), read: vi.fn(), save: vi.fn() }))
vi.mock('server-only', () => ({}))
vi.mock('@/lib/auth/require-admin-api', () => ({ requireAdminApi: mocks.guard }))
vi.mock('@/lib/auth/dev-bypass', () => ({ devAdminBypass: mocks.bypass }))
vi.mock('@/lib/play-factory/story-preview', () => ({ readStoryPreview: mocks.read, saveStoryPreview: mocks.save }))
import { GET, POST } from './route'
const origin = 'http://localhost:3000', endpoint = `${origin}/api/admin/play/story-preview`, actorId = '11111111-1111-4111-8111-111111111111'
const locator = { id: 'pip-snack', revision: 2, briefHash: 'a'.repeat(64) }
const payload = { ...locator, receiptHash: 'b'.repeat(64), reviewSetHash: 'c'.repeat(64), orientation: 'landscape', engine: 'webkit', viewport: { width: 1194, height: 834 }, scenes: ['one', 'two', 'three', 'four'], audio: ['one', 'two', 'three', 'four'], repeat: true, returned: true, notes: 'All four scenes, audio playback, repeat and return checked.' }
function get(query = new URLSearchParams(Object.entries(locator).map(([key, value]) => [key, String(value)]))) { return new NextRequest(`${endpoint}?${query}`) }
function post(value: unknown = payload, headers: Record<string, string> = {}) { return new NextRequest(endpoint, { method: 'POST', headers: { origin, 'content-type': 'application/json', ...headers }, body: JSON.stringify(value) }) }
describe('private pad preview API', () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.guard.mockResolvedValue({ id: actorId }); mocks.bypass.mockReturnValue(null); mocks.read.mockResolvedValue({ orientations: { landscape: false, portrait: false } }); mocks.save.mockResolvedValue({ replayed: false }) })
  it.each([401, 403])('preserves denied guard %s on read and write', async status => {
    const denied = NextResponse.json({ error: 'denied' }, { status }); mocks.guard.mockResolvedValue(denied)
    expect(await GET(get())).toBe(denied); expect(await POST(post())).toBe(denied)
    expect(mocks.read).not.toHaveBeenCalled(); expect(mocks.save).not.toHaveBeenCalled()
  })
  it('reads only after real authentication with private headers', async () => {
    const response = await GET(get())
    expect(response.status).toBe(200); expect(response.headers.get('cache-control')).toBe('private, no-store'); expect(response.headers.get('x-content-type-options')).toBe('nosniff')
    expect(mocks.read).toHaveBeenCalledWith(locator)
  })
  it('binds write actor only from authenticated guard', async () => {
    expect((await POST(post())).status).toBe(200)
    const input = Object.fromEntries(Object.entries(payload).filter(([key]) => !['id', 'revision', 'briefHash'].includes(key)))
    expect(mocks.save).toHaveBeenCalledWith(locator, input, { actorId })
  })
  it('rejects development bypass and placeholder identity', async () => {
    mocks.bypass.mockReturnValue(true)
    expect((await GET(get())).status).toBe(403); expect((await POST(post())).status).toBe(403)
    mocks.bypass.mockReturnValue(null); mocks.guard.mockResolvedValue({ id: 'dev-admin' })
    expect((await GET(get())).status).toBe(400); expect((await POST(post())).status).toBe(400)
    expect(mocks.read).not.toHaveBeenCalled(); expect(mocks.save).not.toHaveBeenCalled()
  })
  it.each(['https://elsewhere.invalid', 'null', ''])('rejects unsafe write origin %s', async unsafe => { expect((await POST(post(payload, { origin: unsafe }))).status).toBe(403); expect(mocks.save).not.toHaveBeenCalled() })
  it('rejects declared oversized writes before reading them', async () => { expect((await POST(post(payload, { 'content-length': '32769' }))).status).toBe(413); expect(mocks.save).not.toHaveBeenCalled() })
  it('caps actual streaming body without content-length', async () => { expect((await POST(post({ ...payload, notes: 'a'.repeat(32769) }))).status).toBe(400); expect(mocks.save).not.toHaveBeenCalled() })
  it.each([{ ...payload, actorId }, { ...payload, extra: true }, { id: 'only' }, []])('rejects unexpected body fields', async value => { expect((await POST(post(value))).status).toBe(400); expect(mocks.save).not.toHaveBeenCalled() })
  it('rejects invalid content type', async () => { expect((await POST(post(payload, { 'content-type': 'text/plain' }))).status).toBe(400) })
  it.each(['id=pip-snack&revision=02', 'id=pip-snack&id=pip-snack&revision=2', 'id=pip-snack&revision=2&file=image'])('rejects non-exact locator query %s', async query => { expect((await GET(get(new URLSearchParams(`${query}&briefHash=${locator.briefHash}`)))).status).toBe(400); expect(mocks.read).not.toHaveBeenCalled() })
  it('returns failed gate as an error without saving', async () => { mocks.read.mockRejectedValue(new Error('Independent review pending')); expect((await GET(get())).status).toBe(400); mocks.save.mockRejectedValue(new Error('Stale review set')); expect((await POST(post())).status).toBe(400) })
})
