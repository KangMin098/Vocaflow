// packages/library-pipeline/src/textbook/ledger-line.order.test.ts
import { describe, expect, it } from 'vitest'

import * as L from './ledger-line'

const S = [
  'Many cities once treated rainwater as waste to be removed quickly.',
  'Engineers built pipes that carried every drop straight to the river.',
  'This approach, however, created a new problem during heavy storms.',
  'The pipes overflowed, and polluted water flooded the streets.',
  'In response, some planners began to design green roofs and parks.',
  'These spaces hold the rain and release it slowly into the ground.',
  'As a result, the city now treats rainwater as a resource.',
]
// 구간 글자 — 문단 둘(문단 나눔은 대조에서 편다)
const SPAN = `${S.slice(0, 4).join(' ')}\n\n${S.slice(4).join(' ')}`
const RATIONALE = '주어진 글의 "pipes" 를 (B)가 "This approach" 로 받고, 그 문제에 대한 "In response" 가 이어진 뒤 결과 "As a result" 로 끝난다.'

describe('order_choice — 다섯 선지형 순서(수능 36 · 37)', () => {
  it('orderSentences: 문단을 펴 문장 목록 · 문장 수 창', () => {
    expect(L.orderSentences(SPAN)).toEqual(S)
    expect(L.orderSentences(S.slice(0, 5).join(' '))).toBeNull()
  })

  it('정답 번호마다 라벨이 정해지고, 정답 차례로 이으면 구간이 되살아난다', () => {
    for (let answer = 1; answer <= 5; answer++) {
      const p = L.buildOrderPayload(S, [2, 4, 5], answer)!
      expect(p.choices).toEqual([...L.ORDER_CHOICES])
      expect(p.intro).toBe(S.slice(0, 2).join(' '))
      expect(L.orderRestored(p, { answer })).toBe(L.insertNormalized(SPAN))
      expect(L.ledgerRestoredPassage('order_choice', p as unknown as Record<string, unknown>, { answer })).toBe(L.insertNormalized(SPAN))
      // 다른 번호로 이으면 되살아나지 않는다
      expect(L.orderRestored(p, { answer: (answer % 5) + 1 })).not.toBe(L.insertNormalized(SPAN))
      expect(L.checkLedgerOrderItem({ payload: p, answer, rationale_ko: RATIONALE })).toEqual([])
    }
  })

  it('정답 ④ (C)-(A)-(B): 글의 첫 덩이가 (C)', () => {
    const p = L.buildOrderPayload(S, [2, 4, 5], 4)!
    expect(p.parts.C).toBe(S.slice(2, 4).join(' '))
    expect(p.parts.A).toBe(S[4])
    expect(p.parts.B).toBe(S.slice(5).join(' '))
    expect(p.passage.startsWith(`${p.intro}\n\n(A) ${S[4]}\n\n(B) `)).toBe(true)
  })

  it('자를 자리가 틀리면 null', () => {
    expect(L.buildOrderPayload(S, [0, 2, 4], 1)).toBeNull()
    expect(L.buildOrderPayload(S, [2, 2, 4], 1)).toBeNull()
    expect(L.buildOrderPayload(S, [2, 4, 7], 1)).toBeNull()
    expect(L.buildOrderPayload(S, [2, 4, 5], 6)).toBeNull()
  })

  it('형식 관문: 고친 선지 · 짧은 해설 · 너무 긴 주어진 글 · 어긋난 passage', () => {
    const p = L.buildOrderPayload(S, [2, 4, 5], 2)!
    expect(L.checkLedgerOrderItem({ payload: { ...p, choices: [...p.choices].reverse() }, answer: 2, rationale_ko: RATIONALE })).toContain('선지가 고정 다섯 차례가 아니다')
    expect(L.checkLedgerOrderItem({ payload: p, answer: 2, rationale_ko: '짧다' })).toContain('해설이 비었거나 너무 짧다')
    expect(L.checkLedgerOrderItem({ payload: p, answer: 0, rationale_ko: RATIONALE })).toContain('정답이 1~5 가 아니다')
    expect(L.checkLedgerOrderItem({ payload: { ...p, passage: p.passage + ' x' }, answer: 2, rationale_ko: RATIONALE })).toContain('passage 가 주어진 글 + (A)(B)(C) 꼴과 다르다')
    const long = L.buildOrderPayload(S, [4, 5, 6], 2)!
    expect(L.checkLedgerOrderItem({ payload: long, answer: 2, rationale_ko: RATIONALE })[0]).toMatch(/주어진 글이 4문장/)
  })

  it('원장 길: order 판정을 보고 · 구간을 다시 꺼내 문단을 편 글자와 견준다', () => {
    expect(L.ledgerItemTypeKey('order_choice')).toBe('order')
    expect(L.LEDGER_RESTORE_TYPES.has('order_choice')).toBe(true)
    const body = SPAN
    const span = { para_from: 1, para_to: 2, sentence_from: 'p1.s1', sentence_to: 'p2.s3' }
    const spanText = L.ledgerSpanText(body, span)!
    const p = L.buildOrderPayload(S, [2, 4, 5], 3)!
    const base = {
      type: 'order_choice',
      articleContent: body,
      spanText,
      ledger: { decision: 'use', rubric_version: L.LEDGER_RUBRIC, content_sha256: L.sha256Hex(body) },
      span: { passage: true, span_content_sha256: L.sha256Hex(spanText), self_contained: 'yes', edit_need: 'none' },
    }
    expect(L.ledgerSourceEligible({ ...base, passage: L.orderRestored(p, { answer: 3 })! })).toEqual({ ok: true })
    expect(L.ledgerSourceEligible({ ...base, passage: L.orderRestored(p, { answer: 1 })! })).toEqual({ ok: false, reason: 'passage_not_span' })
  })
})
