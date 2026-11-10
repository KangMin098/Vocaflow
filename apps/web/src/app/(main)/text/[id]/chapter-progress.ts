// apps/web/src/app/(main)/text/[id]/chapter-progress.ts
// 워크스페이스 상단의 책 진척률 — 순수 계산(page.tsx 에서 분리해 회귀 시험).

import { isReadingDoneStatus, readingLifecycleFromStatus } from '@/lib/library/reading-lifecycle'

/**
 * 완료 챕터 = 읽기 완료 정의(reading-lifecycle: completed · conquered) 하나로 센다.
 * 책장(/my/books) · 이어 읽기(resume-queries) · 장 완료(complete-chapter) · 장 목록 아이콘과 같은 집합이다.
 * extracted(단어 추출)는 읽던 장이다 — 완료로 세면 헤더 진척률만 책장·이어 읽기보다 높게 보인다.
 * (예전 DB 뷰 v_user_book_progress 는 extracted 를 완료로 셌지만 20260923105031 에서 삭제됐고 코드 참조가 없다.)
 */
export function isDoneChapterStatus(status: string): boolean {
  return isReadingDoneStatus(status)
}

/** 지금 챕터가 읽던 장(in_progress · extracted)이면 0.5 를 더한다. */
function isInProgressChapterStatus(status: string | null | undefined): boolean {
  return status != null && !isReadingDoneStatus(status) && readingLifecycleFromStatus(status, 0) === 'in_progress'
}

/** 완료 챕터 수 + 지금 챕터가 읽던 장이면 0.5 를 더해 전체 챕터 수로 나눈 백분율(반올림). 챕터가 없으면 0. */
export function chapterProgressPercent(
  chapters: readonly { textId: string; status: string }[],
  currentTextId: string,
  currentChapterStatus: string | null | undefined,
): number {
  if (chapters.length === 0) return 0
  const completed = chapters.filter((c) => isDoneChapterStatus(c.status)).length
  const current = chapters.findIndex((c) => c.textId === currentTextId)
  const inProgressBoost = isInProgressChapterStatus(currentChapterStatus) && current >= 0 ? 0.5 : 0
  return Math.round(((completed + inProgressBoost) / chapters.length) * 100)
}
