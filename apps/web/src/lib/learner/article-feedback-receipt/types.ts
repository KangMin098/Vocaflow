// apps/web/src/lib/learner/article-feedback-receipt/types.ts
//
// T-0503 Core 2 — 지난 안내 연습 기록(영수증) 읽기 형식. 정본은 동결 인터페이스
// scripts/db/r0-article-feedback-receipt/INTERFACE.md (T-0502 · 1b578caf · sha256 710ab734…) — 여기서 바꾸지 않는다.
// 스키마 id: vocaflow.article-practice-receipt/1. 아직 설치 전 제안이다(앱은 합성 고정값으로만 확인).
//
// ⚠️ 0-based: submittedChoiceIndex · returned.answerIndex 는 0..4 다. 화면은 표시할 때만 +1(①..⑤) 한다 — 반대로 바꾸지 않는다.
// ⚠️ answerIndex 는 서버가 실제로 돌려준 때(보통 오답)만 있다. 정답의 해설은 번호 없이 올 수 있다 — 번호를 추측하지 않는다.

export const RECEIPT_SCHEMA = 'vocaflow.article-practice-receipt/1'

export type ReceiptItemType = 'title' | 'topic' | 'blank' | 'content_match'

/** 채점 때 실제로 돌려준 것만(없으면 키가 없다) */
export interface ReceiptReturned {
  answerIndex?: number
  explanation_ko?: string
  explanation_writer?: string
  rationale_ko?: string
}

/** 채점 때 보이고 채점된 그대로의 제시 */
export interface ReceiptPresentation {
  passage?: string
  stem_ko?: string
  choices?: string[]
  choice_language?: string
}

export interface ReadyReceipt {
  schema: typeof RECEIPT_SCHEMA
  state: 'ready'
  attemptId: string
  capturedAt: string
  itemType: ReceiptItemType
  articleId: string
  presentation: ReceiptPresentation
  submittedChoiceIndex: number
  correct: boolean
  returned: ReceiptReturned
  feedbackRevisionId: string
  currentFeedbackChanged: boolean
}

/** 읽기 결과 — SQL 이 돌려주는 6 상태 + 클라이언트 전용 unavailable(전송 · RPC 오류 · 해석 불가) */
export type ArticlePracticeReceiptView =
  | ReadyReceipt
  | { state: 'legacy_summary'; attemptId: string; correct: boolean; respondedAt: string }
  | { state: 'withheld'; attemptId: string }
  | { state: 'not_found' }
  | { state: 'signed_out' }
  | { state: 'invalid' }
  | { state: 'unavailable'; reason: 'not_installed' | 'error' }
