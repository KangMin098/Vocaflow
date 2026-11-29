// apps/web/src/lib/reader/reviewed-book-illustrations.ts
import 'server-only'
import type { TextParagraph } from '@/app/(main)/text/[id]/text-content-helpers'
import { resolveIllustratedPageDefinitions, resolveScarletIllustratedPages, scarletChapterEdges, SCARLET_BOOK_ID, type IllustratedChapterEdge, type IllustratedPageDefinition } from './illustrated-pages'
import cranford from './books/cranford.json'
import twentyYearsAfter from './books/twenty-years-after.json'
import blueCastle from './books/the-blue-castle.json'
import prideAndPrejudice from './books/pride-and-prejudice.json'
import anneOfGreenGables from './books/anne-of-green-gables.json'
import callOfTheWild from './books/the-call-of-the-wild.json'

interface ReviewedBook {
  bookId: string
  chapters: readonly { chapter: number; sourceHash: string; pages: readonly IllustratedPageDefinition[] }[]
}

// Server-only metadata: clients receive only the current chapter's resolved pages.
const books: readonly ReviewedBook[] = [cranford, twentyYearsAfter, blueCastle, prideAndPrejudice, anneOfGreenGables, callOfTheWild]

export function reviewedIllustratedChapterEdges(bookId: string): IllustratedChapterEdge[] {
  if (bookId === SCARLET_BOOK_ID) return scarletChapterEdges()
  const book = books.find(item => item.bookId === bookId)
  return book?.chapters.flatMap(({ chapter, pages }) => {
    const first = pages[0], last = pages.at(-1)
    return first && last ? [{ chapterIdx: chapter, first: first.number, last: last.number }] : []
  }) ?? []
}

export function resolveReviewedBookIllustrations(bookId: string, chapterIndex: number, content: string, sourceHash: string, paragraphs: TextParagraph[]) {
  if (bookId === SCARLET_BOOK_ID) return resolveScarletIllustratedPages(content, sourceHash, paragraphs)
  const book = books.find(item => item.bookId === bookId)
  const chapter = book?.chapters.find(item => item.chapter === chapterIndex && item.sourceHash === sourceHash)
  return chapter ? resolveIllustratedPageDefinitions(content, chapter.pages, paragraphs) : []
}
