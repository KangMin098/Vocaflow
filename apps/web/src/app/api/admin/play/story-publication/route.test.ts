// apps/web/src/app/api/admin/play/story-publication/route.test.ts
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest, NextResponse } from 'next/server'
const mocks = vi.hoisted(() => ({ guard: vi.fn(), bypass: vi.fn(), read: vi.fn(), publish: vi.fn(), withdraw: vi.fn() }))
vi.mock('server-only', () => ({}))
vi.mock('@/lib/auth/require-admin-api', () => ({ requireAdminApi: mocks.guard }))
vi.mock('@/lib/auth/dev-bypass', () => ({ devAdminBypass: mocks.bypass }))
vi.mock('@/lib/play-factory/story-publication', () => ({ readStoryPublication: mocks.read, publishStory: mocks.publish, withdrawStory: mocks.withdraw }))
import { GET, POST } from './route'
const origin = 'http://localhost:3000', url = `${origin}/api/admin/play/story-publication`, actorId = '11111111-1111-4111-8111-111111111111'
const locator = { id: 'pip-snack', revision: 2, briefHash: 'a'.repeat(64) }
const publish = { ...locator, action: 'publish', receiptHash: 'b'.repeat(64), reviewSetHash: 'c'.repeat(64), previewHashes: { landscape: 'd'.repeat(64), portrait: 'e'.repeat(64) } }
const withdrawal = { ...locator, action: 'withdraw', publicationHash: 'f'.repeat(64), reason: '제작 근거를 다시 확인할 동안 이 개정의 제공을 중지합니다.' }
const get = (query = new URLSearchParams(Object.entries(locator).map(([key, value]) => [key, String(value)]))) => new NextRequest(`${url}?${query}`)
const post = (body: unknown = publish, headers: Record<string, string> = {}) => new NextRequest(url, { method: 'POST', headers: { origin, 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) })
beforeEach(() => { vi.clearAllMocks(); mocks.guard.mockResolvedValue({ id: actorId }); mocks.bypass.mockReturnValue(null); mocks.read.mockResolvedValue({ publication: null }); mocks.publish.mockResolvedValue({ replayed: false }); mocks.withdraw.mockResolvedValue({ withdrawal: { reason: withdrawal.reason }, replayed: false }) })
describe('local story publication admin API', () => {
  it.each([401, 403])('preserves denied status %s before any storage access', async status => {
    const denied = NextResponse.json({ error: 'denied' }, { status }); mocks.guard.mockResolvedValue(denied)
    expect(await GET(get())).toBe(denied); expect(await POST(post())).toBe(denied); expect(mocks.read).not.toHaveBeenCalled(); expect(mocks.publish).not.toHaveBeenCalled()
  })
  it('refuses development bypass even with a valid actor UUID', async () => { mocks.bypass.mockReturnValue({ id: actorId }); expect((await GET(get())).status).toBe(403); expect((await POST(post())).status).toBe(403); expect(mocks.publish).not.toHaveBeenCalled() })
  it('reads guarded metadata with private security headers', async () => {
    const result = await GET(get()); expect(result.status).toBe(200); expect(result.headers.get('cache-control')).toBe('private, no-store'); expect(result.headers.get('x-content-type-options')).toBe('nosniff'); expect(mocks.read).toHaveBeenCalledWith(locator)
  })
  it.each(['id', 'revision', 'briefHash'])('rejects missing or duplicate %s query', async key => {
    const query = new URL(get().url).searchParams; query.delete(key); expect((await GET(get(query))).status).toBe(400)
    query.append(key, String(locator[key as keyof typeof locator])); query.append(key, String(locator[key as keyof typeof locator])); expect((await GET(get(query))).status).toBe(400); expect(mocks.read).not.toHaveBeenCalled()
  })
  it.each([{ id: '../story' }, { id: '1-story' }, { revision: '01' }, { revision: '0' }, { briefHash: 'A'.repeat(64) }, { file: 'image' }])('rejects noncanonical GET query %j', async changed => {
    const query = new URL(get().url).searchParams; for (const [key, value] of Object.entries(changed)) query.set(key, value!)
    expect((await GET(get(query))).status).toBe(400); expect(mocks.read).not.toHaveBeenCalled()
  })
  it.each(['https://outside.example', 'null', ''])('rejects POST origin %s', async origin => { expect((await POST(post(publish, { origin }))).status).toBe(403); expect(mocks.publish).not.toHaveBeenCalled() })
  it('rejects declared oversized requests before storage', async () => { expect((await POST(post(publish, { 'content-length': String(16 * 1024 + 1) }))).status).toBe(413); expect(mocks.publish).not.toHaveBeenCalled() })
  it('caps actual streamed bytes and cancels overflow', async () => {
    const cancel = vi.fn(), stream = new ReadableStream({ start(controller) { controller.enqueue(new Uint8Array(16 * 1024 + 1)) }, cancel })
    const request = new NextRequest(url, { method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: stream, duplex: 'half' } as NonNullable<ConstructorParameters<typeof NextRequest>[1]>)
    expect((await POST(request)).status).toBe(400); expect(cancel).toHaveBeenCalledOnce(); expect(mocks.publish).not.toHaveBeenCalled()
  })
  it.each([null, [], { ...publish, actorId }, { ...publish, extra: true }, { ...publish, action: 'delete' }, { ...withdrawal, receiptHash: 'b'.repeat(64) }, { ...publish, revision: '2' }])('rejects unknown fields and actor spoof %j', async value => { expect((await POST(post(value))).status).toBe(400); expect(mocks.publish).not.toHaveBeenCalled(); expect(mocks.withdraw).not.toHaveBeenCalled() })
  it('passes only authenticated actor and exact pinned publish inputs', async () => {
    expect((await POST(post())).status).toBe(200)
    expect(mocks.publish).toHaveBeenCalledWith(locator, { receiptHash: publish.receiptHash, reviewSetHash: publish.reviewSetHash, previewHashes: publish.previewHashes }, { actorId })
  })
  it('withdraws with the current publication hash and keeps evidence in server result', async () => {
    const response = await POST(post(withdrawal)); expect(response.status).toBe(200)
    expect(mocks.withdraw).toHaveBeenCalledWith(locator, { publicationHash: withdrawal.publicationHash, reason: withdrawal.reason }, { actorId }); expect((await response.json()).withdrawal.reason).toBe(withdrawal.reason)
  })
  it('returns failing source gates as errors and allows readable metadata gate errors', async () => {
    mocks.publish.mockRejectedValueOnce(new Error('현재 낱말 판정이 철회됐습니다.')); expect((await POST(post())).status).toBe(400)
    mocks.read.mockResolvedValueOnce({ publication: { publicationHash: 'f'.repeat(64) }, gateError: '현재 자료 검수 필요' }); const read = await GET(get()); expect(read.status).toBe(200); expect((await read.json()).gateError).toContain('검수 필요')
  })
})
