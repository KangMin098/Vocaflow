// apps/web/src/lib/reader/__tests__/completed-cut-books.test.ts
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createHash } from 'node:crypto'
import { expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
import { buildParagraphsFromContent } from '@/app/(main)/text/[id]/text-content-helpers'
import { resolveReviewedBookIllustrations, reviewedBookIllustrationStatus, reviewedIllustratedChapterEdges } from '../reviewed-book-illustrations'
import { sliceIllustratedParagraphs } from '../illustrated-pages'
import { stripLeadingChapterMarker } from '../chapter-marker'
import northangerAbbey from '../books/northanger-abbey.json'
import anneOfAvonlea from '../books/anne-of-avonlea.json'
import farFromMaddingCrowd from '../books/far-from-the-madding-crowd.json'
import lilith from '../books/lilith-modern-fantasy.json'

const books = [{ book: farFromMaddingCrowd, slug: 'far-from-the-madding-crowd', total: 57, pending: 58, cuts: 57 }, { book: anneOfAvonlea, slug: 'anne-of-avonlea', total: 30, pending: 11, cuts: 46 }, { book: northangerAbbey, slug: 'northanger-abbey', total: 31, pending: 32, cuts: 44 }, { book: lilith, slug: 'lilith-modern-fantasy', total: 47, pending: 43, cuts: 42 }]
for (const { book, slug, total, pending, cuts } of books) {
  it(`${slug} exposes partial chapter representatives without declaring the full book complete`, () => {
    expect(book.chapters.reduce((sum, chapter) => sum + chapter.pages.length, 0)).toBe(cuts)
    expect(reviewedBookIllustrationStatus(book.bookId, total)).toMatchObject({ status: 'in_progress', representative: true, chapters: book.chapters.length, total })
    expect(reviewedIllustratedChapterEdges(book.bookId)).toHaveLength(book.chapters.length)
    expect(resolveReviewedBookIllustrations(book.bookId, pending, 'Unillustrated original chapter.', '0'.repeat(64), [])).toEqual([])
  })
  it.each(book.chapters)(`${slug} chapter $chapter preserves every narrative character and sentence ID`, chapter => {
    const source = JSON.parse(readFileSync(resolve(`src/lib/reader/__fixtures__/illustrated-books/${slug}-ch${chapter.chapter}.json`), 'utf8'))
    const paragraphs = buildParagraphsFromContent(source.content, source.paragraph_offsets)
    expect(createHash('sha256').update(source.content).digest('hex')).toBe(chapter.sourceHash)
    const pages = resolveReviewedBookIllustrations(book.bookId, chapter.chapter, source.content, source.content_hash, paragraphs)
    expect(pages).toHaveLength(chapter.pages.length)
    const shown = pages.flatMap(page => sliceIllustratedParagraphs(paragraphs, page)).flatMap(p => p.sentences)
    expect(shown.map(s => s.parts.map(p => p.text).join('')).join('').replace(/\s/g, ''))
      .toBe(stripLeadingChapterMarker(source.content).text.replace(/\s/g, ''))
    expect([...new Set(shown.map(s => s.id))]).toEqual(paragraphs.flatMap(p => p.sentences.map(s => s.id)))
    expect(resolveReviewedBookIllustrations(book.bookId, chapter.chapter, source.content, '0'.repeat(64), paragraphs)).toEqual([])
    for (const definition of chapter.pages) {
      for (const size of [480, 720]) expect(readFileSync(resolve(`public${definition.imageBase}-${size}.webp`)).length).toBeGreaterThan(0)
    }
  })
}

it('covers all57registered Madding Crowd chapters with representatives without claiming typeset completeness', () => {
  expect(farFromMaddingCrowd.chapters.map(chapter => chapter.chapter)).toEqual(Array.from({ length: 57 }, (_, index) => index + 1))
  expect(farFromMaddingCrowd.productionCoverage).toMatchObject({ complete: false, representativeChaptersComplete: true, acceptedCuts: 57, totalChapters: 57, sourceBodyChanged: false })
  expect(reviewedBookIllustrationStatus(farFromMaddingCrowd.bookId, 57)).toMatchObject({ status: 'in_progress', representative: true, chapters: 57, total: 57 })
})
