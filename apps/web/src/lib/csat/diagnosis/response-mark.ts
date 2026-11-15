// apps/web/src/lib/csat/diagnosis/response-mark.ts
//
// 응답지 응답의 표시(csat_dx_response.confidence)를 읽는 규칙 — 순수 함수(S9 §0-4).
//   열의 값은 sure · unsure · guess · timeout 넷이고 기본값이 sure 다. 응답지 입력은 「찍음」 「시간이 없어 못 풂」(· 「헷갈림」)만 받는다 —
//   **표시하지 않은 문항도 sure 로 저장된다.** 그래서 sure 는 「확실하다고 표시함」 이 아니라 **「표시 없음」** 이다.
//   기존 행을 덮어쓰지 않는다. 읽는 쪽에서 이 함수로만 해석한다: 학습자가 실제로 한 표시가 있으면 그것, 없으면 null.
//   (v4 진단 엔진의 채점 가중은 이 함수를 쓰지 않는다 — 계산 규칙은 그대로다.)

export type SheetMark = 'unsure' | 'guess' | 'timeout'

/** 응답지 응답의 confidence → 학습자가 실제로 한 표시. 표시가 없으면(sure · 그 밖의 값) null — 「확실」 로 읽지 않는다 */
export function sheetMarkOf(confidence: unknown): SheetMark | null {
  return confidence === 'unsure' || confidence === 'guess' || confidence === 'timeout' ? confidence : null
}
