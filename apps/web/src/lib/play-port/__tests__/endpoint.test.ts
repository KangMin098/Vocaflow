// apps/web/src/lib/play-port/__tests__/endpoint.test.ts
import { afterEach, describe, expect, it, vi } from 'vitest'
import { configurePlayEndpoint, playFetch, playUrl } from '../endpoint'

afterEach(() => { configurePlayEndpoint({ baseUrl: '' }); vi.unstubAllGlobals() })

describe('Play endpoint', () => {
  it('web keeps same-origin cookies and no bearer header', async () => {
    const fetcher = vi.fn(async () => new Response('{}'))
    vi.stubGlobal('fetch', fetcher)
    await playFetch('/api/kids/usage', { method: 'POST' })
    const [url, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('/api/kids/usage')
    expect(init.credentials).toBe('same-origin')
    expect(new Headers(init.headers).has('Authorization')).toBe(false)
  })
  it('pad app sends to the server with a bearer token and no cookies', async () => {
    const fetcher = vi.fn(async () => new Response('{}'))
    vi.stubGlobal('fetch', fetcher)
    configurePlayEndpoint({ baseUrl: 'https://api.example.test', token: async () => 'session-token' })
    await playFetch('/everyen/play/records?childId=a', { headers: { Accept: 'application/json' } })
    const [url, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://api.example.test/everyen/play/records?childId=a')
    expect(init.credentials).toBe('omit')
    expect(new Headers(init.headers).get('Authorization')).toBe('Bearer session-token')
    expect(new Headers(init.headers).get('Accept')).toBe('application/json')
  })
  it('rejects relative paths', () => {
    expect(() => playUrl('api/x')).toThrow()
  })
})
