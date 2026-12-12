// apps/web/src/lib/play-content/seasons.ts
// 계절·명절 이벤트 — 달력 기간 동안 열리는 한정 퀘스트. 기간 중 한 주에 정해진 만큼 실제로 놀면 그 계절 아이템을 받는다.
// 기간이 지나도 이미 받은 아이템은 사라지지 않고, 놓친 이벤트는 다음 해에 다시 열린다(잃는 것 없음 · 뽑기·구매 없음).
// 시각은 인자로 받는다(테스트는 고정 날짜).

import type { DecorationId } from './decorations'
import type { PlayGrowth } from './growth'

export type SeasonEventId = 'spring' | 'summer' | 'autumn' | 'winter' | 'chuseok' | 'seollal' | 'holiday' | 'pumpkin'

export interface SeasonEvent {
  id: SeasonEventId
  name: string
  item: DecorationId
  /** 이벤트 기간 중 한 주에 해야 할 놀이 횟수(네 영역 합) */
  goal: number
  /** 퀘스트 문장 */
  quest: string
  /** 동료가 건네는 말 */
  line: string
  /** 이 날짜가 이벤트 기간인지 */
  active: (date: Date) => boolean
}

const month = (date: Date) => date.getMonth() + 1
const md = (date: Date) => month(date) * 100 + date.getDate()

/** 음력 명절 양력 날짜(공휴일 첫날 기준 앞뒤 7일) — 표에 없는 해는 열리지 않는다 */
const CHUSEOK: Record<number, string> = { 2026: '2026-09-25', 2027: '2027-09-15', 2028: '2028-10-03', 2029: '2029-09-22', 2030: '2030-09-12' }
const SEOLLAL: Record<number, string> = { 2027: '2027-02-07', 2028: '2028-01-27', 2029: '2029-02-13', 2030: '2030-02-03' }
function near(table: Record<number, string>, date: Date, days = 7): boolean {
  const day = table[date.getFullYear()]
  if (!day) return false
  const [y, m, d] = day.split('-').map(Number)
  const center = Date.UTC(y, m - 1, d)
  const here = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())
  return Math.abs(here - center) <= days * 86_400_000
}

/** 특별 이벤트가 앞에 — 같은 날 둘이 겹치면 특별 이벤트를 먼저 보여 준다 */
export const SEASON_EVENTS: readonly SeasonEvent[] = [
  { id: 'chuseok', name: '한가위 보름달 축제', item: 'moon-lantern', goal: 6, quest: '한가위 동안 한 주에 6번 놀기', line: '보름달처럼 낱말이 꽉 찼어!', active: date => near(CHUSEOK, date) },
  { id: 'seollal', name: '설날 연날리기', item: 'new-year-kite', goal: 6, quest: '설날 동안 한 주에 6번 놀기', line: '새해에도 높이 날자!', active: date => near(SEOLLAL, date) },
  { id: 'holiday', name: '겨울 별빛 축제', item: 'holiday-tree', goal: 6, quest: '12월 셋째 주부터 한 주에 6번 놀기', line: '별빛 트리에 네 낱말을 걸었어', active: date => md(date) >= 1215 && md(date) <= 1231 },
  { id: 'pumpkin', name: '가을 호박등 축제', item: 'pumpkin-lantern', goal: 6, quest: '10월 말 한 주에 6번 놀기', line: '호박등이 반짝, 하나도 안 무서워', active: date => md(date) >= 1020 && md(date) <= 1031 },
  { id: 'spring', name: '봄 꽃길 모험', item: 'blossom-crown', goal: 5, quest: '봄(3~5월) 동안 한 주에 5번 놀기', line: '꽃잎이 날리는 봄 모험이야', active: date => month(date) >= 3 && month(date) <= 5 },
  { id: 'summer', name: '여름 바닷가 모험', item: 'straw-hat', goal: 5, quest: '여름(6~8월) 동안 한 주에 5번 놀기', line: '바닷바람이 시원해!', active: date => month(date) >= 6 && month(date) <= 8 },
  { id: 'autumn', name: '가을 단풍 모험', item: 'maple-scarf', goal: 5, quest: '가을(9~11월) 동안 한 주에 5번 놀기', line: '단풍잎이 바스락바스락', active: date => month(date) >= 9 && month(date) <= 11 },
  { id: 'winter', name: '겨울 눈꽃 모험', item: 'snow-beanie', goal: 5, quest: '겨울(12~2월) 동안 한 주에 5번 놀기', line: '눈송이가 털모자에 내려앉았어', active: date => month(date) === 12 || month(date) <= 2 },
]

export interface SeasonEventState {
  event: SeasonEvent
  /** 이번 주 놀이 횟수(네 영역 합) */
  done: number
  /** 퀘스트를 채웠는지 */
  complete: boolean
  /** 이미 아이템을 받았는지 */
  claimed: boolean
}

/** 지금 열린 이벤트들(특별 → 계절 순) */
export function activeEvents(growth: PlayGrowth, claimed: readonly DecorationId[], now: Date): SeasonEventState[] {
  const done = growth.skills.listen.week + growth.skills.speak.week + growth.skills.read.week + growth.skills.write.week
  return SEASON_EVENTS.filter(event => event.active(now)).map(event => ({
    event,
    done: Math.min(done, event.goal),
    complete: done >= event.goal,
    claimed: claimed.includes(event.item),
  }))
}
