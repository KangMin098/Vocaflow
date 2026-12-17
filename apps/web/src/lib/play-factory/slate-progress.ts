// apps/web/src/lib/play-factory/slate-progress.ts
import { bundleToTodayBook, type ShelfBook, type ShelfBundleRow } from '../play-content/today-book-shelf'
import { bundleRelease } from './release-marker'
import { hasSupersededAudio } from './book-question-pilot'
import { checkBookMaterials } from './book-bundle'

export type SlateBook = ShelfBook & {
  status: string
  slate: { stem: boolean; excluded?: unknown } | null
  bundles: (ShelfBundleRow & { revision: number; edition_id: string | null })[]
}

export function slateProgress(books: SlateBook[]) {
  return books.flatMap(book => {
    if (!book.slate || 'excluded' in book.slate) return []
    const row = book.bundles.filter(b => b.edition_id === null && b.book_id === book.id)
      .sort((a, b) => b.revision - a.revision)[0]
    const e = row?.elements ?? {}
    const pages = e.page_words ?? []
    const voiced = new Set(e.narration?.filter(n => n.audio?.trim()).map(n => n.page))
    const recorded = pages.filter(p => voiced.has(p.page)).length
    const questions = !!e.motto_questions && !hasSupersededAudio(book.id, e.motto_questions) && checkBookMaterials({ motto_questions: e.motto_questions }, 0).length === 0
    const dev = bundleRelease(e) === 'dev'
    return [{
      id: book.id, title: book.title, stem: book.slate.stem, published: book.status === 'published',
      draft: row?.status === 'draft', review: row?.status === 'in_review', approved: row?.status === 'approved',
      dev, pages: pages.length, recorded, complete: pages.length > 0 && recorded === pages.length,
      questions, today: !!row && !dev && questions && !!bundleToTodayBook(row, book),
    }]
  })
}
