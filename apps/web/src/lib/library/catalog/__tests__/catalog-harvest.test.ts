// apps/web/src/lib/library/catalog/__tests__/catalog-harvest.test.ts
import { describe, expect, it } from 'vitest'
import type { SeedRow } from '../../seed-fetchers/types'
import { parseStandardEbooksSubjects } from '../../seed-fetchers/standard-ebooks'
import { combineHarvested, harvestFilter, planMerge, type HarvestedRow } from '../harvest-filter'
import { computeWorks } from '../dedupe'
import { aggregate, renderReport } from '../report'

function seed(p: Partial<SeedRow>): SeedRow {
  return {
    source: 'gutenberg',
    source_id: '1',
    title: 'Alice in Wonderland',
    author: 'Carroll, Lewis',
    author_birth_year: 1832,
    author_death_year: 1898,
    language: 'en',
    genre: null,
    subjects: [],
    popularity_rank: 100,
    cover_url: null,
    source_url: null,
    published_year: null,
    word_count: null,
    ...p,
  }
}
const h = (row: SeedRow, signals: Record<string, number> = {}, scopes = ['gutenberg:fantasy']): HarvestedRow => ({ row, signals, scopes })

describe('harvestFilter', () => {
  it('passes English text books', () => {
    expect(harvestFilter(seed({ media_type: 'Text' })).ok).toBe(true)
  })
  it('rejects non-English, non-text, copyrighted, reference works', () => {
    expect(harvestFilter(seed({ language: 'fr' })).reason).toBe('not_english')
    expect(harvestFilter(seed({ media_type: 'Sound' })).reason).toBe('not_text')
    expect(harvestFilter(seed({ copyright: true })).reason).toBe('copyrighted')
    expect(harvestFilter(seed({ title: "Webster's Unabridged Dictionary" })).reason).toBe('non_book')
    expect(harvestFilter(seed({ subjects: ['Music -- Scores'] })).reason).toBe('non_book')
    expect(harvestFilter(seed({ title: 'Punch, or the London Charivari', subjects: ['Periodicals'] })).reason).toBe('non_book')
  })
  it('keeps NC licences (rights step rejects them) and trusts literary sources on titles', () => {
    expect(harvestFilter(seed({ source: 'gdl', license: 'CC-BY-NC-4.0' })).ok).toBe(true)
    expect(harvestFilter(seed({ source: 'standard_ebooks', title: "The Devil's Dictionary" })).ok).toBe(true)
  })
})

describe('planMerge', () => {
  const today = '2026-12-04'
  it('inserts new rows with a harvest key', () => {
    const p = planMerge(null, h(seed({}), { pg_downloads: 5 }), today)
    expect(p.kind).toBe('insert')
    expect((p.row!['curation_meta'] as Record<string, unknown>)['harvest']).toEqual({ signals: { pg_downloads: 5 }, scopes: ['gutenberg:fantasy'], harvested_at: today })
  })
  it('second identical run is a no-op and keeps other curation_meta keys', () => {
    const first = planMerge(null, h(seed({}), { pg_downloads: 5 }), today).row!
    first['curation_meta'] = { ...(first['curation_meta'] as object), themes: ['x'], value: { appeal: 'a' } }
    expect(planMerge(first as never, h(seed({}), { pg_downloads: 5 }), '2026-12-05').kind).toBe('same')
    const upd = planMerge(first as never, h(seed({}), { pg_downloads: 6 }), '2026-12-05')
    expect(upd.kind).toBe('update')
    expect(upd.changed).toEqual(['curation_meta.harvest'])
    const meta = upd.row!['curation_meta'] as Record<string, unknown>
    expect(meta['themes']).toEqual(['x'])
    expect(meta['value']).toEqual({ appeal: 'a' })
  })
  it('null harvested values never erase existing columns', () => {
    const existing = { ...planMerge(null, h(seed({ author: 'Kept' })), today).row! }
    const p = planMerge(existing as never, h(seed({ author: null })), today)
    expect(p.kind).toBe('same')
  })
})

describe('combineHarvested', () => {
  it('unions subjects/scopes/signals and keeps the first rank', () => {
    const a = h(seed({ subjects: [], popularity_rank: 3 }), { se_rank: 3 }, ['standard_ebooks:all'])
    const b = h(seed({ subjects: ['fantasy'], popularity_rank: null }), { se_subject_rank_fantasy: 1 }, ['standard_ebooks:fantasy'])
    const c = combineHarvested(a, b)
    expect(c.row.subjects).toEqual(['fantasy'])
    expect(c.row.popularity_rank).toBe(3)
    expect(c.signals).toEqual({ se_rank: 3, se_subject_rank_fantasy: 1 })
    expect(c.scopes).toEqual(['standard_ebooks:all', 'standard_ebooks:fantasy'])
  })
})

describe('parseStandardEbooksSubjects', () => {
  it('reads the tags[] select', () => {
    const html = '<select multiple name="tags[]"><option value="all">All</option><option value="fantasy">F</option><option value="science-fiction">SF</option></select><select name="sort"><option value="newest"></option></select>'
    expect(parseStandardEbooksSubjects(html)).toEqual(['fantasy', 'science-fiction'])
  })
})

describe('computeWorks', () => {
  const rows = [
    { id: 'a', source: 'gutenberg', source_id: '11', title: "Alice's Adventures in Wonderland", author: 'Carroll, Lewis', imported_book_id: null },
    { id: 'b', source: 'standard_ebooks', source_id: 'lewis-carroll/alices-adventures-in-wonderland', title: "Alice's Adventures in Wonderland", author: 'Lewis Carroll', imported_book_id: null },
    { id: 'c', source: 'librivox', source_id: '9', title: 'Treasure Island', author: 'Robert Louis Stevenson', imported_book_id: null },
  ]
  it('groups editions, picks SE as primary, marks ownership from library_books', () => {
    const r = computeWorks(rows, [{ id: 'book-1', title: 'Treasure Island', author: 'Stevenson, Robert Louis' }])
    expect(r.groups).toBe(2)
    expect(r.multiEditionGroups).toBe(1)
    const byId = Object.fromEntries(r.patches.map((p) => [p.id, p.work]))
    expect(byId['b']!.primary).toBe(true)
    expect(byId['a']!.primary).toBe(false)
    expect(byId['a']!.alternates).toEqual([{ source: 'standard_ebooks', source_id: 'lewis-carroll/alices-adventures-in-wonderland' }])
    expect(byId['c']!.owned_book_id).toBe('book-1')
  })
  it('SE 우선 — 긴 원제·다른 표제의 PG 판본도 SE 묶음의 alternates 로(모음 표제는 안 묶는다)', () => {
    const r = computeWorks(
      [
        { id: 'g1', source: 'gutenberg', source_id: '829', title: "Gulliver's Travels into Several Remote Nations of the World", author: 'Swift, Jonathan', imported_book_id: null },
        { id: 's1', source: 'standard_ebooks', source_id: 'jonathan-swift/gullivers-travels', title: 'Gulliver’s Travels', author: 'Jonathan Swift', imported_book_id: null },
        { id: 'g2', source: 'gutenberg', source_id: '16', title: 'Peter Pan : $b [Peter and Wendy]', author: 'Barrie, J. M.', imported_book_id: null },
        { id: 's2', source: 'standard_ebooks', source_id: 'j-m-barrie/peter-and-wendy', title: 'Peter and Wendy', author: 'J. M. Barrie', imported_book_id: null },
        { id: 'g3', source: 'gutenberg', source_id: '2147', title: 'The Works of Edgar Allan Poe — Volume 1', author: 'Poe, Edgar Allan', imported_book_id: null },
        { id: 's3', source: 'standard_ebooks', source_id: 'edgar-allan-poe/short-fiction', title: 'Short Fiction', author: 'Edgar Allan Poe', imported_book_id: null },
        { id: 'g4', source: 'gutenberg', source_id: '1184', title: 'The Count of Monte Cristo', author: 'Alexandre Dumas and Auguste Maquet', imported_book_id: null },
        { id: 's4', source: 'standard_ebooks', source_id: 'alexandre-dumas/the-count-of-monte-cristo/chapman-and-hall', title: 'The Count of Monte Cristo', author: 'Alexandre Dumas', imported_book_id: null },
      ],
      [],
    )
    const w = Object.fromEntries(r.patches.map((p) => [p.id, p.work]))
    expect(w['s1']!.primary).toBe(true)
    expect(w['g1']!.primary).toBe(false)
    expect(w['g1']!.key).toBe(w['s1']!.key)
    expect(w['s2']!.primary).toBe(true)
    expect(w['g2']!.key).toBe(w['s2']!.key)
    expect(w['g3']!.key).not.toBe(w['s3']!.key)
    expect(w['g3']!.primary).toBe(true)
    expect(w['g4']!.key).toBe(w['s4']!.key)
    expect(w['g4']!.primary).toBe(false)
  })
  it('rerun with stored works yields zero patches', () => {
    const first = computeWorks(rows, [])
    const stored = rows.map((r) => ({ ...r, work: first.patches.find((p) => p.id === r.id)!.work }))
    expect(computeWorks(stored, []).patches).toHaveLength(0)
  })
  it('imported_book_id on any edition owns the whole group', () => {
    const r = computeWorks([{ ...rows[0]!, imported_book_id: 'x' }, rows[1]!], [])
    expect(r.patches.every((p) => p.work.owned_book_id === 'x')).toBe(true)
  })
})

describe('report', () => {
  it('aggregates fill and verdict distribution', () => {
    const s = aggregate([
      { source: 'gutenberg', imported_book_id: null, curation_meta: { harvest: {}, value: { popularity: { pct: 1 }, appeal: 'Fun' }, rights: { verdict: 'pass' } } },
      { source: 'gutenberg', imported_book_id: 'b', curation_meta: { rights: { verdict: 'hold' }, work: { primary: true } } },
      { source: 'librivox', imported_book_id: null, curation_meta: null },
    ])
    const pg = s.find((x) => x.source === 'gutenberg')!
    expect(pg).toMatchObject({ rows: 2, harvested: 1, popularity: 1, appeal: 1, owned: 1, primary: 1, rights: { pass: 1, hold: 1, reject: 0, none: 0 } })
    expect(s[s.length - 1]!.source).toBe('(total)')
    expect(renderReport(s, '2026-12-04')).toContain('| gutenberg | 2 |')
  })
})

describe('planMerge — 행 라이선스', () => {
  it('책마다 다른 라이선스를 curation_meta.license 로 남기고, 재수확은 변경 0', async () => {
    const { planMerge } = await import('../harvest-filter')
    const h = { row: { source: 'gdl', source_id: 'x', title: 'T', license: 'CC-BY-4.0' } as never, signals: {}, scopes: ['gdl:all'] }
    const first = planMerge({ source: 'gdl', source_id: 'x', title: 'T', curation_meta: { harvest: { signals: {}, scopes: ['gdl:all'], harvested_at: '2026-12-04' } } }, h, '2026-12-04')
    expect(first.kind).toBe('update')
    expect((first.row?.['curation_meta'] as Record<string, unknown>)['license']).toBe('CC-BY-4.0')
    const again = planMerge({ source: 'gdl', source_id: 'x', title: 'T', curation_meta: first.row?.['curation_meta'] as Record<string, unknown> }, h, '2026-12-05')
    expect(again.kind).toBe('same')
  })
})
