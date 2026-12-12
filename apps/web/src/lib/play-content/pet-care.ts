// apps/web/src/lib/play-content/pet-care.ts
// 동료 돌보기 — 금화로 간식·장난감을 사서 주면 동료가 반응한다(먹기·놀기 모션·대사·기분).
// 기분은 오늘 받은 돌봄으로만 오르고, 다음 날에는 「보통」으로 돌아갈 뿐 그 아래로 떨어지지 않는다(굶음·시듦·벌 없음).
// 돌봄은 성장(단계)에 산입하지 않는다 — 학습을 대신하지 못한다. 시각(일 번호)은 인자로 받는다.

export type CareId = 'cookie' | 'berries' | 'milk' | 'cake' | 'ball' | 'yarn' | 'duck' | 'wand'
export type CareKind = 'snack' | 'toy'

export interface CareItem { id: CareId; name: string; kind: CareKind; price: number; line: string }

export const CARE_ITEMS: readonly CareItem[] = [
  { id: 'cookie', name: '별 꿀쿠키', kind: 'snack', price: 5, line: '바삭바삭, 달콤해!' },
  { id: 'berries', name: '반짝 베리', kind: 'snack', price: 8, line: '새콤달콤 힘이 나!' },
  { id: 'milk', name: '리본 우유', kind: 'snack', price: 6, line: '꿀꺽꿀꺽, 키가 클 것 같아' },
  { id: 'cake', name: '무지개 케이크', kind: 'snack', price: 20, line: '오늘은 파티다!' },
  { id: 'ball', name: '통통 공', kind: 'toy', price: 10, line: '공 던져 줘! 또또!' },
  { id: 'yarn', name: '방울 털실', kind: 'toy', price: 10, line: '딸랑딸랑, 데굴데굴' },
  { id: 'duck', name: '왕관 오리', kind: 'toy', price: 15, line: '꽥! 오리 왕이다' },
  { id: 'wand', name: '별 요술봉', kind: 'toy', price: 25, line: '반짝! 마법 놀이 하자' },
]

export interface CareRecord { item: CareId; day: number }

/** 기분 0~4: 0 보통 · 1 기분 좋음 · 2 신남 · 3 아주 신남 · 4 최고 — 오늘 받은 돌봄 수(간식·장난감 둘 다 받으면 +1) */
export const MOOD_NAMES = ['보통', '기분 좋음', '신남', '아주 신남', '최고'] as const

export function moodToday(records: readonly CareRecord[], today: number): number {
  const todays = records.filter(record => record.day === today)
  const kinds = new Set(todays.map(record => CARE_ITEMS.find(item => item.id === record.item)?.kind))
  return Math.min(4, todays.length + (kinds.size >= 2 ? 1 : 0))
}

/** 돌봄에 쓴 금화 합 */
export function careSpent(records: readonly CareRecord[]): number {
  return records.reduce((sum, record) => sum + (CARE_ITEMS.find(item => item.id === record.item)?.price ?? 0), 0)
}

/** 저장값 정리: 아는 아이템·정수 일 번호만, 최근 200개 */
export function cleanCare(saved: unknown): CareRecord[] {
  if (!Array.isArray(saved)) return []
  return saved
    .filter((record): record is CareRecord => !!record && typeof record === 'object' && CARE_ITEMS.some(item => item.id === (record as CareRecord).item) && Number.isInteger((record as CareRecord).day))
    .slice(-200)
}

/** 날짜 → 일 번호(로컬 자정 기준) */
export function dayNumber(date: Date): number {
  return Math.floor((date.getTime() - date.getTimezoneOffset() * 60_000) / 86_400_000)
}
