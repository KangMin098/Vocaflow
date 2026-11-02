// apps/web/src/lib/learner/article-feedback-receipt/parse.ts
//
// T-0503 Core 2 — get_article_practice_receipt(p_attempt_id) 응답(신뢰하지 않음)을 동결 인터페이스의 닫힌 모양으로만 받는다.
// 모양이 하나라도 어긋나면 지어내거나 채우지 않고 unavailable 로 둔다. 요청한 attemptId 와 다른 행은 받지 않는다.

import { RECEIPT_SCHEMA, type ArticlePracticeReceiptView, type ReadyReceipt, type ReceiptPresentation, type ReceiptReturned } from './types'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const ITEM_TYPES = new Set(['title', 'topic', 'blank', 'content_match'])
const UNAVAILABLE: ArticlePracticeReceiptView = { state: 'unavailable', reason: 'error' }

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}
function onlyKeys(o: Record<string, unknown>, required: readonly string[], optional: readonly string[] = []): boolean {
  const keys = Object.keys(o)
  return required.every((k) => k in o) && keys.every((k) => required.includes(k) || optional.includes(k))
}
const isIndex = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 4
const isTime = (v: unknown): v is string => typeof v === 'string' && !Number.isNaN(Date.parse(v))
const isText = (v: unknown): v is string => typeof v === 'string'

/** 조회 대상 attempt id — uuid 가 아니면 RPC 를 부르지 않는다(invalid) */
export function isReceiptAttemptId(v: unknown): v is string {
  return typeof v === 'string' && UUID.test(v)
}

function parsePresentation(v: unknown): ReceiptPresentation | null {
  if (!isObj(v) || !onlyKeys(v, [], ['passage', 'stem_ko', 'choices', 'choice_language'])) return null
  if ('passage' in v && !isText(v.passage)) return null
  if ('stem_ko' in v && !isText(v.stem_ko)) return null
  if ('choice_language' in v && !isText(v.choice_language)) return null
  if ('choices' in v && !(Array.isArray(v.choices) && v.choices.length >= 1 && v.choices.length <= 5 && v.choices.every(isText))) return null
  return v as ReceiptPresentation
}

function parseReturned(v: unknown, choiceCount: number | null): ReceiptReturned | null {
  if (!isObj(v) || !onlyKeys(v, [], ['answerIndex', 'explanation_ko', 'explanation_writer', 'rationale_ko'])) return null
  if ('answerIndex' in v && !(isIndex(v.answerIndex) && (choiceCount === null || (v.answerIndex as number) < choiceCount))) return null
  for (const k of ['explanation_ko', 'explanation_writer', 'rationale_ko'] as const) if (k in v && !isText(v[k])) return null
  return v as ReceiptReturned
}

/** 응답 → 화면 상태. 요청한 id 와 다른 attemptId 는 다른 행이므로 받지 않는다 */
export function parseReceipt(data: unknown, requestedAttemptId: string): ArticlePracticeReceiptView {
  if (!isObj(data) || typeof data.state !== 'string') return UNAVAILABLE
  const sameId = (v: unknown) => typeof v === 'string' && v.toLowerCase() === requestedAttemptId.toLowerCase()
  switch (data.state) {
    case 'not_found':
    case 'signed_out':
    case 'invalid':
      return onlyKeys(data, ['state']) ? { state: data.state } : UNAVAILABLE
    case 'withheld':
      return onlyKeys(data, ['state', 'attemptId']) && sameId(data.attemptId) ? { state: 'withheld', attemptId: data.attemptId as string } : UNAVAILABLE
    case 'legacy_summary':
      return onlyKeys(data, ['state', 'attemptId', 'correct', 'respondedAt']) && sameId(data.attemptId) && typeof data.correct === 'boolean' && isTime(data.respondedAt)
        ? { state: 'legacy_summary', attemptId: data.attemptId as string, correct: data.correct, respondedAt: data.respondedAt as string }
        : UNAVAILABLE
    case 'ready': {
      const req = ['schema', 'state', 'attemptId', 'capturedAt', 'itemType', 'articleId', 'presentation', 'submittedChoiceIndex', 'correct', 'returned', 'feedbackRevisionId', 'currentFeedbackChanged']
      if (!onlyKeys(data, req)) return UNAVAILABLE
      if (data.schema !== RECEIPT_SCHEMA || !sameId(data.attemptId) || !isTime(data.capturedAt) || typeof data.itemType !== 'string' || !ITEM_TYPES.has(data.itemType)) return UNAVAILABLE
      if (!isReceiptAttemptId(data.articleId) || !isReceiptAttemptId(data.feedbackRevisionId)) return UNAVAILABLE
      if (typeof data.correct !== 'boolean' || typeof data.currentFeedbackChanged !== 'boolean' || !isIndex(data.submittedChoiceIndex)) return UNAVAILABLE
      const presentation = parsePresentation(data.presentation)
      if (!presentation) return UNAVAILABLE
      const count = presentation.choices ? presentation.choices.length : null
      if (count !== null && (data.submittedChoiceIndex as number) >= count) return UNAVAILABLE
      const returned = parseReturned(data.returned, count)
      if (!returned) return UNAVAILABLE
      return { ...(data as unknown as ReadyReceipt), presentation, returned }
    }
    default:
      return UNAVAILABLE
  }
}

/** 0-based 색인 → 화면 번호(①..⑤). 표시할 때만 쓴다 */
export function choiceLabel(index: number): string {
  return ['①', '②', '③', '④', '⑤'][index] ?? `${index + 1}`
}
