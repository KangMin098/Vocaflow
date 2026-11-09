// apps/web/src/lib/library/reading-lifecycle.ts
import type { LibraryText, ReadingLifecycle } from '@/types/library'

/** Explicit reading status wins without altering numeric completion or claiming mastery.
 * Missing legacy status falls back to its old numeric contract. Unknown/nonterminal status
 * with positive progress is conservatively started, never asserted completed.
 */
/**
 * 읽기를 마친 texts.status — completed 와 conquered(단어까지 정복) 둘뿐이다.
 * 도서 완료 판정 · 책장 진척 · 이어 읽기 대상 선택이 모두 이 한 정의를 쓴다 — 한 곳만 'completed' 로 비교하면
 * 정복한 장이 「미등록」 · 「다음 장」 으로 보이고 다 읽은 책이 완독으로 세어지지 않는다.
 * extracted(단어 추출)는 읽기 완료가 아니다(resume-queries · complete-chapter 와 같은 계약).
 */
export function isReadingDoneStatus(status: unknown): boolean {
  return status === 'completed' || status === 'conquered'
}

export function readingLifecycleFromStatus(status: unknown, progress: number): ReadingLifecycle {
  if (status == null) return progress >= 100 ? 'completed' : progress > 0 ? 'in_progress' : 'not_started'
  if (isReadingDoneStatus(status)) return 'completed'
  if (status === 'in_progress' || status === 'extracted' || progress > 0) return 'in_progress'
  return 'not_started'
}

export function readingLifecycleOf(text: Pick<LibraryText, 'readingLifecycle' | 'progressPercent'>): ReadingLifecycle {
  return text.readingLifecycle ?? readingLifecycleFromStatus(undefined, text.progressPercent)
}
