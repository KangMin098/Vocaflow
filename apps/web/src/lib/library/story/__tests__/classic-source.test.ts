// apps/web/src/lib/library/story/__tests__/classic-source.test.ts
import corrections from '../classic-alt.json'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'
import carol from '@/lib/reader/__fixtures__/illustrated-books/a-christmas-carol-ch1.json'
import manifest from '@/lib/reader/books/a-christmas-carol.json'
import { buildParagraphsFromContent } from '@/app/(main)/text/[id]/text-content-helpers'
import scarlet from '@/lib/reader/__fixtures__/scarlet-ch1.json'
import scarletChapters from '@/lib/reader/scarlet/chapters.json'
import { resolveScarletIllustratedPages, SCARLET_BOOK_ID } from '@/lib/reader/illustrated-pages'
import artIndex from '../classic-art.generated.json'
import * as reviewed from '@/lib/reader/reviewed-book-illustrations'
import { readerWebpEvidence } from '@/lib/reader/__tests__/reader-delivery-evidence'
import { classicArtUrl, matchesClassicArt, resolveClassicArt } from '../classic-art'
import { loadClassicSource } from '../classic-source'

const id = manifest.bookId
const digestOf = (base: string) => createHash('sha256').update(
  [480, 720].map(size => readerWebpEvidence(base, size).sha256).join('\n'),
).digest('hex')
const defaults = {
  id, title: 'A Christmas Carol', author: 'Charles Dickens', source: 'standard_ebooks',
  source_id: 'charles-dickens/a-christmas-carol', source_url: null, license: 'CC0-1.0',
  chapter_count: 1, curation_metadata: {},
}

function mockClient(book: typeof defaults | null = defaults, chapters = [carol], chunks = chapters) {
  const query = {
    select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), not: vi.fn().mockReturnThis(),
    maybeSingle: async () => ({ data: book, error: null }),
  }
  const from = vi.fn((table: string) => {
    if (table === 'library_books') return query
    const data = table === 'library_chapters_master' ? chapters : chunks.map(c => ({ hash: c.content_hash, content: c.content }))
    return { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), in: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(), range: async () => ({ data, error: null }) }
  })
  return { client: { from } as unknown as SupabaseClient, query, from }
}

describe('loadClassicSource', () => {
  it('binds every indexed edition to its Reader files, reviewed captions and chapter hashes', () => {
    const origin = 'https://example.supabase.co'
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', origin)
    const sourceHash = createHash('sha256').update(scarlet.content).digest('hex')
    const pages = resolveScarletIllustratedPages(scarlet.content, sourceHash,
      buildParagraphsFromContent(scarlet.content, scarlet.paragraph_offsets))
    const scarletBook = { bookId: SCARLET_BOOK_ID, chapters: [{ chapter: 1, sourceHash, pages }, ...scarletChapters] }
    const books = new Map<string, { origin: string; illustration: { sha256: string; alt_ko: string; width: number; height: number } }[]>()
    const expected = new Map(Object.entries(corrections).map(([id, entries]) => [id, new Map(Object.entries(entries))]))
    const seen = new Set<string>()
    let count = 0
    try {
      for (const { bookId, name } of artIndex.editions) {
        const book: {
          bookId: string
          chapters: { chapter: number; sourceHash: string; pages: { number: number; imageBase: string | null; alt: string }[] }[]
        } = name === 'scarlet' ? scarletBook :
          JSON.parse(readFileSync('src/lib/reader/books/' + name + '.json', 'utf8'))
        expect(book.bookId).toEqual(bookId)
        const chapters = book.chapters.map(c => ({
          chapterIndex: c.chapter, sourceHash: c.sourceHash, paragraphs: [], title: null, sourceUrl: null,
        }))
        const illustrations = book.chapters.flatMap(c => c.pages.flatMap(p => {
          if (!p.imageBase) return []
          const imageBase = origin + '/storage/v1/object/public/book-reader-assets/reader-illustrations/' + digestOf(p.imageBase)
          return [{ chapterIndex: c.chapter, pageNumber: p.number, alt: p.alt, imageBase, imageUrl: imageBase + '-720.webp',
            startParagraph: 0, endParagraph: 0, clueParagraph: 0, imagePosition: 'center' }]
        }))
        const assets = book.chapters.flatMap(c => c.pages.flatMap(p => p.imageBase ? [{
          origin: 'inherited_from_source',
          illustration: { sha256: readerWebpEvidence(p.imageBase, 720).sha256, alt_ko: p.alt, width: 720, height: 1080 },
        }] : []))
        count += assets.length
        const edits = assets.map(({ illustration }) => {
          const hash = createHash('sha256').update(illustration.alt_ko).digest('hex')
          const alt = expected.get(bookId)?.get(hash)
          if (alt) seen.add(bookId + hash)
          return alt
        })
        if (edits.some(Boolean)) {
          expect(matchesClassicArt(bookId, assets)).toBe(false)
          assets.forEach(({ illustration }, i) => {
            const alt = edits[i]
            if (alt) illustration.alt_ko = alt
          })
        }
        expect(matchesClassicArt(bookId, assets), name).toBe(true)
        const other = books.get(bookId)
        if (other) expect(matchesClassicArt(bookId, [other[0]!, ...assets.slice(1)]), name).toBe(false)
        books.set(bookId, assets)
        const source = { ...defaults, bookId, chapters, illustrations, sourceHash, sourceId: null, sourceUrl: null, attribution: null }
        const placements = illustrations.map((p, i) => ({ ...p, unit: i, after: 0 }))
        expect(resolveClassicArt(source, placements), name).toEqual(assets.map(({ illustration }, unit) => ({
          unit, after: 0, sha256: illustration.sha256, alt: illustration.alt_ko, width: 720, height: 1080,
        })))
        const first = book.chapters.flatMap(c => c.pages).find(p => !!p.imageBase)!
        const small = readerWebpEvidence(first.imageBase!, 480).sha256
        expect(matchesClassicArt(null, [{ origin: 'newly_produced', illustration: { ...assets[0]!.illustration, sha256: small } }])).toBe(false)
        expect(classicArtUrl(small)).toBeNull()
      }
      expect(seen.size).toBe([...expected.values()].reduce((sum, entries) => sum + entries.size, 0))
      expect([books.size, artIndex.editions.length, count]).toEqual([35, 40, 5071])
    } finally {
      vi.unstubAllEnvs()
    }
  }, 30000)

  it('binds reviewed omissions to the book, display position and original file metadata', async () => {
    const chapter = artIndex.editions[0]!
    const bytes = Buffer.from(chapter.chapters[0]![2] as string, 'base64')
    const sha256 = bytes.toString('hex', 6, 38)
    const width = bytes.readUInt16BE(2)
    const height = bytes.readUInt16BE(4)
    const image = { stage: 'scene-1', after_paragraph: 0, sha256, width, height, alt_ko: '검수된 장면' }
    const asset = { origin: 'inherited_from_source', unit_ids: [image.stage], illustration: image }
    const hash = createHash('sha256').update(JSON.stringify([
      [asset.unit_ids, image.stage, 0, sha256, width, height, image.alt_ko],
    ])).digest('hex')
    vi.resetModules()
    vi.doMock('../classic-reviewed-layouts.json', () => ({ default: { [chapter.bookId]: hash } }))
    try {
      const { matchesClassicArt: matches } = await import('../classic-art')
      expect(matches(chapter.bookId, [asset])).toBe(true)
      expect(matches('other', [asset])).toBe(false)
      expect(matches(chapter.bookId, [{ ...asset, unit_ids: ['scene-2'] }])).toBe(false)
      for (const change of [{ after_paragraph: 1 }, { alt_ko: '다른 그림' }, { sha256: '0'.repeat(64) }]) {
        expect(matches(chapter.bookId, [{ ...asset, illustration: { ...image, ...change } }])).toBe(false)
      }
      expect(matches(chapter.bookId, [asset, asset])).toBe(false)
    } finally {
      vi.doUnmock('../classic-reviewed-layouts.json')
      vi.resetModules()
    }
  })

  it('requires every inherited file in reviewed order, with its exact metadata and source book', () => {
    const assets = manifest.chapters.flatMap(chapter => chapter.pages.map(page => ({
      origin: 'inherited_from_source',
      illustration: { sha256: readerWebpEvidence(page.imageBase, 720).sha256, alt_ko: page.alt, width: 720, height: 1080 },
    })))
    expect(matchesClassicArt(id, assets)).toBe(true)
    expect(matchesClassicArt(null, assets)).toBe(false)
    expect(matchesClassicArt('other', assets)).toBe(false)
    expect(matchesClassicArt(id, assets.slice(1))).toBe(false)
    expect(matchesClassicArt(id, [...assets, assets[0]!])).toBe(false)
    expect(matchesClassicArt(id, [...assets].reverse())).toBe(false)
    expect(matchesClassicArt(id, Array(assets.length))).toBe(false)
    const [first, ...rest] = assets
    const own = { origin: 'newly_produced', illustration: { ...first!.illustration, sha256: '0'.repeat(64) } }
    const disguised = { ...first!, origin: 'newly_produced' }
    expect(matchesClassicArt(null, [])).toBe(true)
    expect(matchesClassicArt('other', [own])).toBe(true)
    expect(matchesClassicArt(id, [first!, own, ...rest])).toBe(true)
    expect(matchesClassicArt(id, [disguised])).toBe(false)
    expect(matchesClassicArt('other', [disguised])).toBe(false)
    expect(matchesClassicArt(id, [...assets, disguised])).toBe(false)
    expect(matchesClassicArt(id, assets.map(asset => ({ ...asset, origin: 'newly_produced' })))).toBe(false)
    expect(matchesClassicArt(id, [{ ...first!, origin: 'newly_produced' }, ...rest])).toBe(false)
    expect(matchesClassicArt(id, [{ origin: 'inherited_from_source', illustration: null }, ...rest])).toBe(false)
    for (const change of [{ width: 480 }, { height: 480 }, { sha256: assets[1]!.illustration.sha256 }, { alt_ko: 'changed' }]) {
      expect(matchesClassicArt(id, [{ ...first!, illustration: { ...first!.illustration, ...change } }, ...rest])).toBe(false)
    }
  })

  it('maps every verified file hash only to the corresponding Reader 720 rendition', () => {
    const origin = 'https://example.supabase.co'
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', origin)
    try {
      for (const page of manifest.chapters.flatMap(chapter => chapter.pages)) {
        const hash = readerWebpEvidence(page.imageBase, 720).sha256
        expect(classicArtUrl(hash)).toBe(origin + '/storage/v1/object/public/book-reader-assets/reader-illustrations/' + digestOf(page.imageBase) + '-720.webp')
        expect(classicArtUrl(digestOf(page.imageBase))).toBeNull()
      }
      expect(classicArtUrl('https://external.example/a.webp')).toBeNull()
      expect(classicArtUrl('0'.repeat(64))).toBeNull()
      vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', '')
      expect(classicArtUrl(readerWebpEvidence(manifest.chapters[0]!.pages[0]!.imageBase, 720).sha256)).toBeNull()
    } finally {
      vi.unstubAllEnvs()
    }
  })

  it('binds placements to the reviewed book, chapter hash, image, alt and file metadata', async () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://example.supabase.co')
    try {
      const pages = manifest.chapters[0]!.pages
      const curation_metadata = {
        reader_illustration_provider: 'supabase',
        reader_illustration_assets: Object.fromEntries(pages.map(p => [p.imageBase, digestOf(p.imageBase)])),
      }
      const source = await loadClassicSource(mockClient({ ...defaults, curation_metadata }).client, id)
      const first = pages[0]!
      const placement = { chapterIndex: 1, pageNumber: 1, unit: 0, after: 2 }
      expect(resolveClassicArt(source, [placement])).toEqual([{
        unit: 0, after: 2, sha256: readerWebpEvidence(first.imageBase, 720).sha256,
        alt: first.alt, width: 720, height: 1080,
      }])
      expect(() => resolveClassicArt({ ...source, bookId: 'other' }, [placement])).toThrow()
      expect(() => resolveClassicArt({ ...source, chapters: [] }, [placement])).toThrow()
      expect(() => resolveClassicArt(source, [{ ...placement, after: -1 }])).toThrow()
      for (const override of [{ imageUrl: 'https://external.example/remote.webp' }, { alt: 'changed' }]) {
        const illustrations = [{ ...source.illustrations[0]!, ...override }]
        expect(() => resolveClassicArt({ ...source, illustrations }, [placement])).toThrow()
      }
    } finally {
      vi.unstubAllEnvs()
    }
  })

  it('requires an English book on the public catalog before any chapter query', async () => {
    const { client, query, from } = mockClient(null)
    await expect(loadClassicSource(client, 'invalid')).rejects.toThrow()
    expect(from).not.toHaveBeenCalled()
    await expect(loadClassicSource(client, id)).rejects.toThrow()
    expect(from).toHaveBeenCalledTimes(1)
    expect(query.eq).toHaveBeenCalledWith('id', id)
    expect(query.eq).toHaveBeenCalledWith('language', 'en')
    expect(query.eq).toHaveBeenCalledWith('status', 'published')
    expect(query.eq).toHaveBeenCalledWith('copyright_safe_in_kr', true)
    expect(query.not).toHaveBeenCalledWith('published_at', 'is', null)
  })

  it('preserves source ranges and binds reviewed artwork after excluding the chapter marker', async () => {
    const result = await loadClassicSource(mockClient().client, id)
    expect(result.chapters[0]?.paragraphs[0]).toMatch(/^Marley was dead/)
    expect(result.chapters[0]?.sourceHash).toBe(carol.content_hash)
    expect(result.sourceUrl).toBe(carol.source_href)
    expect(result.illustrations).toHaveLength(manifest.chapters[0]!.pages.length)
    const first = result.illustrations[0]!
    expect(first).toMatchObject({ chapterIndex: 1, pageNumber: 1, startParagraph: 0 })
    expect(first.imageUrl).toBe(manifest.chapters[0]!.pages[0]!.imageBase + '-720.webp')
    expect(result.chapters[0]?.paragraphs[first.clueParagraph]).toContain(manifest.chapters[0]!.pages[0]!.clue)
  })

  it('rejects missing chapters, missing chunks and altered content', async () => {
    await expect(loadClassicSource(mockClient(defaults, []).client, id)).rejects.toThrow('목차')
    await expect(loadClassicSource(mockClient(defaults, [carol], []).client, id)).rejects.toThrow('본문')
    await expect(loadClassicSource(mockClient(defaults, [carol], [{ ...carol, content: 'changed' }]).client, id)).rejects.toThrow('본문')
  })

  it('rejects a partial review or missing clue instead of dropping a page', async () => {
    const resolve = reviewed.resolveReviewedBookIllustrations
    const spy = vi.spyOn(reviewed, 'resolveReviewedBookIllustrations')
    try {
      spy.mockImplementationOnce((...args) => resolve(...args).slice(1))
      await expect(loadClassicSource(mockClient().client, id)).rejects.toThrow('검수된 삽화')
      spy.mockImplementationOnce((...args) => resolve(...args).map(page => ({ ...page, clueSentenceId: -1 })))
      await expect(loadClassicSource(mockClient().client, id)).rejects.toThrow('근거 단락')
    } finally {
      spy.mockRestore()
    }
  })

  it('does not reuse the previous illustration review when the content changes', async () => {
    const content = 'One.  Two.\n\nThree.'
    const chapter = { ...carol, content, paragraph_offsets: [], content_hash: createHash('sha256').update(content).digest('hex') }
    await expect(loadClassicSource(mockClient(defaults, [chapter]).client, id)).rejects.toThrow('검수된 삽화')
    const unillustrated = { ...defaults, id: '11111111-1111-4111-a111-111111111111' }
    const changed = await loadClassicSource(mockClient(unillustrated, [chapter]).client, unillustrated.id)
    expect(changed.chapters[0]?.paragraphs).toEqual(['One.  Two.', 'Three.'])
    expect(changed.illustrations).toEqual([])
    const assets = { ...unillustrated, curation_metadata: { reader_illustration_assets: { a: 'b' } } }
    const other = await loadClassicSource(mockClient(assets, [chapter]).client, unillustrated.id)
    expect(other.sourceHash).not.toBe(changed.sourceHash)
  })
})
