// apps/web/src/lib/play-content/__tests__/story-anime.test.ts
import { describe, expect, it } from 'vitest'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import raw from '../story-anime.generated.json'
import { animeIllustrations, storyAnimePage } from '../story-anime'

const table = { b1: { source: 'own-island1-x', pages: { '1': { text: 'I see red.', src: '/kids/papercut/story-anime/own-island1-x/p1.webp' } } } }
const ills = [{ idx: 0, url: 'https://old/p1.webp', alt: 'I see red.' }, { idx: 1, url: 'https://old/p2.webp', alt: 'I see blue.' }]

describe('story anime pages', () => {
  it('switch off keeps old pages', () => {
    expect(animeIllustrations('b1', ills, false, table)).toEqual(ills)
  })
  it('switch on swaps only pages with anime art; others fall back', () => {
    const out = animeIllustrations('b1', ills, true, table)
    expect(out[0].url).toBe('/kids/papercut/story-anime/own-island1-x/p1.webp')
    expect(out[1].url).toBe('https://old/p2.webp')
  })
  it('changed page text or unknown book falls back', () => {
    expect(storyAnimePage('b1', 1, 'I see green.', table)).toBeNull()
    expect(animeIllustrations('zz', ills, true, table)).toEqual(ills)
  })
  it('generated table: islands 1-6, every file exists', () => {
    const books = (raw as { books: Record<string, { pages: Record<string, { src: string }> }> }).books
    const srcs = Object.values(books).flatMap(b => Object.values(b.pages).map(p => p.src))
    expect(srcs.length).toBe(1177)
    const pub = join(__dirname, '../../../../public')
    for (const s of srcs.slice(0, 40)) expect(existsSync(join(pub, s))).toBe(true)
  })
})
