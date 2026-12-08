// apps/web/src/lib/play-factory/__tests__/book-adapter.test.ts
import { describe, expect, it } from 'vitest'
import { bookSlug, buildBookActivity, checkPlacement, placementDraft } from '../book-adapter'

const texts = ['The sun is up.', 'Rain! The cats run.', 'Good night.']
const draft = () => placementDraft({ bookId: '7599d2a0-2404-4cad-8826-da6ee0288391', bundleId: 'b', bundleRevision: 1, title: 'The Red Raincoat', pageTexts: texts, bundleWords: ['rain'] })

describe('book adapter', () => {
  it('slug is path safe and id-bound', () => {
    expect(bookSlug('The Red Raincoat!', '7599d2a0-xxxx')).toBe('the-red-raincoat-7599d2a0')
  })
  it('draft finds Play core words per page and starts unreviewed', () => {
    const d = draft()
    expect(d.pages[0].spots.map((s) => s.word)).toEqual(['sun'])
    expect(d.pages[1].spots.map((s) => s.word)).toEqual(['rain', 'cat'])
    expect(d.pages[2].spots).toEqual([])
    expect(checkPlacement(d, 3).join()).toMatch(/검수 전/)
  })
  it('refuses empty pages, non-core words and out-of-range spots', () => {
    const d = { ...draft(), reviewed: true }
    d.pages[0].spots = [{ word: 'raincoat', x: 5, y: 50 }]
    const issues = checkPlacement(d, 3).join()
    expect(issues).toMatch(/핵심 낱말이 아니다/)
    expect(issues).toMatch(/10~90/)
    expect(issues).toMatch(/3쪽: 그림 속 낱말 1~4개/)
  })
  it('builds a valid book activity with local assets and original text as alt', () => {
    const d = { ...draft(), reviewed: true }
    d.pages[2].spots = [{ word: 'moon', x: 70, y: 20 }]
    const a = buildBookActivity({ placement: d, pageTexts: texts, activityId: 'x-book' })
    expect(a.pages).toHaveLength(3)
    expect(a.pages[1]).toMatchObject({ image: '/kids/media/books/the-red-raincoat-7599d2a0/page-02.webp', audio: '/kids/media/books/the-red-raincoat-7599d2a0/page-02.wav', imageAlt: 'Rain! The cats run.' })
    expect(a.pages[1].hotspots).toEqual([{ wordIndex: 0, x: 30, y: 50 }, { wordIndex: 1, x: 50, y: 50 }])
  })
})
