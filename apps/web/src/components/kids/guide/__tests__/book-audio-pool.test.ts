// apps/web/src/components/kids/guide/__tests__/book-audio-pool.test.ts
import { afterEach, expect, it, vi } from 'vitest'
import { sha256Hex } from '@/lib/play-device/clip-verify'
import { hasBook, keepBook, storedBooks } from '@/lib/play-device/book-store'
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

it('lets a requested sentence bypass queued preloads, then reuses the verified result', async () => {
  const urls = Array.from({ length: 10 }, (_, i) => src + '?line=' + i)
  const hash = await sha256Hex(bytes)
  const pool = bookAudioPool({ urls: Object.fromEntries(urls.map(url => [url, hash])) }, vi.fn())
  let release!: () => void
  const stalled = new Promise<void>(resolve => { release = resolve })
  const fetch = vi.fn(async (url: string) => {
    if (url !== urls[9]) await stalled
    return response
  })
  vi.stubGlobal('fetch', fetch)
  const warm = pool.warm('book', urls)
  try {
    const chosen = await pool.load(urls[9])
    expect(chosen).toMatch(/^blob:/)
    expect(fetch.mock.calls.map(([url]) => url)).toEqual([...urls.slice(0, 3), urls[9]])
    release()
    await warm
    expect(await pool.load(urls[9])).toBe(chosen)
    expect(fetch).toHaveBeenCalledTimes(urls.length)
    expect(new Set(fetch.mock.calls.map(([url]) => url))).toEqual(new Set(urls))
  } finally { pool.clear(); release(); await warm }
})

it('does not start queued downloads when the book closes during warmup', async () => {
  const urls = Array.from({ length: 10 }, (_, i) => src + '?line=' + i)
  const hash = await sha256Hex(bytes)
  const pool = bookAudioPool({ urls: Object.fromEntries(urls.map(url => [url, hash])) }, vi.fn())
  const fetch = vi.fn().mockResolvedValue(response)
  vi.stubGlobal('fetch', fetch)
  const warm = pool.warm('book', urls)
  pool.clear()
  await warm
  expect(fetch.mock.calls.map(call => call[0])).toEqual(urls.slice(0, 3))
  expect(await pool.load(urls[9])).toMatch(/^blob:/)
  pool.clear()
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

it('rechecks device narration before offline playback and replaces corrupt audio only from verified bytes', async () => {
  const hash = await sha256Hex(bytes)
  const url = 'https://books.example.org/storage/v1/object/public/play-book-audio/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee/story/' + hash + '.wav'
  const key = '/__guide-book-audio/' + hash + '.wav'
  const store = new Map<string, Response>()
  const cache = {
    match: async (k: string) => store.get(k)?.clone(),
    put: async (k: string, res: Response) => { store.set(k, res) },
    delete: async (k: string) => store.delete(k),
  }
  vi.stubGlobal('caches', { open: async () => cache })
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://books.example.org')
  const fetch = vi.fn().mockResolvedValueOnce(response).mockRejectedValue(new Error('offline'))
  vi.stubGlobal('fetch', fetch)
  const report = vi.fn()
  const pool = bookAudioPool({ urls: { [url]: hash } }, report)
  try {
    await pool.warm('book', [url])
    pool.clear()
    expect(store.has(key)).toBe(true)
    expect(await pool.load(url)).toMatch(/^blob:/)
    expect(fetch).toHaveBeenCalledTimes(1)
    pool.clear()
    const wrong = bookAudioPool({ urls: { [url]: 'b'.repeat(64) } }, report)
    expect(await wrong.load(url)).toBeNull()
    wrong.clear()
    store.set(key, new Response('corrupt'))
    expect(await pool.load(url)).toBeNull()
    expect(store.has(key)).toBe(false)
    expect(report).toHaveBeenCalledWith(url, 'mismatch')
    fetch.mockResolvedValueOnce(response)
    await pool.warm('book', [url])
    expect(await store.get(key)?.clone().text()).toBe('verified')
  } finally { pool.clear(); vi.unstubAllEnvs() }
})

it('keeps a verified selection on early close without losing unread cached clips or claiming the whole book', async () => {
  const base = 'https://books.example.org/storage/v1/object/public/play-book-audio/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee/clear/'
  const data = Array.from({ length: 5 }, (_, i) => new Uint8Array(i + 1).buffer)
  const hashes = await Promise.all(data.map(sha256Hex))
  const urls = hashes.map(hash => base + hash + '.wav')
  const keys = hashes.map(hash => '/__guide-book-audio/' + hash + '.wav')
  const index = { urls: Object.fromEntries(urls.map((url, i) => [url, hashes[i]])) }
  const store = new Map<string, Response>()
  vi.stubGlobal('caches', { open: async () => ({
    match: async (key: string) => store.get(key)?.clone(),
    put: async (key: string, res: Response) => { store.set(key, res) },
    delete: async (key: string) => store.delete(key),
  }) })
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://books.example.org')
  const fetch = vi.fn((url: string, { signal }: RequestInit) => url === urls[4]
    ? Promise.resolve(new Response(data[4]))
    : new Promise<Response>((_, reject) => signal!.addEventListener('abort', () => reject(new Error('closed')))))
  vi.stubGlobal('fetch', fetch)
  const pool = bookAudioPool(index, vi.fn())
  try {
    await keepBook('book', [{ src: keys[3], bytes: data[3] }])
    const pending = pool.warm('book', urls)
    expect(await pool.load(urls[4])).toMatch(/^blob:/)
    await pool.clear()
    await pending
    expect(await hasBook('book', keys.slice(3))).toBe(true)
    expect(await hasBook('book', keys)).toBe(false)
    expect(await storedBooks()).toEqual({ books: 1, bytes: 9 })
    fetch.mockClear().mockRejectedValue(new Error('offline'))
    const reopened = bookAudioPool(index, vi.fn())
    try {
      for (const url of urls.slice(3)) expect(await reopened.load(url)).toMatch(/^blob:/)
      expect(fetch).not.toHaveBeenCalled()
      expect(await reopened.load(urls[0])).toBeNull()
    } finally { reopened.clear() }
  } finally { pool.clear(); vi.unstubAllEnvs() }
})

it('reports verified files separately from a completed save and retries only missing narration', async () => {
  const hash = await sha256Hex(bytes)
  const other = new TextEncoder().encode('another').buffer as ArrayBuffer
  const otherHash = await sha256Hex(other)
  const base = 'https://books.example.org/storage/v1/object/public/play-book-audio/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee/clear/'
  const a = base + hash + '.wav', b = base + otherHash + '.wav'
  const store = new Map<string, Response>()
  let quota = true
  const cache = {
    match: async (k: string) => store.get(k)?.clone(),
    put: async (k: string, res: Response) => {
      if (quota) throw new Error('quota')
      store.set(k, res)
    },
    delete: async (k: string) => store.delete(k),
  }
  vi.stubGlobal('caches', { open: async () => cache })
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://books.example.org')
  const fetch = vi.fn().mockResolvedValueOnce(response).mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce({ ok: true, arrayBuffer: async () => other })
  vi.stubGlobal('fetch', fetch)
  const pool = bookAudioPool({ urls: { [a]: hash, [b]: otherHash } }, vi.fn())
  const progress = vi.fn()
  try {
    await expect(pool.warm('book', [a, b], progress)).rejects.toThrow('quota')
    expect(progress.mock.calls).toEqual([[a]])
    expect(store.size).toBe(0)
    quota = false
    pool.retryMissing()
    const entry = await pool.warm('book', [a, b], progress)
    expect(entry?.srcs).toHaveLength(2)
    expect(fetch.mock.calls.map(call => call[0])).toEqual([a, b, b])
    expect(progress).toHaveBeenCalledTimes(3)
  } finally { pool.clear(); vi.unstubAllEnvs() }
})
