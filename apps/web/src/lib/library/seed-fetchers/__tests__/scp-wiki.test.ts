// apps/web/src/lib/library/seed-fetchers/__tests__/scp-wiki.test.ts
import { describe, expect, it } from 'vitest'
import { cromQuery, harvestScp, parseCromPages, scpNodeToRow, type CromNode } from '../scp-wiki'

// 2026-12-05 Crom 응답에서 잘라낸 고정 픽스처
const PAGE = {
  data: {
    pages: {
      edges: [
        {
          node: {
            url: 'http://scp-wiki.wikidot.com/scp-173',
            wikidotInfo: {
              title: 'SCP-173',
              rating: 11221,
              voteCount: 12347,
              tags: ['autonomous', 'euclid', 'horror', 'scp', '_licensebox', 'crom:series-1'],
              createdAt: '2008-07-25T20:49:21.000Z',
              wikidotId: 1956234,
              createdBy: { name: 'Lt Masipag' },
            },
            attributions: [{ type: 'AUTHOR', user: { name: 'Moto42' } }],
            alternateTitles: [{ title: 'The Sculpture - The Original' }],
          },
        },
        {
          node: {
            url: 'http://scp-wiki.wikidot.com/scp-9999',
            wikidotInfo: { title: 'SCP-9999', rating: 900, voteCount: 950, tags: ['scp', '_adult', 'sexual'], createdAt: '2020-01-01T00:00:00.000Z', wikidotId: 1, createdBy: null },
            attributions: [],
            alternateTitles: [],
          },
        },
        {
          node: {
            url: 'http://scp-wiki.wikidot.com/scp-2521',
            wikidotInfo: { title: '●●|●●●●●|●●|●', rating: 7472, voteCount: 7648, tags: ['scp', 'keter', '_cc'], createdAt: '2015-07-24T07:00:49.000Z', wikidotId: 26684817, createdBy: { name: 'x' } },
            attributions: [{ type: 'SUBMITTER', user: { name: 'LurkD' } }],
            alternateTitles: [{ title: '●●|●●●●●|●●|●' }],
          },
        },
      ],
      pageInfo: { hasNextPage: false, endCursor: 'abc' },
    },
  },
}

describe('scp-wiki', () => {
  it('parses crom pages', () => {
    const p = parseCromPages(PAGE)
    expect(p.nodes).toHaveLength(3)
    expect(p.hasNextPage).toBe(false)
    expect(() => parseCromPages({ errors: [{ message: 'boom' }] })).toThrow('boom')
  })

  it('builds a row with author, rating signal and license evidence', () => {
    const r = scpNodeToRow(PAGE.data.pages.edges[0].node as CromNode, 'scp_wiki:top-rated:scp', '2026-12-05')
    expect(r.row).not.toBeNull()
    const row = r.row!
    expect(row.title).toBe('SCP-173: The Sculpture - The Original')
    expect(row.author).toBe('Moto42')
    expect(row.source_url).toBe('https://scp-wiki.wikidot.com/scp-173')
    expect(row.subjects).toEqual(['autonomous', 'euclid', 'horror', 'scp'])
    expect(row.published_year).toBe(2008)
    expect(row.curation_meta.license).toBe('CC BY-SA 3.0')
    expect(row.curation_meta.content_type).toBe('article')
    expect(row.curation_meta.scp_series).toBe('series-1')
    expect(row.curation_meta.harvest).toEqual({ signals: { rating: 11221, vote_count: 12347 }, scopes: ['scp_wiki:top-rated:scp'], harvested_at: '2026-12-05' })
    expect(String(row.curation_meta.attribution_text)).toContain('Moto42')
  })

  it('excludes adult/sexual tags with reasons and falls back to submitter', () => {
    const ex = scpNodeToRow(PAGE.data.pages.edges[1].node as CromNode, 's', '2026-12-05')
    expect(ex.row).toBeNull()
    expect(ex.excluded).toEqual(['adult_warning', 'sexual'])
    const sub = scpNodeToRow(PAGE.data.pages.edges[2].node as CromNode, 's', '2026-12-05')
    expect(sub.row?.author).toBe('LurkD')
    expect(sub.row?.title).toBe('●●|●●●●●|●●|●')
  })

  it('harvests with ranks and exclusion counts (no network)', async () => {
    const queries: string[] = []
    const res = await harvestScp({
      post: async (_u, body) => {
        queries.push((body as { query: string }).query)
        return PAGE
      },
      sleep: async () => {},
      now: new Date('2026-12-05T00:00:00Z'),
      targets: [{ tag: 'scp', want: 10 }],
    })
    expect(res.rows.map((r) => r.popularity_rank)).toEqual([1, 2])
    expect(res.rows[0].source_id).toBe('scp-173')
    expect(res.excludedByReason).toEqual({ adult_warning: 1, sexual: 1 })
    expect(queries[0]).toBe(cromQuery('scp', 100, null))
  })
})
