// apps/web/src/components/kids/guide/__tests__/book-audio-pool.test.ts
import { afterEach, expect, it, vi } from 'vitest'
import { sha256Hex } from '@/lib/play-device/clip-verify'
import { bookAudioPool } from '../book-audio-pool'

const src = 'https://example.org/story.wav'
const bytes = new TextEncoder().encode('verified').buffer as ArrayBuffer
const response = { ok: true, arrayBuffer: async () => bytes }

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })

it('shares one download and plays exactly the checked bytes until the book closes', async () => {
  const fetch = vi.fn().mockResolvedValue(response)
  vi.stubGlobal('fetch', fetch)
  const create = vi.spyOn(URL, 'createObjectURL')
  const revoke = vi.spyOn(URL, 'revokeObjectURL')
  const pool = bookAudioPool({ urls: { [src]: await sha256Hex(bytes) } }, vi.fn())
  const warm = pool.warm('book', [src])
  const url = await pool.load(src)
  await warm
  expect(url).toMatch(/^blob:/)
  expect(await pool.load(src)).toBe(url)
  expect(pool.source(url!)).toBe(src)
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(create).toHaveBeenCalledTimes(1)
  expect(await (create.mock.calls[0][0] as Blob).text()).toBe('verified')
  pool.clear()
  expect(revoke).toHaveBeenCalledWith(url)
})

it('retries a failed fetch, but never turns mismatched bytes into sound', async () => {
  const fetch = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(response)
  vi.stubGlobal('fetch', fetch)
  const report = vi.fn()
  const create = vi.spyOn(URL, 'createObjectURL')
  const pool = bookAudioPool({ urls: { [src]: 'a'.repeat(64) } }, report)
  expect(await pool.load(src)).toBeNull()
  expect(await pool.load(src)).toBeNull()
  expect(await pool.load(src)).toBeNull()
  expect(fetch).toHaveBeenCalledTimes(2)
  expect(report.mock.calls).toEqual([[src, 'fetch'], [src, 'mismatch']])
  expect(create).not.toHaveBeenCalled()
})

it('discards late data after closing and lets the same component reopen', async () => {
  const fetch = vi.fn().mockResolvedValue(response)
  vi.stubGlobal('fetch', fetch)
  const create = vi.spyOn(URL, 'createObjectURL')
  const pool = bookAudioPool({ urls: { [src]: await sha256Hex(bytes) } }, vi.fn())
  const old = pool.load(src)
  pool.clear()
  expect(await old).toBeNull()
  expect(create).not.toHaveBeenCalled()
  expect(await pool.load(src)).toMatch(/^blob:/)
  pool.clear()
})

it('aborts stalled response bodies, permits a new verified request and silently cancels on close', async () => {
  const digest = await sha256Hex(bytes)
  vi.useFakeTimers()
  try {
    const report = vi.fn()
    const pool = bookAudioPool({ urls: { [src]: digest } }, report)
    const stalled = (_url: string, { signal }: RequestInit) => Promise.resolve({
      ok: true,
      arrayBuffer: () => new Promise((_, reject) => signal!.addEventListener('abort', () => reject(new Error('aborted')))),
    })
    const fetch = vi.fn(stalled).mockResolvedValueOnce(response)
    vi.stubGlobal('fetch', fetch)
    expect(await pool.load(src)).toMatch(/^blob:/)
    pool.clear()
    const request = pool.load(src)
    await vi.advanceTimersByTimeAsync(29_999)
    expect(report).not.toHaveBeenCalled()
    expect(pool.load(src)).toBe(request)
    await vi.advanceTimersByTimeAsync(1)
    expect(await request).toBeNull()
    expect(report).toHaveBeenCalledWith(src, 'fetch')
    fetch.mockResolvedValueOnce(response)
    expect(await pool.load(src)).toMatch(/^blob:/)
    pool.clear()
    const closing = pool.load(src)
    await vi.advanceTimersByTimeAsync(0)
    pool.clear()
    expect(await closing).toBeNull()
    expect(report).toHaveBeenCalledTimes(1)
    expect(vi.getTimerCount()).toBe(0)
  } finally { vi.useRealTimers() }
})
