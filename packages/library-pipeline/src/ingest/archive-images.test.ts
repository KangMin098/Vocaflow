// packages/library-pipeline/src/ingest/archive-images.test.ts
import { createHash } from 'node:crypto'
import { describe, expect, it, vi } from 'vitest'
import { archiveBookImages, imageKind } from './archive-images'

const png = (n: number) => new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, n])
const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2])
const sha = (b: Uint8Array) => createHash('sha256').update(b).digest('hex')
const raw = {
  source: 'storyweaver' as const,
  source_id: '62772-tell-me',
  cover_image_url: 'https://sw.example/cover.jpg',
  illustrations: [
    { idx: 0, url: 'https://sw.example/p1.png', alt: 'A drone' },
    { idx: 1, url: 'https://sw.example/p2.png' },
  ],
}
const files: Record<string, Uint8Array> = { 'https://sw.example/cover.jpg': jpg, 'https://sw.example/p1.png': png(1), 'https://sw.example/p2.png': png(2) }

describe('archiveBookImages', () => {
  it('stores every page and the cover under content addresses and keeps the origin', async () => {
    const upload = vi.fn(async (key: string) => `https://cdn.example/${key}`)
    const out = await archiveBookImages(raw, { upload, fetchBytes: async url => files[url]! })
    expect(upload).toHaveBeenCalledTimes(3)
    expect(upload).toHaveBeenCalledWith(`storyweaver/62772-tell-me/${sha(png(1))}.png`, png(1), 'image/png')
    expect(out.illustrations[0]).toEqual({ idx: 0, alt: 'A drone', url: `https://cdn.example/storyweaver/62772-tell-me/${sha(png(1))}.png`, sha256: sha(png(1)), source_url: 'https://sw.example/p1.png' })
    expect(out.cover_image_url).toBe(`https://cdn.example/storyweaver/62772-tell-me/${sha(jpg)}.jpg`)
    expect(out.cover_sha256).toBe(sha(jpg))
    expect(out.illustrations.every(item => !item.url.includes('sw.example'))).toBe(true)
  })
  it('re-archiving an archived row downloads from the recorded origin again', async () => {
    const first = await archiveBookImages(raw, { upload: async key => `https://cdn.example/${key}`, fetchBytes: async url => files[url]! })
    const fetchBytes = vi.fn(async (url: string) => files[url]!)
    const again = await archiveBookImages({ ...raw, illustrations: first.illustrations, cover_image_url: undefined }, { upload: async key => `https://cdn.example/${key}`, fetchBytes })
    expect(fetchBytes.mock.calls.map(c => c[0])).toEqual(['https://sw.example/p1.png', 'https://sw.example/p2.png'])
    expect(again.illustrations).toEqual(first.illustrations)
  })
  it('stops the whole book on a failed, oversized or non-image page', async () => {
    const upload = vi.fn(async (key: string) => key)
    await expect(archiveBookImages(raw, { upload, fetchBytes: async () => { throw new Error('403') } })).rejects.toThrow(/내려받기/)
    await expect(archiveBookImages(raw, { upload, fetchBytes: async () => png(1), maxBytes: 4 })).rejects.toThrow(/크기/)
    await expect(archiveBookImages(raw, { upload, fetchBytes: async () => new TextEncoder().encode('<html>') })).rejects.toThrow(/형식/)
  })
  it('falls back to a smaller StoryWeaver crop size when a page is over the limit', async () => {
    const big = new Uint8Array([0x47, 0x49, 0x46, 1, 2, 3, 4, 5, 6, 7])
    const small = new Uint8Array([0x47, 0x49, 0x46, 1])
    const seen: string[] = []
    const fetchBytes = async (url: string) => (seen.push(url), url.includes('/size5/') ? small : big)
    const one = { source: 'storyweaver' as const, source_id: 'x', illustrations: [{ idx: 0, url: 'https://sw.example/c/size7/a.gif' }] }
    const out = await archiveBookImages(one, { upload: async (key) => key, fetchBytes, maxBytes: 5 })
    expect(seen).toEqual(['https://sw.example/c/size7/a.gif', 'https://sw.example/c/size6/a.gif', 'https://sw.example/c/size5/a.gif'])
    expect(out.illustrations[0]?.source_url).toBe('https://sw.example/c/size7/a.gif')
  })

  it('shrinks an oversized image with the injected shrinker when no smaller crop exists', async () => {
    const shrink = vi.fn(async () => png(0))
    const one = { source: 'book_dash' as const, source_id: 'x', illustrations: [], cover_image_url: 'https://bd.example/cover.jpg' }
    const out = await archiveBookImages(one, { upload: async (key) => key, fetchBytes: async () => new Uint8Array([...png(0), ...new Uint8Array(20)]), maxBytes: 12, shrink })
    expect(shrink).toHaveBeenCalledOnce()
    expect(out.cover_image_url).toMatch(/\.png$/)
  })

  it('recognises the supported image signatures only', () => {
    expect(imageKind(jpg)?.ext).toBe('jpg')
    expect(imageKind(png(0))?.ext).toBe('png')
    expect(imageKind(new Uint8Array([1, 2, 3, 4]))).toBeNull()
  })
})
