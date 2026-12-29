// apps/web/src/components/kids/papercut/motion/day/unit-end.ts
// 이 코스가 유닛의 마지막 날인가, 그 유닛은 어느 섬 레벨의 몇째인가, 무엇을 들려줄까 — 화면을 모르는 판단.
import { activityWords, type KidsCourse, type KidsWord } from '@/components/kids/contracts'

/** 유닛의 날 수 — 지도가 깃발을 세우는 때와 같다(그 유닛의 코스를 모두 마침) */
export const UNIT_DAYS = 5
export const endsUnit = (course: Pick<KidsCourse, 'unitId' | 'dayInUnit'>): boolean => !!course.unitId && course.dayInUnit === UNIT_DAYS
export type UnitPlace = { islandNo: 1 | 2 | 3 | 4 | 5 | 6; unitInLevel: number }
/** 커리큘럼 표에 없는 유닛(시험용·옛 유닛)이면 null → 연출을 띄우지 않는다 */
export function unitPlace(unitId: string, units: readonly { id: string; island: number; unitInLevel: number }[]): UnitPlace | null {
  const u = units.find(item => item.id === unitId)
  return u && u.island >= 1 && u.island <= 6 && u.unitInLevel >= 1 && u.unitInLevel <= 6 ? { islandNo: u.island as UnitPlace['islandNo'], unitInLevel: u.unitInLevel } : null
}
/** 깃발에 얹고 들려줄 낱말 — 오늘 만난 것 가운데 오린 그림이 있는 첫 낱말. 소리는 코스가 이미 쓰는 녹음 그대로 */
export function unitWord(course: Pick<KidsCourse, 'activities'>, art: Readonly<Record<string, string>>): { word: KidsWord; picture: string } | null {
  for (const activity of course.activities) for (const word of activityWords(activity)) { const picture = art[word.word.toLowerCase()]; if (picture && word.audio) return { word, picture } }
  return null
}

/** 같은 큰 연출은 하루 한 번만 길게(M4). 날짜는 이 기기의 것 */
const FULL_KEY = 'everyen-play-unit-flag-day'
export function unitFlagLength(storage: Pick<Storage, 'getItem' | 'setItem'> | null, now: Date): 'full' | 'short' {
  const day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  try { if (storage?.getItem(FULL_KEY) === day) return 'short'; storage?.setItem(FULL_KEY, day) } catch { /* 저장 거부 — 길게 */ }
  return 'full'
}
