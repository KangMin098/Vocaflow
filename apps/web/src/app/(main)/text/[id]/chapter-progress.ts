// apps/web/src/app/(main)/text/[id]/chapter-progress.ts
// 워크스페이스 상단의 책 진척률 — 순수 계산(page.tsx 에서 분리해 회귀 시험).

// DB v_user_book_progress.done_chapters 와 같은 완료 집합(20260508120000_lcp_v2) — 'conquered' 를 빼면 정복한 챕터가 진척률에서 사라진다
export const DONE_CHAPTER_STATUSES: ReadonlySet<string> = new Set(['completed', 'conquered', 'extracted'])

/** 완료 챕터 수 + 지금 챕터가 in_progress 면 0.5 를 더해 전체 챕터 수로 나눈 백분율(반올림). 챕터가 없으면 0. */
export function chapterProgressPercent(
  chapters: readonly { textId: string; status: string }[],
  currentTextId: string,
  currentChapterStatus: string | null | undefined,
): number {
  if (chapters.length === 0) return 0
  const completed = chapters.filter((c) => DONE_CHAPTER_STATUSES.has(c.status)).length
  const current = chapters.findIndex((c) => c.textId === currentTextId)
  const inProgressBoost = currentChapterStatus === 'in_progress' && current >= 0 ? 0.5 : 0
  return Math.round(((completed + inProgressBoost) / chapters.length) * 100)
}
