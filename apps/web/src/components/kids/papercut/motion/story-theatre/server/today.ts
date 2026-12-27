// apps/web/src/components/kids/papercut/motion/story-theatre/server/today.ts
import 'server-only'
import type { TodayBook } from '@/lib/play-content/book-reads'
import type { Day } from '../playback'
import { forSelectedBook, type Candidate } from './select'
import { planForTodayBook } from './after-reading'

type Assignment = Pick<Candidate, 'bookId' | 'revision' | 'bundleId' | 'elementsSha256'> & {
  source: 'today' | 'more' | 'shelf'
  island: number | null
}
// Call with the server's existing shelf pick and assignment. The client
// receives no shelf, assessment questions, acceptable answers or review log.
export function todayExtras(book: TodayBook | null, assigned: Assignment | null, day: Day | null) {
  if (
    !book ||
    !assigned ||
    assigned.source !== 'today' ||
    assigned.bookId !== book.id ||
    assigned.revision !== book.revision
  )
    return null
  const watch = forSelectedBook(assigned, day)
  const after = [5, 6, 7].includes(assigned.island ?? 0) ? planForTodayBook(book, assigned) : null
  return watch || after ? { watch, after } : null
}
