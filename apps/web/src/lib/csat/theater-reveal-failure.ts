// apps/web/src/lib/csat/theater-reveal-failure.ts
//
// 해설 극장 「정답 보기」(POST /api/csat/item/[slug]/judgment) 실패 사유 — 순수 함수.
//   라우트는 401 로그인 · 403 · 409 판본 변경(새로 열기) · 423 보류 · 503 기록 실패를 가르는데, 화면이 전부 「잠시 뒤 다시」 로
//   뭉개면 판본이 바뀐 화면 · 보류된 시험 · 로그인이 풀린 학습자가 같은 단추만 영원히 다시 누른다. 사유별 닫힌 문구만 쓴다(원문 미노출).

export type RevealFailure = 'auth' | 'identity' | 'version' | 'held' | 'fetch'

export const REVEAL_FAILED_TEXT: Readonly<Record<RevealFailure, string>> = {
  auth: '정답은 로그인한 뒤에 볼 수 있어요. 로그인하고 이 화면을 다시 열어 주세요.',
  identity: '로그인 정보를 지금 확인하지 못했어요. 잠시 뒤 다시 눌러 주세요.',
  version: '해설이 새 판본으로 바뀌어 지금 화면으로는 정답을 열 수 없어요. 화면을 새로 열어 주세요.',
  held: '이 시험은 지금 정답 공개가 보류돼 정답을 열 수 없어요.',
  fetch: '지금은 정답을 열 수 없어요. 잠시 뒤 다시 눌러 주세요.',
}

/** HTTP 상태 · 응답 본문(파싱 실패면 null) → 사유. 네트워크 예외(status 없음)는 fetch */
export function revealFailureReason(status: number | null, body: unknown): RevealFailure {
  if (status === null) return 'fetch'
  const code = (body as { code?: unknown } | null)?.code
  if (status === 503 && code === 'identity_unavailable') return 'identity'
  if (status === 401 || status === 403) return 'auth'
  if (status === 409) return 'version'
  if (status === 423) return 'held'
  return 'fetch'
}

/** 다시 누르면 풀릴 수 있는 실패인가 — version(새로 열기) · auth(로그인) · held(보류) 는 아니다 */
export function revealRetryable(reason: RevealFailure): boolean {
  return reason === 'fetch' || reason === 'identity'
}
