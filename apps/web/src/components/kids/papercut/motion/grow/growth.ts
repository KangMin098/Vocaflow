// apps/web/src/components/kids/papercut/motion/grow/growth.ts
// 핍이 섬과 함께 자란다(PLAY_MASTER_DESIGN §11) — 자란 만큼을 아는 곳은 여기 하나다. 저장하지 않는다: 구현이 지금 진도에서 셈해 넘긴 값만 이 기기의 기억에 잠시 둔다.
// 뽑기 · 구매 · 잃는 것이 없다. 읽은 양 · 금화 · 별과 잇지 않는다.

import { BODY_SHEET, castSheet, firstOf, groupOf, isWho, type Group, type Who } from './cast'

export type Picks = Partial<Record<Group, Who>>
export type Growth = {
  /** 다 마친 섬의 수 0~6(차례대로 마친 것) */ islandsDone: number
  /** 다 마친 레벨의 수 0~30 */ levelsDone: number
  /** 무리마다 아이가 고른 주인공. 고르지 않았으면 첫째 */ picks?: Picks
  /** 홈에서 「나」로 되돌린 앞선 주인공. 없으면 지금 무리의 주인공 */ me?: Who
}
/** 섬마다 하나. 차례가 곧 섬 번호 */
export const KEEPSAKES = ['conch', 'pencil', 'bell', 'bag', 'cap', 'cape'] as const
export type Keepsake = (typeof KEEPSAKES)[number]
/** 한 화면에 보이는 수 */
export const WORN_LIMIT = 3
const whole = (v: number, top: number) => Math.max(0, Math.min(top, Math.floor(Number.isFinite(v) ? v : 0)))

export const ownedKeepsakes = (islandsDone: number): Keepsake[] => KEEPSAKES.slice(0, whole(islandsDone, 6))
/** 몸에 지니는 것: 가장 나중에 받은 셋. pick 은 홈에서 잠깐 바꿔 지닌 것(가진 것만, 셋까지) */
export function wornKeepsakes(islandsDone: number, pick?: readonly Keepsake[]): Keepsake[] {
  const owned = ownedKeepsakes(islandsDone); return (pick ? owned.filter(k => pick.includes(k)) : owned).slice(-WORN_LIMIT)
}
/** 지금 걸지 않아 홈의 걸이에 있는 것 */
export const restingKeepsakes = (islandsDone: number, worn = wornKeepsakes(islandsDone)): Keepsake[] => ownedKeepsakes(islandsDone).filter(k => !worn.includes(k))

/** 마친 섬 수 → 무리: 0~2 → 1 · 3~4 → 2 · 5~ → 3 */
export const groupAt = (islandsDone: number): Group => (islandsDone >= 5 ? 3 : islandsDone >= 3 ? 2 : 1)
const chosen = (g: Growth, n: Group): Who => { const w = g.picks?.[n]; return isWho(w) && groupOf(w) === n ? w : firstOf(n) }
/** 지금까지 거쳐 온 주인공들(앞에서부터). 마지막이 지금 무리의 주인공 */
export const journey = (g: Growth = now): Who[] => ([1, 2, 3] as const).filter(n => n <= groupAt(g.islandsDone)).map(n => chosen(g, n))
/** 지금 「나」 */
/** 그 무리의 이야기꾼: 아이가 고른 주인공, 고르기 전이면 첫째 */
export const tellerOf = (n: Group, g: Growth = now): Who => chosen(g, n)
export const leadOf = (g: Growth): Who => { const all = journey(g); return g.me && all.includes(g.me) ? g.me : all[all.length - 1] }
export const leadNow = (): Who => leadOf(now)
/** 곁 친구로 나오는 앞선 주인공들(지금 「나」는 빼고) */
export const companions = (): Who[] => journey().filter(w => w !== leadNow())

let now: Growth = { islandsDone: 0, levelsDone: 0 }
const listeners = new Set<() => void>()
export const growthNow = (): Growth => now
export function setGrowth(next: Growth): void {
  const g = { islandsDone: whole(next.islandsDone, 6), levelsDone: whole(next.levelsDone, 30), ...(next.picks ? { picks: { ...next.picks } } : {}), ...(isWho(next.me) ? { me: next.me } : {}) }
  if (JSON.stringify(g) === JSON.stringify(now)) return
  now = g; if (typeof Image !== 'undefined') for (const u of journey(g).flatMap(w => (w === 'pip' ? [] : [BODY_SHEET, castSheet(w)]))) { const i = new Image(); i.src = u } // 거쳐 온 주인공의 조각을 미리 받는다
  for (const f of [...listeners]) f()
}
export const watchGrowth = (f: () => void): (() => void) => { listeners.add(f); return () => { listeners.delete(f) } }
