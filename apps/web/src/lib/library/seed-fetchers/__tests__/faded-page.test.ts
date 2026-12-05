// apps/web/src/lib/library/seed-fetchers/__tests__/faded-page.test.ts
// fadedpage.com 응답(2026-12-05 녹화)에서 잘라 만든 고정 픽스처 — 네트워크 없음, 시각은 인자로 주입.

import { describe, expect, it } from 'vitest'
import {
  fadedPageDisplayName,
  fadedPageToRow,
  parseFadedPageDetail,
  parseFadedPageList,
  parseFadedPageTotal,
  parseFirstPublished,
  parseLifeYears,
  rankFadedPageRows,
} from '../faded-page'

const LIST = `<a href='/allbooks.php?range=0&n=9228'>1-250</a> <a href='/allbooks.php?range=250&n=9228'>251-500</a>
<table>
<tr><td><a href="/csearch.php?author=à Beckett, Gilbert Abbott">à Beckett, Gilbert Abbott</a></td><td><a href="/showbook.php?pid=20130913">The Comic History of England</a></td><td>1864</td></tr>
<tr><td><a href="/csearch.php?author=Blair, Eric Arthur">Blair, Eric Arthur</a></td><td><a href="/showbook.php?pid=201410E7">Animal Farm</a></td><td>1945</td></tr>
<tr><td></td><td><a href="/showbook.php?pid=20160111">Graham&#039;s Magazine Vol XXXII No. 4 April 1848</a></td><td></td></tr>
</table>`

const ANIMAL_FARM = `</div><p style='margin-top:1em;'><b>Book Details</b></p><table summary='details' style='margin-left:2em;'><tr><td valign='top'>Title:</td><td valign='top'>Animal Farm</td></tr><tr><td>Author:</td><td><table style='border-spacing:0;'><tr><td><a href="/csearch.php?author=Blair, Eric Arthur">Blair, Eric Arthur</a>&nbsp;&nbsp;<span style='font-style: italic;'>Writing under the pseudonym: Orwell, George</span></td><td>&nbsp;&nbsp;&nbsp;<table class='next'><tr><td>(2 of 12 for author by title)</td><td class='firstlast' style='padding-left: 2em;'><a href="/showbook.php?pid=20120511" title="first">&#8676;</a></td></tr></table></td></tr></table></td></tr>
<tr><td valign='top'>Published:&#160;&#160;&#160;</td><td valign='top'>1945</td></tr><tr><td valign='top'>Publisher:</td><td valign='top'>Harcourt, Brace and Company, Inc.</td></tr><tr><td valign='top'>Tags:</td><td valign='top'><a href="/csearch.php?tags=fiction">fiction</a>, <a href="/csearch.php?tags=satire">satire</a>, <a href="/csearch.php?tags=Modern Library&#039;s 100 Best Novels">Modern Library's 100 Best Novels</a></td></tr><tr><td valign='top'>Description:</td><td valign='top' class='widecell'><p>Animal Farm is an allegorical and dystopian novella by George Orwell, first published in England on 17 August 1945.</p> <span class='suggest'>[Suggest a different description.]</span></td>        <div id='suggest_box' style='display:none;'>
        </div>
        </tr>
    <tr><td valign='top'>Downloads:</td><td valign='top'>15,549</td></tr><tr><td valign='top'>Pages:</td><td valign='top'>110&nbsp;<img src='/images/info.jpg' alt='Info'/></td></tr></table><p style='margin-top:1em;clear:left;'><b>Author Bio for Blair, Eric Arthur</b></p><img class='authorpic' src='author/Blair%2C Eric Arthur.jpg' alt='Author Image'>
<div class='bio more'><p>Eric Arthur Blair (1903–1950), who used the pen name George Orwell, was an English writer.</p></div>
<p><b>Available Formats</b></p>
<p style='margin-top:2em'>This book is in the public domain in Canada, and is made available to you DRM-free.  You may do whatever you like with this book, but mostly we hope you will read it.</p>`

// 기여자 역할 행이 둘인 구성(Author + Illustrator) — 실제 행 마크업과 같은 꼴
const ILLUSTRATED = `<b>Book Details</b></p><table summary='details'><tr><td valign='top'>Title:</td><td valign='top'>Some Tales</td></tr><tr><td>Author:</td><td><table style='border-spacing:0;'><tr><td><a href="/csearch.php?author=Doe, Jane">Doe, Jane</a></td></tr></table></td></tr><tr><td>Illustrator:</td><td><table style='border-spacing:0;'><tr><td><a href="/csearch.php?author=Roe, Rick">Roe, Rick</a></td></tr></table></td></tr>
<tr><td valign='top'>Published:&#160;&#160;&#160;</td><td valign='top'>1931</td></tr><tr><td valign='top'>Tags:</td><td valign='top'><a href="/csearch.php?tags=short story">short story</a>, <a href="/csearch.php?tags=mystery">mystery</a></td></tr><tr><td valign='top'>Description:</td><td valign='top' class='widecell'><span class='suggest'>[No description available.  Suggest one here.]</span></td>        <div id='suggest_box'></div></tr>
<tr><td valign='top'>Downloads:</td><td valign='top'>812</td></tr></table>
<b>Author Bio for Roe, Rick</b></p><div class='bio more'><p>Rick Roe (1880–1950) was an American illustrator.</p></div>
<p><b>Available Formats</b></p>`

describe('faded page list', () => {
  it('parses author/title/pid/year rows and total', () => {
    const rows = parseFadedPageList(LIST)
    expect(rows).toHaveLength(3)
    expect(rows[1]).toEqual({ pid: '201410E7', title: 'Animal Farm', author_sort: 'Blair, Eric Arthur', published_year: 1945 })
    expect(rows[2]).toMatchObject({ author_sort: null, published_year: null, title: "Graham's Magazine Vol XXXII No. 4 April 1848" })
    expect(parseFadedPageTotal(LIST)).toBe(9228)
  })
  it('flips sort names', () => {
    expect(fadedPageDisplayName('Hemingway, Ernest')).toBe('Ernest Hemingway')
    expect(fadedPageDisplayName('Milne, A. A.')).toBe('A. A. Milne')
    expect(fadedPageDisplayName('Homer')).toBe('Homer')
  })
})

describe('faded page detail', () => {
  it('parses Animal Farm details and row', () => {
    const d = parseFadedPageDetail('201410E7', ANIMAL_FARM)
    expect(d.contributors).toEqual([{ role: 'Author', name: 'Blair, Eric Arthur', pseudonym: 'Orwell, George' }])
    expect(d).toMatchObject({ title: 'Animal Farm', published_year: 1945, downloads: 15549, pages: 110, bio_birth_year: 1903, bio_death_year: 1950 })
    expect(d.tags).toContain("Modern Library's 100 Best Novels")
    expect(d.copyright_text).toMatch(/^This book is in the public domain in Canada/)

    const row = fadedPageToRow({ pid: '201410E7', title: 'Animal Farm', author_sort: 'Blair, Eric Arthur', published_year: 1945 }, d, '2026-12-05')
    expect(row).toMatchObject({ source: 'faded_page', source_id: '201410E7', author: 'George Orwell', author_birth_year: 1903, author_death_year: 1950, genre: 'Fiction' })
    expect(row.description).not.toMatch(/Suggest/)
    expect(row.curation_meta).toMatchObject({
      license: 'Public Domain (Canada)',
      origin_country: 'GB',
      author_nationality: 'GB',
      first_published_year: 1945,
      faded_page_legal_name: 'Eric Arthur Blair',
      harvest: { signals: { faded_page_downloads: 15549 }, scopes: ['faded_page:detail'], harvested_at: '2026-12-05' },
    })
  })

  it('keeps illustrators separate and does not borrow another contributor bio years', () => {
    const d = parseFadedPageDetail('X1', ILLUSTRATED)
    expect(d.contributors.map((c) => c.role)).toEqual(['Author', 'Illustrator'])
    expect(d.description).toBeNull()
    const row = fadedPageToRow({ pid: 'X1', title: 'Some Tales', author_sort: 'Doe, Jane', published_year: 1931 }, d, '2026-12-05')
    expect(row.author_death_year).toBeNull()
    expect(row.curation_meta.illustrators).toEqual([{ name: 'Rick Roe', death_year: null }])
    expect(row.curation_meta.content_type).toBe('short_story')
    expect(row.curation_meta.license).toBeNull()
  })

  it('list-only row has null license and list scope', () => {
    const row = fadedPageToRow({ pid: '20130913', title: 'The Comic History of England', author_sort: 'à Beckett, Gilbert Abbott', published_year: 1864 }, null, '2026-12-05')
    expect(row.author).toBe('Gilbert Abbott à Beckett')
    expect(row.curation_meta).toMatchObject({ license: null, faded_page_copyright: null, harvest: { scopes: ['faded_page:list'], signals: {} } })
  })
})

describe('helpers', () => {
  it('life years and first publication', () => {
    expect(parseLifeYears('Ernest Hemingway (1899-1961) was an American writer')).toEqual({ birth: 1899, death: 1961 })
    expect(parseLifeYears('Milne is most famous for his two Pooh books')).toEqual({ birth: null, death: null })
    // 날짜까지 쓴 소개(⑨-2)
    expect(parseLifeYears('John Buchan, 1st Baron Tweedsmuir GCMG (26 August 1875 – 11 February 1940) was a Scottish novelist')).toEqual({ birth: 1875, death: 1940 })
    expect(parseLifeYears('Edgar Rice Burroughs (September 1, 1875 – March 19, 1950) was an American writer')).toEqual({ birth: 1875, death: 1950 })
    expect(parseLifeYears('Adeline Virginia Woolf (née Stephen; 25 January 1882 – 28 March 1941) was an English writer')).toEqual({ birth: 1882, death: 1941 })
    expect(parseLifeYears('Laura Ingalls Wilder, née Laura Ingalls, (born February 7, 1867, Lake Pepin, Wisconsin, U.S.—died February 10, 1957, Mansfield, Missouri), American author')).toEqual({ birth: 1867, death: 1957 })
    expect(parseLifeYears('Harold Bindloss (1866 - December 30, 1945) was an English writer')).toEqual({ birth: 1866, death: 1945 })
    expect(parseLifeYears('She wrote (mostly for magazines) many stories')).toEqual({ birth: null, death: null })
    expect(parseFirstPublished('first published in 1939 by Knopf')).toEqual({ year: 1939, country: null })
  })
  it('ranks by downloads', () => {
    const a = fadedPageToRow({ pid: 'A', title: 'A', author_sort: null, published_year: null }, parseFadedPageDetail('A', ANIMAL_FARM), '2026-12-05')
    const b = fadedPageToRow({ pid: 'B', title: 'B', author_sort: null, published_year: null }, parseFadedPageDetail('B', ILLUSTRATED), '2026-12-05')
    const c = fadedPageToRow({ pid: 'C', title: 'C', author_sort: null, published_year: null }, null, '2026-12-05')
    rankFadedPageRows([b, c, a])
    expect([a.popularity_rank, b.popularity_rank, c.popularity_rank]).toEqual([1, 2, null])
  })
})
