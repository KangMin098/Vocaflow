// apps/web/src/lib/library/story/__tests__/classic-source.test.ts
import { createHash } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'
import carol from '@/lib/reader/__fixtures__/illustrated-books/a-christmas-carol-ch1.json'
import manifest from '@/lib/reader/books/a-christmas-carol.json'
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
