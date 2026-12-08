// apps/web/src/components/kids/offline/cache.test.ts
import { createHash, webcrypto } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PlayOfflinePreparation } from '@/app/kids/_data/offline-types'
import { isOfflinePublicPath, normalizeOfflineStaticPath, OFFLINE_SHELL, prepareOfflineCache } from './cache'
const path = '/kids/media/expansion/test.wav'
const bytes = new TextEncoder().encode('reviewed media')
const preparation: PlayOfflinePreparation = { version: 1, guardianId: 'private-parent', childId: 'private-child', preparedAt: '2026-12-08T01:00:00Z', serverDate: '2026-12-08', current: null, next: null, assets: [{ path, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') }] }
const html = '<html><head><meta name="everyen-play-offline" content="1"></head><body>Public shell</body></html>'
let put = vi.fn(async (path: string, response: Response): Promise<void> => { void path; void response })
let deps: Parameters<typeof prepareOfflineCache>[2]
beforeEach(() => {
  vi.stubGlobal('crypto', webcrypto); put = vi.fn(async (path: string, response: Response): Promise<void> => { void path; void response })
  deps = { fetcher: vi.fn(async (url: string | URL | Request) => String(url) === OFFLINE_SHELL ? new Response(html, { headers: { 'content-type': 'text/html' } }) : new Response(bytes)), caches: { open: vi.fn(async () => ({ put })) } as unknown as CacheStorage, parse: () => ['/_next/static/chunks/offline.js'] }
})
afterEach(() => { vi.unstubAllGlobals() })
describe('public offline cache', () => {
  it('normalizes only numeric Next dev version queries and accepts reviewed no-store public files', async () => {
    expect(normalizeOfflineStaticPath('/_next/static/chunks/offline.js?v=123')).toBe('/_next/static/chunks/offline.js')
    expect(normalizeOfflineStaticPath('/_next/static/chunks/offline.js?token=secret')).toContain('?token=secret')
    deps!.parse = () => ['/_next/static/chunks/offline.js?v=123']
    const fetcher = deps!.fetcher!
    deps!.fetcher = (async (input, init) => { const response = await fetcher(input, init); response.headers.set('cache-control', 'no-store'); return response }) as typeof fetch
    await prepareOfflineCache(preparation, undefined, deps)
    expect(put.mock.calls[0][0]).toBe('/_next/static/chunks/offline.js')
  })
  it('verifies media before caching and never stores profile/attempt payloads', async () => {
    const result = await prepareOfflineCache(preparation, undefined, deps)
    expect(result.files).toBe(3)
    expect(put.mock.calls.map(call => call[0])).toEqual(['/_next/static/chunks/offline.js', path, OFFLINE_SHELL])
    for (const call of (deps!.fetcher as ReturnType<typeof vi.fn>).mock.calls) expect(call[1]).toMatchObject({ credentials: 'omit', redirect: 'error' })
    expect(JSON.stringify(put.mock.calls)).not.toContain('private-parent')
  })
  it.each(['/everyen/play', '/everyen/play/offline-data', '/api/private', 'https://example.com/a.js', '/_next/static/../private.js', '/_next/static/%2e%2e/a.js', '/kids/media/../../private.wav'])('rejects non-public path %s', value => { expect(isOfflinePublicPath(value)).toBe(false) })
  it('writes nothing on hash mismatch, size mismatch, or private shell', async () => {
    await expect(prepareOfflineCache({ ...preparation, assets: [{ ...preparation.assets[0], sha256: '0'.repeat(64) }] }, undefined, deps)).rejects.toThrow()
    expect(put).not.toHaveBeenCalled()
    await expect(prepareOfflineCache({ ...preparation, assets: [{ ...preparation.assets[0], bytes: 2 }] }, undefined, deps)).rejects.toThrow()
    expect(put).not.toHaveBeenCalled()
    deps!.fetcher = vi.fn(async () => new Response(html, { headers: { 'content-type': 'text/html', 'cache-control': 'private, no-store' } })) as typeof fetch
    await expect(prepareOfflineCache(preparation, undefined, deps)).rejects.toThrow()
  })
  it('requires explicit shell metadata and enforces the declared total budget', async () => {
    deps!.fetcher = vi.fn(async () => new Response('<html>Authed home</html>', { headers: { 'content-type': 'text/html' } })) as typeof fetch
    await expect(prepareOfflineCache(preparation, undefined, deps)).rejects.toThrow()
    deps!.fetcher = vi.fn(async () => new Response(html, { headers: { 'content-type': 'text/html' } })) as typeof fetch
    await expect(prepareOfflineCache({ ...preparation, assets: [{ ...preparation.assets[0], bytes: 128 * 1024 * 1024 }] }, undefined, deps)).rejects.toThrow('크기')
    expect(put).not.toHaveBeenCalled()
  })
})
