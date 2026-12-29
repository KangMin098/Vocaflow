// apps/web/src/components/kids/papercut/motion/grow/growth.ts
// 핍이 섬과 함께 자란다(PLAY_MASTER_DESIGN §11) — 자란 만큼을 아는 곳은 여기 하나다. 저장하지 않는다: 구현이 지금 진도에서 셈해 넘긴 값만 이 기기의 기억에 잠시 둔다.
// 뽑기 · 구매 · 잃는 것이 없다. 읽은 양 · 금화 · 별과 잇지 않는다.

import { artSheet, BODY_SHEET, firstOf, type Group, groupOf, isWho, selfAt, type Who } from './cast'
import { layeredOf } from '../rig/layered-art'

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
const picked = (g: Growth, n: Group): Who => { const w = g.picks?.[n]; return isWho(w) && groupOf(w) === n ? w : firstOf(n) }
/** 새 주인공(12-29): 처음 고른 한 아이가 세 모습으로 자란다. 그 아이의 세 모습에 새 그림이 다 올라오면 저절로 켜지고, 그 전에는 지금처럼 무리마다 고른 주인공이다 */
export const growsAsOne = (g: Growth = now): boolean => ([1, 2, 3] as const).every(n => !!layeredOf(selfAt(picked(g, 1), n)))
const chosen = (g: Growth, n: Group): Who => (growsAsOne(g) ? selfAt(picked(g, 1), n) : picked(g, n))
/** 이 무리로 넘어갈 때 자라는 장면에 줄 두 모습. 한 아이가 자라는 때가 아니면 null */
export const growInto = (n: Group, g: Growth = now): { from: Who; to: Who } | null => (n > 1 && growsAsOne(g) ? { from: selfAt(picked(g, 1), (n - 1) as Group), to: selfAt(picked(g, 1), n) } : null)
/** 지금까지 거쳐 온 주인공들(앞에서부터). 마지막이 지금 무리의 주인공 */
export const journey = (g: Growth = now): Who[] => ([1, 2, 3] as const).filter(n => n <= groupAt(g.islandsDone)).map(n => chosen(g, n))
/** 지금 「나」 */
/** 그 무리의 이야기꾼: 아이가 고른 주인공, 고르기 전이면 첫째 */
export const tellerOf = (n: Group, g: Growth = now): Who => chosen(g, n)
export const leadOf = (g: Growth): Who => { const all = journey(g); return g.me && all.includes(g.me) ? g.me : all[all.length - 1] }
export const leadNow = (): Who => leadOf(now)
/** 곁 친구로 나오는 앞선 주인공들(지금 「나」는 빼고). 한 아이가 자라는 때는 비운다: 제 어린 모습과 나란히 설 수 없다. 그 자리는 섬의 친구의 것이다 */
export const companions = (): Who[] => (growsAsOne() ? [] : journey()).filter(w => w !== leadNow())

let now: Growth = { islandsDone: 0, levelsDone: 0 }
const listeners = new Set<() => void>()
export const growthNow = (): Growth => now
export function setGrowth(next: Growth): void {
  const g = { islandsDone: whole(next.islandsDone, 6), levelsDone: whole(next.levelsDone, 30), ...(next.picks ? { picks: { ...next.picks } } : {}), ...(isWho(next.me) ? { me: next.me } : {}) }
  if (JSON.stringify(g) === JSON.stringify(now)) return
  now = g; if (typeof Image !== 'undefined') for (const u of (growsAsOne(g) ? journey(g).slice(-1) : journey(g)).flatMap(w => { const u = artSheet(w); return u ? [BODY_SHEET, u] : [] })) { const i = new Image(); i.src = u } // 거쳐 온 주인공의 조각을 미리 받는다. 한 아이가 자라는 때는 지금 모습 하나만(한 벌이 펼치면 17MB 다)
  for (const f of [...listeners]) f()
}
/** 자람과 같은 값을 읽는 쪽에 다시 그리라고 알린다(64차: 새 주인공 벌을 켜고 끌 때) */
export function pokeGrowth(): void { for (const f of [...listeners]) f() }
export const watchGrowth = (f: () => void): (() => void) => { listeners.add(f); return () => { listeners.delete(f) } }
