// apps/web/src/components/kids/offline/worker.test.ts
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { runInNewContext } from 'node:vm'
import { describe, expect, it, vi } from 'vitest'
const code = readFileSync(resolve(process.cwd(), 'public/everyen-play-sw.js'), 'utf8')
function worker() {
  const listeners: Record<string, (event: unknown) => void> = {}
  const match = vi.fn(async () => new Response('abcdefghij', { headers: { 'content-type': 'audio/wav' } }))
  const fetcher = vi.fn(async () => { throw new Error('offline') })
  const scope = { Response, Headers, URL, fetch: fetcher, caches: { open: vi.fn(async () => ({ match })) }, self: { location: { origin: 'https://app.example' }, addEventListener: (name: string, callback: (event: unknown) => void) => { listeners[name] = callback }, skipWaiting: vi.fn(), clients: { claim: vi.fn() } } }
  runInNewContext(code, scope)
  return { scope, listeners, match, fetcher }
}
describe('offline service worker boundaries', () => {
  it('supports exact/suffix/open audio ranges and rejects malformed or unsatisfiable ranges', async () => {
    const { scope } = worker()
    for (const [range, body] of [['bytes=2-5', 'cdef'], ['bytes=-3', 'hij'], ['bytes=7-', 'hij']]) {
      const response = await runInNewContext(`playRange(new Response('abcdefghij'), '${range}')`, scope)
      expect(response.status).toBe(206); expect(await response.text()).toBe(body)
    }
    for (const range of ['bytes=30-', 'bytes=2-1', 'bytes=0-1,3-4', 'bytes=-0', 'invalid']) {
      expect((await runInNewContext(`playRange(new Response('abcdefghij'), '${range}')`, scope)).status).toBe(416)
    }
  })
  it('never handles authed API, external, query or mutation requests', () => {
    const { listeners } = worker()
    for (const [url, method] of [['https://app.example/everyen/play/offline-data', 'GET'], ['https://app.example/everyen/play/offline-sync', 'POST'], ['https://foreign.example/kids/media/a.wav', 'GET'], ['https://app.example/kids/media/a.wav?private=1', 'GET']]) {
      const respondWith = vi.fn()
      listeners.fetch({ request: { url, method, mode: 'cors' }, respondWith })
      expect(respondWith).not.toHaveBeenCalled()
    }
  })
  it('falls back to only the public shell and never puts network auth pages in cache', async () => {
    const { listeners, match } = worker()
    let result: Promise<Response> | undefined
    listeners.fetch({ request: { url: 'https://app.example/everyen/play', method: 'GET', mode: 'navigate' }, respondWith: (promise: Promise<Response>) => { result = promise } })
    expect((await result!).status).toBe(302)
    expect((await result!).headers.get('location')).toBe('https://app.example/everyen/play/offline')
    expect(match).toHaveBeenCalledWith('/everyen/play/offline')
    expect(code).not.toMatch(/cache\.put|caches\.delete/)
  })
})
