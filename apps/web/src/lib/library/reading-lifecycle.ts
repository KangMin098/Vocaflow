// apps/web/src/lib/library/reading-lifecycle.ts
import type { LibraryText, ReadingLifecycle } from '@/types/library'

/** Explicit reading status wins without altering numeric completion or claiming mastery.
 * Missing legacy status falls back to its old numeric contract. Unknown/nonterminal status
 * with positive progress is conservatively started, never asserted completed.
 */
export function readingLifecycleFromStatus(status: unknown, progress: number): ReadingLifecycle {
  if (status == null) return progress >= 100 ? 'completed' : progress > 0 ? 'in_progress' : 'not_started'
  if (status === 'completed' || status === 'extracted' || status === 'conquered') return 'completed'
  if (status === 'in_progress' || progress > 0) return 'in_progress'
  return 'not_started'
}

export function readingLifecycleOf(text: Pick<LibraryText, 'readingLifecycle' | 'progressPercent'>): ReadingLifecycle {
  return text.readingLifecycle ?? readingLifecycleFromStatus(undefined, text.progressPercent)
}
