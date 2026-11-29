// apps/web/src/lib/reader/__tests__/reviewed-book-illustrations.test.ts
import { createHash } from 'node:crypto'
import { readFileSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { buildParagraphsFromContent } from '@/app/(main)/text/[id]/text-content-helpers'
import { resolveReviewedBookIllustrations, reviewedIllustratedChapterEdges } from '../reviewed-book-illustrations'
import { illustratedSceneNavigation, sliceIllustratedParagraphs } from '../illustrated-pages'
import cranford from '../books/cranford.json'
import twenty from '../books/twenty-years-after.json'
import blueCastle from '../books/the-blue-castle.json'
import pride from '../books/pride-and-prejudice.json'
import anne from '../books/anne-of-green-gables.json'
import callOfTheWild from '../books/the-call-of-the-wild.json'

const normalized = (text: string) => text.replace(/\s+/g, ' ').trim()
const cases = [{ slug: 'cranford', book: cranford }, { slug: 'twenty-years-after', book: twenty }, { slug: 'the-blue-castle', book: blueCastle }, { slug: 'pride-and-prejudice', book: pride }, { slug: 'anne-of-green-gables', book: anne }, { slug: 'the-call-of-the-wild', book: callOfTheWild }]

// The restored 1894 edition has standalone captions from its original plates between reviewed ranges.
const legacyCaption = /\[Illustration(?:\s*:[^\[\]]*(?:\[[^\[\]]*\][^\[\]]*)*)?\]/gi

describe('reviewed illustrations bind only the accepted book, chapter and source version', () => {
  it('continues from the last Call of the Wild page into the next illustrated chapter', () => {
    const edges = reviewedIllustratedChapterEdges(callOfTheWild.bookId)
    expect(edges.map(edge => edge.chapterIdx)).toEqual([1, 2, 3, 4, 5, 6, 7])
    for (const chapter of callOfTheWild.chapters.slice(0, -1)) {
      const source = JSON.parse(readFileSync(resolve(`src/lib/reader/__fixtures__/illustrated-books/the-call-of-the-wild-ch${chapter.chapter}.json`), 'utf8'))
      const paragraphs = buildParagraphsFromContent(source.content, source.paragraph_offsets)
      const pages = resolveReviewedBookIllustrations(callOfTheWild.bookId, chapter.chapter, source.content, chapter.sourceHash, paragraphs)
      const navigation = illustratedSceneNavigation(`text-${chapter.chapter}`, chapter.chapter,
        callOfTheWild.chapters.map(item => ({ textId: `text-${item.chapter}`, chapterIdx: item.chapter })),
        edges, pages, pages.at(-1)!.number)
      expect(navigation.next).toEqual({ textId: `text-${chapter.chapter + 1}`, number: 1 })
    }
  })
  for (const { slug, book } of cases) for (const definition of book.chapters) {
    it(`${slug} chapter ${definition.chapter}: preserves source and live sentence IDs with both image variants`, () => {
      const source = JSON.parse(readFileSync(resolve(`src/lib/reader/__fixtures__/illustrated-books/${slug}-ch${definition.chapter}.json`), 'utf8'))
      const hash = createHash('sha256').update(source.content, 'utf8').digest('hex')
      expect(hash).toBe(definition.sourceHash)
      const paragraphs = buildParagraphsFromContent(source.content, source.paragraph_offsets)
      const pages = resolveReviewedBookIllustrations(book.bookId, definition.chapter, source.content, hash, paragraphs)
      expect(pages).toHaveLength(definition.pages.length)
      const text = pages.map((page, index) => {
        expect(page.sceneFocus).toBeUndefined()
        expect(paragraphs.flatMap(p => p.sentences).some(sentence => sentence.id === page.clueSentenceId)).toBe(true)
        expect(source.content.slice(definition.pages[index]!.start, definition.pages[index]!.end)).toContain(definition.pages[index]!.clue)
        for (const width of [480, 720]) {
          const file = resolve(`public${page.imageBase}-${width}.webp`)
          expect(readFileSync(file).toString('ascii', 0, 4)).toBe('RIFF')
          expect(statSync(file).size).toBeGreaterThan(1000)
        }
        return sliceIllustratedParagraphs(paragraphs, page).flatMap(p => p.sentences.map(s => s.parts.map(part => part.text).join(''))).join(' ')
      }).join(' ')
      const sourceText = definition.pages.map(({ start, end }) => source.content.slice(start, end)).join(' ')
      expect(normalized(text)).toBe(normalized(sourceText))
      definition.pages.forEach(({ end }, index) => {
        const nextStart = definition.pages[index + 1]?.start ?? source.content.length
        expect(end).toBeLessThanOrEqual(nextStart)
        const gap = source.content.slice(end, nextStart)
        const prose = slug === 'pride-and-prejudice' ? gap.replace(legacyCaption, '').trim().replace(/^[-–—]+$/, '') : gap.trim()
        expect(prose).toBe('')
      })
      expect(resolveReviewedBookIllustrations('different-book', definition.chapter, source.content, hash, paragraphs)).toEqual([])
      expect(resolveReviewedBookIllustrations(book.bookId, 999, source.content, hash, paragraphs)).toEqual([])
      expect(resolveReviewedBookIllustrations(book.bookId, definition.chapter, source.content, '0'.repeat(64), paragraphs)).toEqual([])
    })
  }
  it('Blue Castle opens on the narrative after its untitled source marker', () => {
    const source = JSON.parse(readFileSync(resolve('src/lib/reader/__fixtures__/illustrated-books/the-blue-castle-ch1.json'), 'utf8'))
    expect(source.content.startsWith('CHAPTER 1. \u001ehttps://standardebooks.org/')).toBe(true)
    const paragraphs = buildParagraphsFromContent(source.content, source.paragraph_offsets)
    const pages = resolveReviewedBookIllustrations(blueCastle.bookId, 1, source.content, blueCastle.chapters[0]!.sourceHash, paragraphs)
    const text = sliceIllustratedParagraphs(paragraphs, pages[0]!).flatMap(p => p.sentences.map(s => s.parts.map(part => part.text).join(''))).join(' ')
    expect(text.startsWith('If it had not rained on a certain May morning')).toBe(true)
    expect(text).not.toContain('https://standardebooks.org/')
  })
  it('Twenty Years After keeps the original TOC and offsets but displays only its reviewed narrative', () => {
    const source = JSON.parse(readFileSync(resolve('src/lib/reader/__fixtures__/illustrated-books/twenty-years-after-ch1.json'), 'utf8'))
    const definition = twenty.chapters[0]!
    expect(source.content.startsWith('Chapter I. The Shade of Cardinal Richelieu.')).toBe(true)
    expect(definition.displayRange).toEqual({ start: 4142, end: source.content.length })
    expect(definition.pages[0]!.start).toBe(4142)
    expect(source.content.slice(4142).startsWith('In a splendid chamber')).toBe(true)
  })
})
