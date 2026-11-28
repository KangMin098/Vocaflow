// apps/web/src/lib/reader/reviewed-book-illustrations.ts
import 'server-only'
import type { TextParagraph } from '@/app/(main)/text/[id]/text-content-helpers'
import { resolveIllustratedPageDefinitions, resolveScarletIllustratedPages, SCARLET_BOOK_ID, type IllustratedPageDefinition } from './illustrated-pages'
import cranford from './books/cranford.json'
import twentyYearsAfter from './books/twenty-years-after.json'
import blueCastle from './books/the-blue-castle.json'

interface ReviewedBook {
  bookId: string
  chapters: readonly { chapter: number; sourceHash: string; pages: readonly IllustratedPageDefinition[] }[]
}

// Server-only metadata: clients receive only the current chapter's resolved pages.
const books: readonly ReviewedBook[] = [cranford, twentyYearsAfter, blueCastle]

export function resolveReviewedBookIllustrations(bookId: string, chapterIndex: number, content: string, sourceHash: string, paragraphs: TextParagraph[]) {
  if (bookId === SCARLET_BOOK_ID) return resolveScarletIllustratedPages(content, sourceHash, paragraphs)
  const book = books.find(item => item.bookId === bookId)
  const chapter = book?.chapters.find(item => item.chapter === chapterIndex && item.sourceHash === sourceHash)
  return chapter ? resolveIllustratedPageDefinitions(content, chapter.pages, paragraphs) : []
}
