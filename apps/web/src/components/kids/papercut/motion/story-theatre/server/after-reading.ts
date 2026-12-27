// apps/web/src/components/kids/papercut/motion/story-theatre/server/after-reading.ts
import 'server-only'
import { retellWriteFrame, validRetellScenes, type TodayBook } from '@/lib/play-content/book-reads'
import editions from './editions.json'

// Only after the application's normal shelf and assignment checks. This
// maps reading materials, never grants a draft permission to enter the shelf.
export function planForTodayBook(
  book: TodayBook,
  edition: { bundleId: string; elementsSha256: string }
) {
  const entry = editions.find(
    (e) =>
      e.bookId === book.id &&
      e.revision === book.revision &&
      e.bundleId === edition?.bundleId &&
      e.elementsSha256 === edition?.elementsSha256
  )
  if (
    !entry ||
    !validRetellScenes(book.retell) ||
    !Array.isArray(book.pages) ||
    book.pages.length !== entry.printedPages.length
  )
    return null
  const scenes = book.retell
  const indexes = entry.illustrations.map((n) => entry.printedPages.indexOf(n))
  if (
    indexes.some(
      (page, i) =>
        page < 0 ||
        book.pages[page]?.image !== scenes[i].image ||
        book.pages.filter((p) => p?.image === scenes[i].image).length !== 1 ||
        entry.keywords[i].join(' ') !== scenes[i].keywords.join(' ')
    )
  )
    return null
  const slot = entry.assembly
  const line = slot && Array.isArray(book.allowedSentences) && book.allowedSentences[slot.line]
  const tiles =
    slot &&
    line === slot.text &&
    Array.isArray(book.patterns) &&
    retellWriteFrame({ patterns: book.patterns, allowedSentences: [line] })
  // Match the exact reviewed line. A keyword alone could also match a distractor.
  return {
    bookId: book.id,
    revision: entry.revision,
    images: scenes.map((scene) => scene.image),
    assembly:
      slot && tiles ? { pageImage: scenes[slot.scene].image, lineIndex: slot.line } : undefined,
  }
}
