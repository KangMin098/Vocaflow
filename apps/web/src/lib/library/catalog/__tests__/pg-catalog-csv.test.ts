// apps/web/src/lib/library/catalog/__tests__/pg-catalog-csv.test.ts
import { describe, expect, it } from 'vitest'

import { parseCsv, parsePgAuthor, pickPgCatalogRows } from '../pg-catalog-csv'

const CSV = [
  'Text#,Type,Issued,Title,Language,Authors,Subjects,LoCC,Bookshelves',
  '76,Text,2004-06-29,"Adventures of Huckleberry Finn",en,"Twain, Mark, 1835-1910","Adventure stories; Boys -- Fiction",PS,"Category: Novels; Children\'s Literature"',
  '11,Text,2008-06-27,"Alice\'s Adventures in Wonderland",en,"Carroll, Lewis, 1832-1898","Fantasy fiction; Children\'s stories",PR,"Category: Children & Young Adult Reading"',
  '12,Sound,2008-06-27,"Some Audio",en,"X, Y","Fantasy fiction",PR,""',
  '13,Text,2008-06-27,"Le Livre",fr,"Hugo, Victor, 1802-1885","Fantasy fiction",PQ,""',
  '14,Text,2001-01-01,"A Treatise,\nwith a line break",en,"Smith, John, 1600?-1650 [Editor]","Law",K,""',
].join('\n')

describe('pg_catalog.csv', () => {
  it('따옴표 안 쉼표·줄바꿈을 한 칸으로', () => {
    const rows = parseCsv(CSV)
    expect(rows).toHaveLength(6)
    expect(rows[5]![3]).toBe('A Treatise,\nwith a line break')
  })
  it('저자 칸 → 이름·생몰(역할 표기·추정 ? 제거)', () => {
    expect(parsePgAuthor('Twain, Mark, 1835-1910; Kemble, E. W., 1861-1933 [Illustrator]')).toEqual({ name: 'Twain, Mark', birth: 1835, death: 1910 })
    expect(parsePgAuthor('Smith, John, 1600?-1650 [Editor]')).toEqual({ name: 'Smith, John', birth: 1600, death: 1650 })
    expect(parsePgAuthor('Anonymous')).toEqual({ name: 'Anonymous', birth: null, death: null })
  })
  it('영어 Text 만 · 주제/서가가 topic 에 걸리는 책만 · 인기 신호 없음', () => {
    const picks = pickPgCatalogRows(parseCsv(CSV), ['fantasy', 'adventure'], 100)
    expect(picks.map((p) => p.row.source_id)).toEqual(['11', '76'])
    expect(picks[1]!.row).toMatchObject({ author: 'Twain, Mark', author_death_year: 1910, popularity_rank: null, media_type: 'Text' })
    expect(picks[1]!.scopes).toEqual(['gutenberg:adventure'])
  })
  it('topic 별 균등 상한', () => {
    expect(pickPgCatalogRows(parseCsv(CSV), ['fantasy', 'adventure'], 2)).toHaveLength(2)
    expect(pickPgCatalogRows(parseCsv(CSV), ['fantasy'], 1).map((p) => p.row.source_id)).toEqual(['11'])
  })
})
