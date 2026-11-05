// apps/web/src/lib/scriptquiz/__tests__/submit-contract.test.ts
// T-0195 — 앱 쪽 제출 계약. DB 함수의 같은 검사(직접 RPC 경계)는 1단계 적용 뒤 실제 호출로 따로 확인한다.
import { describe, expect, it } from 'vitest'
import { mapSubmitResult, readBookSubmission } from '../submit-contract'

const B = '11111111-1111-4111-8111-111111111111'
const Q = '22222222-2222-4222-8222-222222222222'
const book = (over: Record<string, unknown> = {}) => ({ kind: 'book', bookId: B, chapterIdx: 3, ...over })

describe('readBookSubmission — 선택 필수 · 엄격 입력 (AC02·AC04·AC05)', () => {
  it('정상 선택과 명시 미응답 -1 은 받는다', () => {
    expect(readBookSubmission(book(), Q, 0)).toEqual({ bookId: B, chapterIdx: 3, questionId: Q, selectedIndex: 0 })
    expect(readBookSubmission(book(), Q, 3)?.selectedIndex).toBe(3)
    expect(readBookSubmission(book(), Q, -1)?.selectedIndex).toBe(-1)
  })
  it('선택 누락·NULL·문자열·배열·소수·-2·unsafe 는 거부 — 누락을 -1 로 바꾸지 않는다', () => {
    for (const sel of [undefined, null, '1', [1], 1.5, -2, Number.MAX_SAFE_INTEGER + 1, Number.NaN, true]) {
      expect(readBookSubmission(book(), Q, sel)).toBeNull()
    }
  })
  it('문항 id 가 uuid 아님·없음은 거부', () => {
    for (const q of [undefined, '', 'q1', 123]) expect(readBookSubmission(book(), q, 0)).toBeNull()
  })
  it('도서·챕터: kind 가 book 아님·uuid 아님·챕터 0·음수·소수·문자열은 거부', () => {
    expect(readBookSubmission({ kind: 'text', textId: B }, Q, 0)).toBeNull()
    expect(readBookSubmission(book({ bookId: 'nope' }), Q, 0)).toBeNull()
    for (const ch of [0, -1, 1.5, '3', Number.NaN]) expect(readBookSubmission(book({ chapterIdx: ch }), Q, 0)).toBeNull()
    expect(readBookSubmission(null, Q, 0)).toBeNull()
  })
})

describe('mapSubmitResult — 그 문항 한 행만 성공, 나머지는 채점 불가(오답 아님) (AC03·AC06)', () => {
  it('정확히 한 행 · 같은 id · 모양 일치 → 서버가 계산한 correct 를 그대로', () => {
    expect(mapSubmitResult([{ id: Q, correct: false, correct_index: 2, source_snippet: 'S' }], Q)).toEqual({
      ok: true, correct: false, correctIndex: 2, sourceSnippet: 'S',
    })
    expect(mapSubmitResult([{ id: Q, correct: true, correct_index: 0, source_snippet: null }], Q)).toEqual({
      ok: true, correct: true, correctIndex: 0, sourceSnippet: '',
    })
  })
  it('0행(검사 실패)·여러 행·다른 id·correct 누락·인덱스 모양 이상 → ok:false', () => {
    const bad = [
      [],
      null,
      [{ id: Q, correct: true, correct_index: 1 }, { id: Q, correct: true, correct_index: 1 }],
      [{ id: B, correct: true, correct_index: 1 }],
      [{ id: Q, correct_index: 1 }],
      [{ id: Q, correct: 'true', correct_index: 1 }],
      [{ id: Q, correct: true, correct_index: 1.5 }],
      [null],
      ['row'],
      [{ id: Q, correct: true, correct_index: -1 }],
    ]
    for (const d of bad) expect(mapSubmitResult(d, Q).ok).toBe(false)
  })
})
