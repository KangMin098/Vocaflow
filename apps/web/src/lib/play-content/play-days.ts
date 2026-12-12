// apps/web/src/lib/play-content/play-days.ts
// 모험 일지 도장 — 논 날의 누적 수(연속 아님)가 문턱에 닿으면 도장이 확정으로 찍힌다.
// 쉬어도 잃지 않는다(연속 기록·끊김 벌 없음). 확률·구매 없음.

export interface DayStamp { at: number; name: string }

export const DAY_STAMPS: readonly DayStamp[] = [
  { at: 1, name: '첫 모험' },
  { at: 3, name: '세 걸음' },
  { at: 7, name: '일주일 탐험가' },
  { at: 14, name: '두 주 개척자' },
  { at: 30, name: '한 달 모험가' },
  { at: 50, name: '쉰 날의 별' },
  { at: 100, name: '백 날의 전설' },
]

export interface StampState { stamp: DayStamp; got: boolean; tier: 1 | 2 | 3 | 4 }

export function dayStamps(playDays: number): { stamps: StampState[]; next: DayStamp | null; left: number } {
  const stamps = DAY_STAMPS.map((stamp, index) => ({ stamp, got: playDays >= stamp.at, tier: (index < 2 ? 1 : index < 4 ? 2 : index < 6 ? 3 : 4) as 1 | 2 | 3 | 4 }))
  const next = DAY_STAMPS.find(stamp => stamp.at > playDays) ?? null
  return { stamps, next, left: next ? next.at - playDays : 0 }
}
