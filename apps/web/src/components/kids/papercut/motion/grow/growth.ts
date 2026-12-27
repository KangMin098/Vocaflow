// apps/web/src/components/kids/papercut/motion/grow/growth.ts
// 핍이 섬과 함께 자란다(PLAY_MASTER_DESIGN §11) — 자란 만큼을 아는 곳은 여기 하나다. 저장하지 않는다: 구현이 지금 진도에서 셈해 넘긴 값만 이 기기의 기억에 잠시 둔다.
// 뽑기 · 구매 · 잃는 것이 없다. 읽은 양 · 금화 · 별과 잇지 않는다.

export type Growth = {
  /** 다 마친 섬의 수 0~6(차례대로 마친 것) */ islandsDone: number
  /** 다 마친 레벨의 수 0~30 */ levelsDone: number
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

let now: Growth = { islandsDone: 0, levelsDone: 0 }
const listeners = new Set<() => void>()
export const growthNow = (): Growth => now
export function setGrowth(next: Growth): void {
  const g = { islandsDone: whole(next.islandsDone, 6), levelsDone: whole(next.levelsDone, 30) }
  if (g.islandsDone === now.islandsDone && g.levelsDone === now.levelsDone) return
  now = g; if (typeof Image !== 'undefined' && g.islandsDone >= 3) for (const n of ['atlas', 'walk', 'sit', 'cheer']) { const i = new Image(); i.src = `/kids/papercut/grow/pip-${g.islandsDone >= 5 ? 3 : 2}-${n}.webp` } // 그 단계의 몸을 미리 받는다
  for (const f of [...listeners]) f()
}
export const watchGrowth = (f: () => void): (() => void) => { listeners.add(f); return () => { listeners.delete(f) } }
