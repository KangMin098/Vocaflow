// apps/web/src/lib/play-content/pre-shuffle.ts
// 「섞기 전」 첫 응답(R16 · 27차 조율 21:15 결정).
// R16 전에는 섬 1 듣기 보기의 정답 자리가 늘 같아, 자리만 외워도 맞았다. 그때의 첫 응답은 「들어서 안다」의 근거가 아니다.
// 기준 시각(환경값 PLAY_CHOICE_SHUFFLE_SINCE, R16 배포 시각) 앞의 섞는 종류 코스 영수증은 계단 · 보호자 네 칸 · 복습(FSRS) 근거에서 빼고,
// 주간 리포트에서는 「섞기 전」으로 따로 보인다. DB 의 기록은 고치지 않는다 — 읽을 때 가른다.
// 기준 시각이 없거나 읽을 수 없으면 아무것도 빼지 않는다(지금과 같음).
import { ORDERED_KINDS } from './choice-order'

export const CHOICE_SHUFFLE_SINCE_ENV = 'PLAY_CHOICE_SHUFFLE_SINCE'

/** 시간대가 적힌 ISO 시각만 받는다(시간대가 없으면 서버 시계에 따라 달라지므로 받지 않는다). */
const ISO_WITH_ZONE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/
export function parseShuffleSince(raw: string | undefined | null): Date | null {
  const value = raw?.trim()
  if (!value || !ISO_WITH_ZONE.test(value)) return null
  const at = Date.parse(value)
  return Number.isFinite(at) ? new Date(at) : null
}

const SHUFFLED = new Set<string>(ORDERED_KINDS)
/** 이 코스 영수증이 「섞기 전」인가 — 섞는 종류이고 기준 시각보다 앞이면 참 */
export function isPreShuffle(kind: string, at: Date, since: Date | null): boolean {
  return since !== null && SHUFFLED.has(kind) && Number.isFinite(at.getTime()) && at.getTime() < since.getTime()
}
