// apps/web/src/lib/play-port/__tests__/media.test.ts
import { describe, expect, it, vi } from 'vitest'
import { createMediaResolver } from '../media'

const A = '/api/kids/story-media?book=1&page=1', B = '/api/kids/story-media?book=1&page=2'

describe('pad app story media', () => {
  it('swaps only private media strings, deduplicates fetches and leaves the original untouched', async () => {
    const fetcher = vi.fn(async (path: string) => new Response(path))
    let n = 0
    const media = createMediaResolver({ fetcher, toUrl: () => `blob:${++n}` })
    const data = { pages: [{ image: A, audio: B }, { image: A }], cover: '/kids/cover.png' }
    const out = await media.resolve(data)
    expect(out).toEqual({ pages: [{ image: 'blob:1', audio: 'blob:2' }, { image: 'blob:1' }], cover: '/kids/cover.png' })
    expect(data.pages[0].image).toBe(A)
    expect(fetcher).toHaveBeenCalledTimes(2)
    await media.resolve(data)
    expect(fetcher).toHaveBeenCalledTimes(2)
  })
  it('a failed fetch keeps the original address and is retried next time', async () => {
    let up = false
    const media = createMediaResolver({ fetcher: async () => (up ? new Response('x') : new Response('', { status: 503 })), toUrl: () => 'blob:ok' })
    expect(await media.one(A)).toBe(A)
    up = true
    expect(await media.one(A)).toBe('blob:ok')
  })
  it('never runs more fetches at once than the limit', async () => {
    let active = 0, peak = 0
    const media = createMediaResolver({ concurrency: 2, toUrl: () => 'blob:x', fetcher: async () => { active++; peak = Math.max(peak, active); await new Promise(r => setTimeout(r, 5)); active--; return new Response('x') } })
    await media.resolve(Array.from({ length: 7 }, (_, i) => `/api/kids/story-media?p=${i}`))
    expect(peak).toBe(2)
  })
  it('clearing (sign-out, another child) revokes blobs and fetches again', async () => {
    const revoke = vi.fn(), fetcher = vi.fn(async () => new Response('x'))
    const media = createMediaResolver({ fetcher, revoke, toUrl: () => 'blob:a' })
    await media.one(A)
    media.clear()
    await new Promise(r => setTimeout(r, 0))
    expect(revoke).toHaveBeenCalledWith('blob:a')
    await media.one(A)
    expect(fetcher).toHaveBeenCalledTimes(2)
  })
  it('data without private media is returned as is', async () => {
    const fetcher = vi.fn()
    const data = { a: 1 }
    expect(await createMediaResolver({ fetcher }).resolve(data)).toBe(data)
    expect(fetcher).not.toHaveBeenCalled()
  })
})
