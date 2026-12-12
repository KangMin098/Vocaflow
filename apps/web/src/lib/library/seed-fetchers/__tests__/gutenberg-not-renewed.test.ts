// apps/web/src/lib/library/seed-fetchers/__tests__/gutenberg-not-renewed.test.ts
import { describe, expect, it } from 'vitest'
import {
  buildNotRenewedRow,
  findRenewalNote,
  parseBookPage,
  parsePgPerson,
  parseShelfPage,
} from '../gutenberg-not-renewed'

const SHELF = `<ul><li class="booklink">
<a class="link" href="/ebooks/50133" accesskey="1">
<span class="title">The Dunwich horror</span>
<span class="subtitle">H. P. Lovecraft</span>
<span class="extra">3225 downloads</span></a></li>
<li class="booklink">
<a class="link" href="/ebooks/51233" accesskey="2">
<span class="title">The Marching Morons</span>
<span class="subtitle">C. M. Kornbluth</span>
<span class="extra">2,061 downloads</span></a></li></ul>`

const BOOK = `<table class="bibrec">
<tr><th>Author</th><td><a href="/ebooks/author/1">Kornbluth, C. M. (Cyril M.), 1923-1958</a></td></tr>
<tr><th>Illustrator</th><td><a>Sibley, Don</a></td></tr>
<tr><th>Title</th><td>The Marching Morons</td></tr>
<tr><th>Series Title</th><td>Produced from Galaxy Science Fiction April 1951</td></tr>
<tr><th>LoC Class</th><td>PS: Language and Literatures: American and Canadian literature</td></tr>
<tr><th>Subject</th><td>Science fiction</td></tr>
<tr><th>Copyright</th><td>Public domain in the USA.</td></tr>
<tr><th>Downloads</th><td>2061 downloads in the last 30 days.</td></tr>
</table>`

const HEAD = `*** START OF THE PROJECT GUTENBERG EBOOK THE MARCHING MORONS ***
                          By C. M. KORNBLUTH
           [Transcriber's Note: This etext was produced from
                  Galaxy Science Fiction April 1951.
         Extensive research did not uncover any evidence that
         the U.S. copyright on this publication was renewed.]
In the country of the blind`

describe('gutenberg-not-renewed', () => {
  it('서가 목록을 파싱한다', () => {
    const e = parseShelfPage(SHELF)
    expect(e).toHaveLength(2)
    expect(e[1]).toEqual({ id: 51233, title: 'The Marching Morons', author: 'C. M. Kornbluth', downloads: 2061 })
  })

  it('PG 인물 표기에서 생몰년을 뽑는다', () => {
    expect(parsePgPerson('Kornbluth, C. M. (Cyril M.), 1923-1958')).toEqual({ name: 'Kornbluth, C. M. (Cyril M.)', birth: 1923, death: 1958 })
    expect(parsePgPerson('Sibley, Don')).toEqual({ name: 'Sibley, Don', birth: null, death: null })
  })

  it('책 페이지 bibrec 을 파싱한다', () => {
    const p = parseBookPage(BOOK)
    expect(p.producedFrom).toBe('Galaxy Science Fiction April 1951')
    expect(p.downloads30d).toBe(2061)
    expect(p.authors.map((a) => a.role)).toEqual(['Author', 'Illustrator'])
  })

  it('갱신 누락 문구가 있을 때만 note 를 준다', () => {
    const n = findRenewalNote(HEAD)
    expect(n?.note).toBe(
      'This etext was produced from Galaxy Science Fiction April 1951. Extensive research did not uncover any evidence that the U.S. copyright on this publication was renewed.',
    )
    expect(n?.year).toBe(1951)
    expect(findRenewalNote('*** START *** Chapter 1')).toBeNull()
  })

  it('행을 만든다 — 잡지 단편 · US 잡지 → origin US · 시계 주입', () => {
    const row = buildNotRenewedRow({
      shelf: { key: 'science-fiction', genre: 'Science Fiction' },
      entry: { id: 51233, title: 'The Marching Morons', author: 'C. M. Kornbluth', downloads: 2061 },
      shelfRank: 27,
      page: parseBookPage(BOOK),
      note: findRenewalNote(HEAD)!,
      scopes: ['gutenberg:shelf-science-fiction'],
      harvestedAt: '2026-12-05',
    })
    const meta = row.curation_meta as Record<string, unknown>
    expect(row.source).toBe('gutenberg')
    expect(row.published_year).toBe(1951)
    expect(row.author_death_year).toBe(1958)
    expect(meta.content_type).toBe('short_story')
    expect(meta.origin_country).toBe('US')
    expect(meta.author_nationality).toBeNull()
    expect(meta.original_publication).toBe('Galaxy Science Fiction April 1951')
    expect(meta.illustrators).toEqual([{ name: 'Sibley, Don', death_year: null }])
    expect((meta.harvest as { harvested_at: string }).harvested_at).toBe('2026-12-05')
  })
})
