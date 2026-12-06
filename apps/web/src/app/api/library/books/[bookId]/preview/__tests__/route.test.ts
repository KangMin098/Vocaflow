// apps/web/src/app/api/library/books/[bookId]/preview/__tests__/route.test.ts
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { resolve } from 'node:path'
import scarlet from '@/lib/reader/__fixtures__/scarlet-ch1.json'

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(), getChapterContent: vi.fn(), listChapters: vi.fn(),
}))
vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/server', () => ({ createClient: mocks.createClient }))
vi.mock('@/lib/library/reader-queries', () => ({ getChapterContent: mocks.getChapterContent, listChapters: mocks.listChapters }))
import { GET } from '../route'

const bookId = 'b7706416-107f-4758-9402-f90603c7310c'
const filters: unknown[][] = []
let result: { data: { id: string; curation_metadata?: unknown } | null; error: unknown }
const query = {
  select: vi.fn(),
  eq: vi.fn(),
  maybeSingle: vi.fn(async () => result),
}
query.select.mockImplementation(() => query)
query.eq.mockImplementation((...args: unknown[]) => { filters.push(args); return query })
const client = { from: vi.fn((name: string) => { expect(name).toBe('library_books'); return query }) }
const request = () => GET(new Request('http://localhost/api/library/books/' + bookId + '/preview?chapter=2&textId=private'), { params: { bookId } })
beforeEach(() => {
  vi.clearAllMocks(); filters.length = 0
  result = { data: { id: bookId }, error: null }
  mocks.createClient.mockResolvedValue(client)
  mocks.listChapters.mockResolvedValue([{ chapter_idx: 1 }, { chapter_idx: 2 }])
  mocks.getChapterContent.mockResolvedValue({ ...scarlet, chapter_idx: 1 })
})
afterEach(() => {
  vi.unstubAllEnvs()
})

it('uses the verified CDN image only for the matching scene without exposing storage metadata', async () => {
  vi.stubEnv('READER_ILLUSTRATION_CDN_ORIGIN', 'https://images.example.test')
  const digest = 'b'.repeat(64)
  result.data!.curation_metadata = { reader_illustration_assets: { '/reading-illustrations/scarlet/p16-v2': digest } }
  const data = await (await request()).json()
  expect(data.pages.find((page: { number: number }) => page.number === 16).imageBase)
    .toBe(`https://images.example.test/reader-illustrations/${digest}`)
  expect(data.pages.find((page: { number: number }) => page.number === 17).imageBase)
    .toBe('/reading-illustrations/scarlet/p17-v2')
  expect(data).not.toHaveProperty('reader_illustration_assets')
})
it('uses the caller client and published/copyright gates, returning only chapter one and hash-bound pages', async () => {
  const response = await request(), data = await response.json()
  expect(response.status).toBe(200)
  expect(response.headers.get('cache-control')).toBe('private, no-store')
  expect(filters).toEqual([['id', bookId], ['status', 'published'], ['copyright_safe_in_kr', true]])
  expect(mocks.getChapterContent).toHaveBeenCalledTimes(1)
  expect(mocks.getChapterContent).toHaveBeenCalledWith(client, bookId, 1)
  expect(data.content.content).toBe(scarlet.content)
  expect(data.pages.map((page: { number: number }) => page.number)).toEqual([13, 14, 15, 16, 17, 18])
  expect(Object.keys(data).sort()).toEqual(['chapters', 'content', 'edition', 'pages'])
  expect(data.edition).toBe('library')
})
it('offers only the explicitly released, labeled public sample when RLS hides the body', async () => {
  mocks.getChapterContent.mockResolvedValue(null)
  const data = await (await request()).json()
  expect(data.content.content).toBe(scarlet.content)
  expect(data.edition).toBe('public-sample')
  expect(data.pages).toHaveLength(6)
  const other = await GET(new Request('http://localhost'), { params: { bookId: '12345678-1234-1234-1234-123456789abc' } })
  expect((await other.json()).content).toBeNull()
})
it('returns only the exact attribution display record, preserving publication gates and private metadata', async () => {
  result.data!.curation_metadata = {
    private_notes: 'must not leave the server', rights_hold: 'KEEP',
    publication_attribution: { schema: 'vocaflow/book-attribution@1', credit: 'Original author © 2014', license: 'CC BY-SA 3.0', changes: 'Line endings normalized; original AI illustrations added.', sources: [{ title: 'Original TXT', url: 'https://example.org/original.txt' }], private_record: 'must not leave the server' },
  }
  const data = await (await request()).json()
  expect(data.attribution.credit).toBe('Original author © 2014')
  expect(data.attribution.sources).toHaveLength(1)
  expect(JSON.stringify(data)).not.toContain('must not leave the server')
  expect(data).not.toHaveProperty('rights_hold')
  expect(filters).toContainEqual(['status', 'published'])
  expect(filters).toContainEqual(['copyright_safe_in_kr', true])
})
it('does not attach old illustrations to a changed body', async () => {
  mocks.getChapterContent.mockResolvedValue({ ...scarlet, content: scarlet.content + ' Changed edition.' })
  expect((await (await request()).json()).pages).toEqual([])
})
it('stops before reading chapters for unpublished or rights-held books', async () => {
  result.data = null
  expect((await request()).status).toBe(404)
  expect(mocks.getChapterContent).not.toHaveBeenCalled()
  expect(mocks.listChapters).not.toHaveBeenCalled()
})
it.each([
  ['8e299351-da9c-47ab-827d-9badd9084fd4', 'ozma-of-oz'],
  ['b2069d6f-a058-42ad-898a-f194841d219c', 'the-magic-city'],
])('offers the exact released first chapter of %s while preserving publication gates', async (id, slug) => {
  result.data = { id }
  mocks.getChapterContent.mockResolvedValue(null)
  const response = await GET(new Request('http://localhost'), { params: { bookId: id } })
  const data = await response.json()
  expect(data.edition).toBe('public-sample')
  expect(data.content.chapter_idx).toBe(1)
  expect(data.pages[0].number).toBe(1)
  expect(data.pages.every((page: { imageBase: string }) => page.imageBase.startsWith(`/reading-illustrations/${slug}/`))).toBe(true)
  expect(filters).toEqual([['id', id], ['status', 'published'], ['copyright_safe_in_kr', true]])
  mocks.getChapterContent.mockClear()
  result.data = null
  expect((await GET(new Request('http://localhost'), { params: { bookId: id } })).status).toBe(404)
  expect(mocks.getChapterContent).not.toHaveBeenCalled()
})
it.each([
  'antimemetics-original-first-cycle', 'dear-brutus', 'hyacinth-halvey', 'playboy-western-world',
  'scp-1730', 'spreading-the-news', 'suppressed-desires', 'the-proposal-west',
  'the-wood-beyond-the-world', 'tickless-time', 'trifles', 'troll',
  'northanger-abbey',
  'anne-of-avonlea',
  'far-from-the-madding-crowd',
  'the-enchanted-castle-modern-fantasy',
  'lilith-modern-fantasy',
])('prepares %s preview against its actual source without exposing an unpublished book', async slug => {
  const definition = JSON.parse(readFileSync(resolve(`src/lib/reader/books/${slug}.json`), 'utf8'))
  const source = JSON.parse(readFileSync(resolve(`src/lib/reader/__fixtures__/illustrated-books/${slug}-ch1.json`), 'utf8'))
  const id = definition.bookId
  result.data = { id }
  mocks.getChapterContent.mockResolvedValue(null)
  const publishedResponse = await GET(new Request('http://localhost'), { params: { bookId: id } })
  const data = await publishedResponse.json()
  expect(data.edition).toBe('public-sample')
  expect(data.content.content).toBe(source.content)
  expect(data.content.content_hash).toBe(definition.chapters[0].sourceHash)
  expect(data.content.paragraph_offsets).toEqual(source.paragraph_offsets)
  expect(data.pages).toHaveLength(definition.chapters[0].pages.length)
  expect(data.pages.map((page: { imageBase: string }) => page.imageBase)).toEqual(definition.chapters[0].pages.map((page: { imageBase: string }) => page.imageBase))
  expect(filters).toContainEqual(['status', 'published'])
  expect(filters).toContainEqual(['copyright_safe_in_kr', true])
  result.data = null
  mocks.getChapterContent.mockClear()
  expect((await GET(new Request('http://localhost'), { params: { bookId: id } })).status).toBe(404)
  expect(mocks.getChapterContent).not.toHaveBeenCalled()
})
it('reports a failed read as unavailable and rejects malformed IDs without querying', async () => {
  result.error = new Error('database read unavailable')
  expect((await request()).status).toBe(503)
  expect(mocks.getChapterContent).not.toHaveBeenCalled()
  vi.clearAllMocks()
  expect((await GET(new Request('http://localhost'), { params: { bookId: 'private-text-id' } })).status).toBe(404)
  expect(mocks.createClient).not.toHaveBeenCalled()
})

it.each([
  'scp-049', 'scp-1425', 'scp-2718', 'scp-2935', 'scp-3000',
  'scp-3001', 'scp-3008', 'scp-3333', 'scp-3812', 'scp-3930',
  'scp-4000', 'scp-5000', 'scp-6001', 'scp-7000', 'scp-7999',
])('serves the released first chapter and illustrations of %s when anonymous RLS hides chunks', async slug => {
  const definition = JSON.parse(readFileSync(resolve(`src/lib/reader/books/${slug}.json`), 'utf8'))
  const id = definition.bookId
  result.data = { id }
  mocks.getChapterContent.mockResolvedValue(null)
  const response = await GET(new Request('http://localhost?chapter=2&textId=private'), { params: { bookId: id } })
  const data = await response.json()
  expect(response.status).toBe(200)
  expect(data.edition).toBe('public-sample')
  expect(data.content.chapter_idx).toBe(1)
  expect(createHash('sha256').update(data.content.content).digest('hex')).toBe(definition.chapters[0].sourceHash)
  expect(data.content.content_hash).toBe(definition.chapters[0].sourceHash)
  expect(data.pages.length).toBeGreaterThan(0)
  expect(data.pages.map((page: { imageBase: string }) => page.imageBase)).toEqual(definition.chapters[0].pages.map((page: { imageBase: string }) => page.imageBase))
  expect(mocks.getChapterContent).toHaveBeenCalledWith(client, id, 1)
  expect(filters).toEqual([['id', id], ['status', 'published'], ['copyright_safe_in_kr', true]])
  result.data = null
  mocks.getChapterContent.mockClear()
  expect((await GET(new Request('http://localhost'), { params: { bookId: id } })).status).toBe(404)
  expect(mocks.getChapterContent).not.toHaveBeenCalled()
})

it('does not expose the ready Enchanted Castle through its prepared sample', async () => {
  const id = '180e6369-a980-46a1-b579-a9df3a08ba54'
  // The published/safe query excludes the actual ready catalog row.
  result.data = null
  expect((await GET(new Request('http://localhost'), { params: { bookId: id } })).status).toBe(404)
  expect(filters).toEqual([['id', id], ['status', 'published'], ['copyright_safe_in_kr', true]])
  expect(mocks.getChapterContent).not.toHaveBeenCalled()
  expect(mocks.listChapters).not.toHaveBeenCalled()
})


it.each([
  [
    "80c53d3f-1032-46b4-b100-95ada467ca23",
    "1565cd1f553d0ed16f0c2c4090027d8487b4080a113d50a10f39e9a81acd70b0"
  ],
  [
    "9e5e497e-f7bd-47ec-820d-2a52003311a6",
    "bf1a186517bcbf4aac290b3b0a28c69d2181ed9e70c8fe780d2164d845135ccb"
  ],
  [
    "d8d90b3a-443c-4a17-8f31-040d29e039c2",
    "f34159c2a0f788755cc0c572a7d545e4fe7e65bb5389a16b3d41fb69b15a0909"
  ],
  [
    "e3691325-9f31-4265-9f6f-62568d27d4c8",
    "8ff740b7bc7d43a7d1babe49c4c436a86ff1ef7ba6c80303a8ba43d55025c79c"
  ],
  [
    "f53c0724-fb53-4c1a-af77-17ff1a05a532",
    "59060a108295788f803083e13d6cc5a7f1c478e2fc368848b97a4cb10169f46e"
  ]
])('serves the verified modern first chapter for %s through the published gate', async (id, expectedHash) => {
  result.data = { id }
  mocks.getChapterContent.mockResolvedValue(null)
  const response = await GET(new Request('http://localhost?chapter=2'), { params: { bookId: id } })
  const data = await response.json()
  expect(response.status).toBe(200)
  expect(data.edition).toBe('public-sample')
  expect(data.content.chapter_idx).toBe(1)
  expect(data.content.content_hash).toBe(expectedHash)
  expect(createHash('sha256').update(data.content.content).digest('hex')).toBe(expectedHash)
  expect(filters).toEqual([['id', id], ['status', 'published'], ['copyright_safe_in_kr', true]])
  result.data = null
  mocks.getChapterContent.mockClear()
  expect((await GET(new Request('http://localhost'), { params: { bookId: id } })).status).toBe(404)
  expect(mocks.getChapterContent).not.toHaveBeenCalled()
})

it.each(['base', 'film'] as const)('shows the selected %s edition in the Odyssey preview', async style => {
  const id = '081c63b7-c6f4-4c77-bf4f-fd55b08a734e'
  const chapter = JSON.parse(readFileSync(resolve('src/lib/reader/__fixtures__/illustrated-books/the-odyssey-ch1.json'), 'utf8'))
  const filmImage = '/reading-illustrations/the-odyssey-film-2026/ch01-p01'
  const digest = 'a'.repeat(64)
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://books.supabase.co')
  result.data = { id, curation_metadata: {
    reader_illustration_style: style,
    reader_illustration_provider: 'supabase',
    reader_illustration_assets: { [filmImage]: digest },
  } }
  mocks.getChapterContent.mockResolvedValue(chapter)

  const response = await GET(new Request('http://localhost'), { params: { bookId: id } })
  const data = await response.json()

  expect(response.status).toBe(200)
  expect(data.content.content_hash).toBe(chapter.content_hash)
  expect(filters).toEqual([['id', id], ['status', 'published'], ['copyright_safe_in_kr', true]])
  if (style === 'film') {
    expect(data.pages[0].imageBase).toBe(`https://books.supabase.co/storage/v1/object/public/book-reader-assets/reader-illustrations/${digest}`)
  } else {
    expect(data.pages[0].imageBase).toMatch(/^\/reading-illustrations\/the-odyssey\//)
  }
})


it('returns the Storage illustration for the licensed Green Comet opening', async () => {
  const id = 'f53c0724-fb53-4c1a-af77-17ff1a05a532'
  const content = JSON.parse(readFileSync(resolve('src/lib/reader/public-samples/green-comet-ch1.json'), 'utf8'))
  const digest = 'c'.repeat(64)
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://books.supabase.co')
  result.data = { id, curation_metadata: {
    reader_illustration_provider: 'supabase',
    reader_illustration_assets: { '/reading-illustrations/green-comet/scene-01-elgin-wakes': digest },
  } }
  mocks.getChapterContent.mockResolvedValue(content)

  const response = await GET(new Request('http://localhost'), { params: { bookId: id } })
  const data = await response.json()
  expect(response.status).toBe(200)
  expect(data.content.content_hash).toBe(content.content_hash)
  expect(data.pages).toHaveLength(1)
  expect(data.pages[0].imageBase).toBe(`https://books.supabase.co/storage/v1/object/public/book-reader-assets/reader-illustrations/${digest}`)
})
