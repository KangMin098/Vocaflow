// apps/web/src/lib/learner/__tests__/meaning-evidence-reviewed-choice.test.ts
// T-0327 — 빈칸 · 내용 일치는 검증된 예시 두 곳이 있을 때만 채점 뒤 후보 문장을 연다. 기존 중심 의미 · 제출 전 짚기는 그대로.
import { describe, expect, it } from 'vitest'

import {
  MEANING_EVIDENCE_TYPES,
  PRE_EVIDENCE_TYPES,
  REVIEWED_CHOICE_EVIDENCE_TYPES,
  isMeaningEvidenceType,
  isReviewedChoiceEvidenceType,
  meaningEvidenceSentences,
  passageEvidenceSentences,
  preEvidenceSentences,
  reviewedChoiceEvidenceSentences,
} from '../meaning-evidence'

const P = 'Washington, D.C., stands on a river. Mr. Lee walked there. It rained.'
const Q = ['stands on a river', 'It rained'] as const

describe('reviewedChoiceEvidenceSentences', () => {
  it('빈칸 · 내용 일치 + 예시 두 곳 → 같은 약어 보호 나누기 결과', () => {
    for (const t of ['blank', 'content_match']) {
      expect(reviewedChoiceEvidenceSentences(t, P, Q)).toEqual(['Washington, D.C., stands on a river.', 'Mr. Lee walked there.', 'It rained.'])
      expect(reviewedChoiceEvidenceSentences(t, P, Q)).toEqual(passageEvidenceSentences(P))
    }
  })
  it('예시가 없거나 모양이 틀리면 null', () => {
    for (const q of [null, undefined, [] as unknown, ['one'] as unknown, ['a', 'b', 'c'] as unknown, 'ab' as unknown]) {
      expect(reviewedChoiceEvidenceSentences('blank', P, q as readonly [string, string])).toBeNull()
    }
  })
  it('두 문장이 안 되거나 지문이 문자열이 아니면 null(정직하게 생략)', () => {
    expect(reviewedChoiceEvidenceSentences('blank', 'Only one sentence.', Q)).toBeNull()
    expect(reviewedChoiceEvidenceSentences('content_match', null, Q)).toBeNull()
    expect(reviewedChoiceEvidenceSentences('content_match', 42 as unknown as string, Q)).toBeNull()
  })
  it('다른 유형은 예시가 있어도 열지 않는다', () => {
    for (const t of ['order', 'insert', 'irrelevant', 'vocab_choice', 'mood', 'title', 'topic', '', null, undefined]) {
      expect(reviewedChoiceEvidenceSentences(t, P, Q)).toBeNull()
    }
    expect(REVIEWED_CHOICE_EVIDENCE_TYPES).toEqual(['blank', 'content_match'])
    expect(isReviewedChoiceEvidenceType('blank')).toBe(true)
    expect(isReviewedChoiceEvidenceType('topic')).toBe(false)
  })
})

describe('기존 동작 보존', () => {
  it('중심 의미 유형 목록 · 판정 그대로 — 빈칸 · 내용 일치는 여전히 중심 의미가 아니다', () => {
    expect(MEANING_EVIDENCE_TYPES).toEqual(['title', 'topic', 'main_point', 'summary', 'purpose', 'claim', 'long_title'])
    expect(isMeaningEvidenceType('blank')).toBe(false)
    expect(isMeaningEvidenceType('content_match')).toBe(false)
    expect(meaningEvidenceSentences('blank', P)).toBeNull()
    expect(meaningEvidenceSentences('content_match', P)).toBeNull()
  })
  it('중심 의미 유형은 같은 나누기 함수 결과 그대로', () => {
    for (const t of MEANING_EVIDENCE_TYPES) expect(meaningEvidenceSentences(t, P)).toEqual(passageEvidenceSentences(P))
    expect(meaningEvidenceSentences('topic', 'One.')).toBeNull()
  })
  it('제출 전 짚기는 제목 · 주제 + 빈칸 · 내용 일치(T-0399) — 지문만 나누는 같은 함수, 다른 유형은 null', () => {
    expect(PRE_EVIDENCE_TYPES).toEqual(['title', 'topic', 'blank', 'content_match'])
    expect(preEvidenceSentences('title', P)).toEqual(passageEvidenceSentences(P))
    // T-0399 — 빈칸 · 내용 일치는 중심 의미 유형이 아니어도 지문만으로 나눈 후보를 연다(예전 기대 null 두 줄을 의도적으로 바꿈)
    expect(preEvidenceSentences('blank', P)).toEqual(passageEvidenceSentences(P))
    expect(preEvidenceSentences('content_match', P)).toEqual(passageEvidenceSentences(P))
    for (const t of ['main_point', 'summary', 'implication', 'mood', 'order', 'insert', null, undefined, 1]) expect(preEvidenceSentences(t, P)).toBeNull()
    expect(preEvidenceSentences('blank', 'One sentence only.')).toBeNull()
    expect(preEvidenceSentences('content_match', null)).toBeNull()
  })
  it('제출 전 허용을 넓혀도 채점 뒤 관문은 그대로 — 중심 의미는 빈칸 · 내용 일치를 계속 거부, 예시 두 곳 없으면 채점 뒤 후보 없음', () => {
    expect(isMeaningEvidenceType('blank')).toBe(false)
    expect(meaningEvidenceSentences('content_match', P)).toBeNull()
    expect(MEANING_EVIDENCE_TYPES).not.toContain('blank')
    expect(REVIEWED_CHOICE_EVIDENCE_TYPES).toEqual(['blank', 'content_match'])
    expect(reviewedChoiceEvidenceSentences('blank', P, null)).toBeNull()
    expect(isReviewedChoiceEvidenceType('title')).toBe(false)
  })
})
