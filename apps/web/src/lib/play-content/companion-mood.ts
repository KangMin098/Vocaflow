// apps/web/src/lib/play-content/companion-mood.ts
// 동료 표정 상태 — 이미 있는 신호(오늘 돌봄 기분·오늘 놀이 여부·방금 먹기/놀기·단계 오름·시각)로만 정한다.
// 배고픔은 가벼운 표정일 뿐 벌·감소·슬픈 상실로 보여 주지 않는다. 시각(시)은 인자로 받는다 — 시계를 직접 읽지 않는다.

export type CompanionMood = 'happy' | 'sleepy' | 'hungry' | 'excited' | 'calm'

export interface CompanionMoodInput {
  /** pet-care moodToday 값 0~4 */
  careMood: number
  /** 오늘 놀이를 했는가(growth 네 기능 today 합 > 0) */
  playedToday: boolean
  /** 오늘 간식을 받았는가 */
  snackToday: boolean
  /** 방금 받은 돌봄 종류(먹기·놀기 반응 중) */
  recent: 'snack' | 'toy' | null
  /** 방금 단계가 올랐는가 */
  levelledUp: boolean
  /** 로컬 시(0~23) */
  hour: number
}

export const MOOD_BUBBLE: Record<CompanionMood, string> = {
  happy: '기분 좋아요',
  sleepy: '쿨쿨, 졸려요',
  hungry: '간식 생각이 나요',
  excited: '신나요!',
  calm: '느긋해요',
}

/** 밤: 21시~다음 날 6시 전 */
export function isNight(hour: number): boolean {
  const h = ((Math.floor(hour) % 24) + 24) % 24
  return h >= 21 || h < 6
}

export function companionMood(input: CompanionMoodInput): CompanionMood {
  if (input.levelledUp || input.recent === 'toy') return 'excited'
  if (input.recent === 'snack') return 'happy'
  if (isNight(input.hour) && !input.playedToday) return 'sleepy'
  if (input.careMood >= 2) return 'happy'
  // 배고픔은 낮에만, 오늘 간식이 없을 때만 — 놀았든 안 놀았든 가볍게 간식을 떠올리는 정도
  if (!input.snackToday && !isNight(input.hour) && input.hour >= 11) return 'hungry'
  if (input.playedToday || input.careMood >= 1) return 'happy'
  return 'calm'
}
