// apps/web/src/lib/play-device/hero-picks.ts
// 고른 주인공(PLAY_CHARACTER_GROWTH_DESIGN §13 · 게시판 §78) — 이 기기에만, 아이마다 하나. 서버로 보내지 않는다.
//   { picks: { 1?, 2?, 3? }, me?, say?, met? }
//   picks = 만나는 장면에서 고른 아이 · me = 홈에서 「나」로 되돌린 앞선 주인공 · say = 지은 말 한 줄 · met = 만나는 장면을 이미 본 무리
// 단계(무리)는 저장하지 않는다: 마친 섬 수에서 매번 셈한다(groupAt). 틀린 값은 멈추지 않고 버린다 → 그 무리의 첫째.
// 지닌 것 · 재주 · 지은 말은 주인공 이름에 묶지 않는다(바꿔도 그대로).
import { castOf, firstOf, groupOf, isWho, TEMPER, type Group, type Temper, type Who } from '@/components/kids/papercut/motion/grow/cast'
import { groupAt, journey, type Growth, type Picks } from '@/components/kids/papercut/motion/grow/growth'
import { growthOf, type UnitRow } from '@/components/kids/papercut/motion/grow/progress'

export type HeroStore = { picks: Picks; me?: Who; say?: string; met: Group[] }
type Memory = Pick<Storage, 'getItem' | 'setItem'> | null

const PREFIX = 'everyen-play-heroes:'
/** 지은 말 한 줄의 상한(두 문장 + 여유) */
export const SAY_LIMIT = 240
const GROUPS = [1, 2, 3] as const
export const EMPTY_HEROES: HeroStore = { picks: {}, met: [] }

const isGroup = (v: unknown): v is Group => v === 1 || v === 2 || v === 3

/** 저장된 값(무엇이 와도)을 쓸 수 있는 모양으로. 모르는 이름 · 다른 무리의 이름은 버린다(그 무리는 첫째가 된다) */
export function cleanHeroes(raw: unknown): HeroStore {
  if (!raw || typeof raw !== 'object') return { picks: {}, met: [] }
  const r = raw as Record<string, unknown>, picks: Picks = {}
  const given = r.picks && typeof r.picks === 'object' ? (r.picks as Record<string, unknown>) : {}
  for (const g of GROUPS) { const w = given[g] ?? given[String(g)]; if (isWho(w) && groupOf(w) === g) picks[g] = w }
  const met = Array.isArray(r.met) ? [...new Set(r.met.filter(isGroup))].sort() : []
  return { picks, met, ...(isWho(r.me) ? { me: r.me } : {}), ...(typeof r.say === 'string' && r.say.trim() ? { say: r.say.slice(0, SAY_LIMIT) } : {}) }
}

export function readHeroes(storage: Memory, childId: string): HeroStore {
  if (!childId) return { picks: {}, met: [] }
  try { const text = storage?.getItem(PREFIX + childId); return cleanHeroes(text ? JSON.parse(text) : null) } catch { return { picks: {}, met: [] } }
}

/** 지금 값(base)에 고친 것을 얹어 적고, 적은 값을 돌려준다. 저장을 막은 기기에서도 돌려준 값으로 화면은 그대로 돈다(이번 열림 동안만) */
export function writeHeroes(storage: Memory, childId: string, base: HeroStore, change: Partial<HeroStore>): HeroStore {
  const next = cleanHeroes({ ...base, ...change, picks: { ...base.picks, ...change.picks } })
  if (!childId) return next
  try { storage?.setItem(PREFIX + childId, JSON.stringify(next)) } catch { /* 저장 거부 — 다음에 열면 첫째 */ }
  return next
}

/** 그 무리에서 이 아이의 주인공. 고르지 않았거나 틀린 이름이면 첫째 */
export const heroOf = (store: HeroStore, group: Group): Who => { const w = store.picks[group]; return isWho(w) && groupOf(w) === group ? w : firstOf(group) }

/** 만나는 장면을 이미 봤는가 — 고른 이름이 있거나 본 표시가 있으면 */
const seen = (store: HeroStore, group: Group) => !!store.picks[group] || store.met.includes(group)

/** 앱을 열 때 띄울 만남: 지금 무리를 아직 보지 않았으면 그 무리. 처음 여는 아이는 무리 1(before 없음).
 *  이미 섬 4 이상인 아이도 지금 무리 하나만 한 번 본다(지난 무리는 첫째로 친다) */
export function meetOnOpen(islandsDone: number, store: HeroStore): Group | null {
  const g = groupAt(islandsDone); return seen(store, g) ? null : g
}
/** 섬을 마친 바로 뒤의 만남: 섬 3 → 무리 2 · 섬 5 → 무리 3. 이미 봤으면 없음 */
export function meetAfterIsland(island: number, store: HeroStore): Group | null {
  const g: Group | null = island === 3 ? 2 : island === 5 ? 3 : null; return g && !seen(store, g) ? g : null
}
/** 그 만남 앞에 서 있는 주인공들(앞에서부터). 무리 1 은 아무도 없다 */
export function meetBefore(group: Group, store: HeroStore): Who[] {
  if (group === 1) return []
  return journey({ islandsDone: group === 2 ? 2 : 4, levelsDone: 0, picks: store.picks })
}
/** 본 표시 — 그 무리와 그 앞 무리를 모두(지난 무리를 다시 띄우지 않는다) */
export const metThrough = (store: HeroStore, group: Group): Group[] => [...new Set([...store.met, ...GROUPS.filter(g => g <= group)])].sort()

/** 나이대 — 보호자가 넣은 학년(kids_child_profiles.school_grade, 0 = 취학 전)에서. 없으면 null(정한 차례 그대로) */
export type AgeBand = 'younger' | 'older'
export const ageBandOf = (schoolGrade: number | null | undefined): AgeBand | null =>
  typeof schoolGrade === 'number' && Number.isInteger(schoolGrade) && schoolGrade >= 0 ? (schoolGrade >= 2 ? 'older' : 'younger') : null
/** 먼저 보이는 결: 어린 결(5~7세)은 장난 · 호기심 쪽부터, 큰 아이 결(초2~)은 씩씩함 · 차분함 쪽부터. 넷은 늘 다 보인다 */
const LEAD: Readonly<Record<AgeBand, readonly Temper[]>> = { younger: ['playful', 'curious', 'calm', 'brave'], older: ['brave', 'calm', 'curious', 'playful'] }
/** 고르는 화면의 넷의 차례. 나이대가 없으면 정한 차례(cast 의 차례) 그대로. 고르지 않으면 되는 아이(첫째)는 바뀌지 않는다 */
export function meetOrder(group: Group, band: AgeBand | null): Who[] {
  const four = castOf(group)
  if (!band) return four
  const rank = (w: Who) => LEAD[band].indexOf(TEMPER[w])
  return [...four].sort((a, b) => rank(a) - rank(b) || four.indexOf(a) - four.indexOf(b))
}

/** 자판으로 짓기(PipMaker typing) — 초등 3~4학년 */
export const typingFor = (schoolGrade: number | null | undefined): boolean => schoolGrade === 3 || schoolGrade === 4

/** 유닛을 막 마친 때의 자란 만큼. 홈에서 받은 마친 유닛(known)이 있으면 거기에 이 유닛을 더해 셈하고,
 *  없으면(코스 화면을 바로 연 때) 교과 표의 차례대로 이 유닛까지 다 마친 것으로 셈한다. 앞서 셈한 것보다 줄지 않는다 */
export function growthAfterUnit(unitId: string, table: readonly UnitRow[], known: readonly string[] | null, before: Growth): Growth {
  const at = table.findIndex(u => u.id === unitId)
  if (at < 0) return before
  const done = new Set(known ? [...known, unitId] : table.slice(0, at + 1).map(u => u.id)), g = growthOf(done, table)
  return { ...before, islandsDone: Math.max(before.islandsDone, g.islandsDone), levelsDone: Math.max(before.levelsDone, g.levelsDone) }
}
/** 코스 화면을 홈을 거치지 않고 연 때: 지금 유닛 앞의 유닛은 다 마친 것으로 셈한다(교과는 차례대로 연다) */
export function growthAtUnit(unitId: string, table: readonly UnitRow[]): Growth {
  const at = table.findIndex(u => u.id === unitId)
  return at < 0 ? { islandsDone: 0, levelsDone: 0 } : growthOf(new Set(table.slice(0, at).map(u => u.id)), table)
}
/** 마친 유닛의 낱말을 배운 차례대로(새 낱말과 보고 읽는 낱말을 함께, 겹치지 않게) */
export function doneWords(done: ReadonlySet<string>, table: readonly (UnitRow & { sightWords?: readonly string[] })[]): string[] {
  return [...new Set(table.filter(u => done.has(u.id)).flatMap(u => [...u.newWords, ...(u.sightWords ?? [])]).map(w => w.toLowerCase()))]
}

export const deviceMemory = (): Memory => { try { return window.localStorage } catch { return null } }
