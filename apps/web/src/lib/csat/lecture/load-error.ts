// apps/web/src/lib/csat/lecture/load-error.ts
//
// 강의 대본(GET /api/csat/lecture) 불러오기 실패 → 학습자 문구. 순수 함수 — LectureStage 가 쓴다.
//   응답 본문의 error 문자열(`unauthenticated` · `item 이 문항 슬러그 모양이 아니다` · PostgREST 원문)과
//   JSON 파싱 오류 메시지(`Unexpected token '<'…`)는 학습자에게 그대로 보이지 않는다 — 상태 코드로 닫힌 문구만 고른다.

export const LECTURE_LOAD_TEXT = {
  auth: '강의는 로그인한 뒤에 들을 수 있어요.',
  held: '이 시험은 지금 정답 공개가 보류돼 강의를 열 수 없어요.',
  missing: '이 문항에는 아직 강의가 없어요.',
  unverified: '이 강의는 정답 공개 지점이 검증되지 않아 경계까지만 듣기를 열 수 없어요. 전체 강의로 들을 수 있어요.',
  fetch: '강의를 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.',
} as const

export type LectureLoadFailure = keyof typeof LECTURE_LOAD_TEXT

/** HTTP 상태 · 응답 본문(파싱 실패면 null) → 실패 사유. 2xx 인데 본문이 강의 모양이 아니어도 fetch(원문을 보이지 않는다) */
export function lectureLoadFailure(status: number, body: unknown): LectureLoadFailure {
  if (status === 401 || status === 403) return 'auth'
  if (status === 423) return 'held'
  if (status === 404) return 'missing'
  if (status === 409) {
    const d = (body as { disclosure?: { verified?: unknown } } | null)?.disclosure
    return d && d.verified === false ? 'unverified' : 'fetch'
  }
  return 'fetch'
}

export function lectureLoadMessage(status: number, body: unknown): string {
  return LECTURE_LOAD_TEXT[lectureLoadFailure(status, body)]
}
