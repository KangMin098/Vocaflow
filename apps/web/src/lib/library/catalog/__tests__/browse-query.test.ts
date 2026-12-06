// apps/web/src/lib/library/catalog/__tests__/browse-query.test.ts
import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { summarizeSeedCatalogAndGenreMap } from '../browse-query'

describe('summarizeSeedCatalogAndGenreMap', () => {
  it('builds the funnel and genre map from one paged catalog scan', async () => {
    const row = {
      source: 'gutenberg', language: 'en', genre: 'Romance fiction', subjects: ['romance'],
      imported_to_books: false, verdict: 'pass', owned_book_id: null, work_key: 'work-1', pop: '0.8',
      territory: null, legal: false, sa: false, takedown: false,
      curation_meta: {
        rights: { verdict: 'pass' },
        value: { popularity: { pct: 0.8 }, audience_fit: { child: 0.1, teen: 0.8, adult: 0.6 } },
      },
    }
    const query = {
      select: vi.fn(), eq: vi.fn(), order: vi.fn(), range: vi.fn(),
      then: (resolve: (value: { data: typeof row[]; error: null }) => unknown) => Promise.resolve(resolve({ data: [row], error: null })),
    }
    query.select.mockReturnValue(query)
    query.eq.mockReturnValue(query)
    query.order.mockReturnValue(query)
    query.range.mockReturnValue(query)
    const client = { from: vi.fn(() => query) } as unknown as SupabaseClient

    const result = await summarizeSeedCatalogAndGenreMap(client)

    expect(client.from).toHaveBeenCalledTimes(1)
    expect(query.range).toHaveBeenCalledTimes(1)
    expect(query.select.mock.calls[0]?.[0]).toContain('language, genre, subjects, curation_meta')
    expect(result.summary.total).toBe(1)
    expect(result.summary.pass).toBe(1)
    expect(result.genreMap.find((item) => item.genre === 'romance' && item.audience === 'teen' && item.form === 'book')?.eligible).toBe(1)
  })
})
