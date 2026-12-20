// apps/web/src/lib/library/story/__tests__/classic-source.test.ts
import { createHash } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'
import carol from '@/lib/reader/__fixtures__/illustrated-books/a-christmas-carol-ch1.json'
import manifest from '@/lib/reader/books/a-christmas-carol.json'
import * as reviewed from '@/lib/reader/reviewed-book-illustrations'
import { loadClassicSource } from '../classic-source'

const id = manifest.bookId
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
