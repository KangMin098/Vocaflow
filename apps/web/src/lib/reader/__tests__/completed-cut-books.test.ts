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
import lilith from '../books/lilith-modern-fantasy.json'

for (const book of [lilith]) {
  const slug = 'lilith-modern-fantasy'
  it(`${slug} exposes partial chapter representatives without declaring the full book complete`, () => {
    expect(book.chapters).toHaveLength(42)
    expect(reviewedBookIllustrationStatus(book.bookId, 47)).toMatchObject({ status: 'in_progress', representative: true, chapters: 42, total: 47 })
    expect(reviewedIllustratedChapterEdges(book.bookId)).toHaveLength(42)
    expect(resolveReviewedBookIllustrations(book.bookId, 43, 'Unillustrated original chapter.', '0'.repeat(64), [])).toEqual([])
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
