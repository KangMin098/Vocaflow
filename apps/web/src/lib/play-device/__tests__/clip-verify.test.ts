// apps/web/src/lib/play-device/__tests__/clip-verify.test.ts
import { describe, expect, it, vi } from 'vitest'
import { clipIdOf, clipKindOf, expectedClipHash, prefetchClips, sha256Hex, verifyClip } from '../clip-verify'

const bytes = (text: string) => new TextEncoder().encode(text).buffer as ArrayBuffer
const deps = (body: Record<string, string | null>) => ({
  fetch: vi.fn(async (src: string) => ({ ok: body[src] != null, arrayBuffer: async () => bytes(body[src] ?? '') })),
  toUrl: vi.fn(() => 'blob:x'),
  report: vi.fn(),
})
const SRC = '/kids/media/voice-g1/guide/b-open.wav'

describe('clip-verify (B5)', () => {
  it('maps voice-g1 paths to index ids', () => {
    expect(clipIdOf(SRC)).toBe('guide/b-open')
    expect(clipIdOf('/other/a.mp3')).toBeNull()
    expect(clipKindOf(SRC)).toBe('guide')
    expect(clipKindOf('/kids/media/voice-g1/word/cat.wav')).toBe('word')
    expect(clipKindOf('/other/a.mp3')).toBe('other')
  })
  it('reads the v3 top-level map first, then clips[id].sha256, ignoring malformed values', () => {
    const h = 'a'.repeat(64)
    expect(expectedClipHash('x', { sha256: { x: h }, clips: { x: { sha256: 'b'.repeat(64) } } })).toBe(h)
    expect(expectedClipHash('x', { clips: { x: { sha256: h.toUpperCase() } } })).toBe(h)
    expect(expectedClipHash('x', { sha256: { x: 'zz' } })).toBeNull()
  })
  it('matching hash → ok blob url; mismatch → bad and reported; no hash → unchecked', async () => {
    const good = await sha256Hex(bytes('wav'))
    const d = deps({ [SRC]: 'wav' })
    expect(await verifyClip(SRC, { sha256: { 'guide/b-open': good } }, d)).toEqual({ state: 'ok', url: 'blob:x' })
    expect(await verifyClip(SRC, { sha256: { 'guide/b-open': 'f'.repeat(64) } }, d)).toEqual({ state: 'bad', reason: 'mismatch' })
    expect(d.report).toHaveBeenCalledWith(SRC, 'mismatch')
    expect(await verifyClip(SRC, {}, d)).toEqual({ state: 'unchecked', url: 'blob:x' })
  })
  it('fetch failure is bad, and prefetch fetches each src once', async () => {
    const d = deps({ [SRC]: null })
    expect(await verifyClip(SRC, {}, d)).toEqual({ state: 'bad', reason: 'fetch' })
    const d2 = deps({ [SRC]: 'wav' })
    const map = await prefetchClips([SRC, SRC, null, ''], {}, d2)
    expect(map.size).toBe(1)
    expect(d2.fetch).toHaveBeenCalledTimes(1)
  })
})
