// apps/web/src/lib/learner/next-reading-choice.ts
//
// R0 — 연습 · 어휘 복습을 마친 뒤 다음에 읽을 글을 스스로 고르는 보조 선택 하나(기존 내부 서가).
// 처방 · 추천 · 평가가 아니다 — 서가의 모든 글에 연습이 있다고 말하지 않는다. 기록 · 이벤트 없음.
// 쓰는 곳: 기사 연습 완료(ArticlePracticeBridge) · Flashcard 완료(CompletionState) · WordVault 학습 완료(StudyDoneScreen).

export const NEXT_READING_CHOICE = { href: '/library/scripts', label: '다른 글 살펴보기' } as const

export interface ArticlePracticeChoiceMode {
  kind: 'available'
  excludeArticleId: string
}

const ARTICLE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** 단일한 명시 값만 다른 연습 선택 문맥으로 읽는다. 권한·연습 가능 여부는 기존 서가 조회가 정한다. */
export function parseArticlePracticeChoiceMode(practice: unknown, exclude: unknown): ArticlePracticeChoiceMode | undefined {
  if (practice !== 'available' || typeof exclude !== 'string' || !ARTICLE_ID.test(exclude)) return undefined
  return { kind: 'available', excludeArticleId: exclude.toLowerCase() }
}

/** 기사 연습 · 검증된 기사 단어장 복습 완료의 선택. 일반 Flashcard·WordVault의 공개 선택은 바꾸지 않는다. */
export function articleNextPracticeChoice(articleId: string): { href: string; label: string } {
  const mode = parseArticlePracticeChoiceMode('available', articleId)
  if (!mode) return NEXT_READING_CHOICE
  return {
    href: `/library/scripts?practice=available&exclude=${encodeURIComponent(mode.excludeArticleId)}`,
    label: '연습 있는 다른 글 고르기',
  }
}
