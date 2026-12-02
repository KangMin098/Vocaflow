// apps/web/src/app/api/library/books/[bookId]/preview/__tests__/route.test.ts
import { beforeEach, expect, it, vi } from 'vitest'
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
it('reports a failed read as unavailable and rejects malformed IDs without querying', async () => {
  result.error = new Error('database read unavailable')
  expect((await request()).status).toBe(503)
  expect(mocks.getChapterContent).not.toHaveBeenCalled()
  vi.clearAllMocks()
  expect((await GET(new Request('http://localhost'), { params: { bookId: 'private-text-id' } })).status).toBe(404)
  expect(mocks.createClient).not.toHaveBeenCalled()
})
