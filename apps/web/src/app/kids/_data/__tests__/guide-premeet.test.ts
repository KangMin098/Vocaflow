// apps/web/src/app/kids/_data/__tests__/guide-premeet.test.ts
import { describe, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => null }))
vi.mock('@/lib/play-content/voice', () => ({ wordClipSrc: (id?: string) => (id === 'word/loom@b' ? '/a/loom-in-book.mp3' : id === 'word/cat' ? '/a/cat.mp3' : null) }))
import { premeetWords } from '../guide-server'

const pages = [0, 1, 2].map(i => ({ image: `p${i}.png` }))

describe('premeetWords (contract v3 §6)', () => {
  it('empty when the bundle has no premeet (v1 packs read unchanged)', () => {
    expect(premeetWords({}, pages, 1)).toEqual([])
  })
  it('scene picture from the page, read_as uses only the in-book clip, missing clip is text only', () => {
    const out = premeetWords({ premeet: { words: [
      { word: 'Loom', layer: 'story', page: 2, clips: ['word/loom', 'word/loom@b'], read_as: 'lum' },
      { word: 'cat', layer: 'curriculum', page: 1, clips: ['word/cat', 'word/cat@b'] },
      { word: 'kite', layer: 'story', page: 1 },
      { word: 'ghost', layer: 'story', page: 9 },
    ], names: ['Akku'] } }, pages, 3)
    expect(out.map(w => [w.word, w.picture, w.sound, w.scenePage])).toEqual([
      ['loom', 'p1.png', '/a/loom-in-book.mp3', 1],
      ['cat', 'p0.png', '/a/cat.mp3', 0],
      ['kite', 'p0.png', null, 0],
    ])
  })
  it('leaves out words the child already knows', () => {
    const out = premeetWords({ premeet: { words: [{ word: 'loom', layer: 'story', page: 1 }, { word: 'kite', layer: 'story', page: 1 }] } }, pages, 3, new Set(['loom']))
    expect(out.map(w => w.word)).toEqual(['kite'])
  })
  it('island 1–2 keeps the daily cap of 8', () => {
    const words = Array.from({ length: 10 }, (_, i) => ({ word: `w${i}`, layer: 'story', page: 1 }))
    expect(premeetWords({ premeet: { words } }, pages, 1)).toHaveLength(8)
  })
})
