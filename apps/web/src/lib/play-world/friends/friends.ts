// apps/web/src/lib/play-world/friends/friends.ts
// 61차 말벗 — 레벨을 마칠 때마다 그 레벨의 말벗을 만난다(여섯 섬에 서른). 만난 말벗은 홈에 산다.
// 말벗의 자람(두 모습)은 명단 grows_when(묶음 모두 만남 + FSRS 안정도 가운데값 ≥ 7일)으로 셈하고, 한번 자라면 이 기기의 자란 표가 되돌리지 않게 한다(DB 쓰기 없음).
// 읽은 양 · 금화 · 별 · 점수와 잇지 않는다. 열매 · 매직약 · 겨루기 · 도감은 없다(뒤로 미룸).
import type { Roster, WordFriend } from './roster'

/** 낱말 하나의 FSRS 안정도(일). 한 번 이상 만난 낱말만 들어 있다 */
export type Stabilities = ReadonlyMap<string, number>
/** 62차 명단(PLAY_WORD_FRIENDS_ROSTER.json grows_when): 묶음 낱말 안정도의 가운데값이 이만큼이면 자란다 */
export const GROWN_MEDIAN_DAYS = 7

export type FriendView = { level: number; id: string; name: string; image: string; look: 1 | 2; /** 자란 모습 그림(이 기기의 자란 표로 올릴 때) */ grownImage?: string; /** 63차 친구 책의 낱말 묶음 */ words?: string[] }
/** 63차: earned — 서버가 센 빛조각(유닛 마침 · 복습 기억한 날 · 승급). 책 마침 몫은 이 기기의 책 표가 더한다. levelsDone — 마친 레벨 */
export type WordFriendsView = { friends: FriendView[]; earned?: number; levelsDone?: number }

/** 낱말 기억(wordMemory)에서 안정도를 뽑는다. 안정도가 없는 낱말은 넣지 않는다 */
export function wordStabilities(memory: ReadonlyMap<string, { stability?: number }>): Map<string, number> {
  const out = new Map<string, number>()
  for (const [word, m] of memory) if (typeof m.stability === 'number' && Number.isFinite(m.stability)) out.set(word.toLowerCase(), m.stability)
  return out
}

const median = (xs: number[]): number => { const v = [...xs].sort((a, b) => a - b), m = v.length >> 1; return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2 }

/** 명단의 규칙: 묶음의 모든 낱말을 한 번 이상 만났고, 안정도 가운데값이 7일 이상이면 자란 모습(2). 빈 묶음은 처음 모습.
 *  「되돌리지 않는다」는 이 기기의 자란 표(keepGrown)가 맡는다 */
export function friendLook(words: readonly string[], stabilities: Stabilities): 1 | 2 {
  const bundle = [...new Set(words.map(w => w.toLowerCase()))]
  if (!bundle.length || bundle.some(w => !stabilities.has(w))) return 1
  return median(bundle.map(w => stabilities.get(w)!)) >= GROWN_MEDIAN_DAYS ? 2 : 1
}

/** 마친 레벨 수까지의 말벗(만난 말벗). 앞에서부터 빈틈없이 마친 레벨만 센다(growthOf 의 levelsDone) */
export const metFriends = (levelsDone: number, roster: Roster): WordFriend[] => roster.friends.filter(f => f.level <= levelsDone)

/** 레벨 하나를 막 마친 때 만나는 말벗. 없으면 null */
export const friendOnLevelFinish = (levelsBefore: number, levelsAfter: number, roster: Roster): WordFriend | null =>
  levelsAfter > levelsBefore ? roster.friends.find(f => f.level === levelsAfter) ?? null : null

/** 홈에 넘기는 모양. levelWords: 레벨 → 그 레벨 유닛의 새 낱말(명단에 words 가 없을 때) */
export function wordFriendsView(levelsDone: number, roster: Roster, levelWords: (level: number) => readonly string[], stabilities: Stabilities): WordFriendsView {
  return {
    friends: metFriends(levelsDone, roster).map(f => {
      const look = friendLook(f.words ?? levelWords(f.level), stabilities)
      return { level: f.level, id: f.id, name: f.name, image: f.looks[look - 1].image, look, grownImage: f.looks[1].image, words: [...(f.words ?? levelWords(f.level))] }
    }),
  }
}

/** 이 기기에 둔 「만나는 장면을 본 레벨」 — 같은 말벗을 두 번 띄우지 않는다. 횟수 · 점수 없음 */
const SEEN = 'everyen-play-friends-seen:'
type Memory = Pick<Storage, 'getItem' | 'setItem'> | null
export function seenFriends(storage: Memory, childId: string): number[] {
  try { const v = JSON.parse(storage?.getItem(SEEN + childId) ?? '[]'); return Array.isArray(v) ? v.filter((n): n is number => Number.isInteger(n)) : [] } catch { return [] }
}
export function markFriendSeen(storage: Memory, childId: string, level: number): void {
  try { storage?.setItem(SEEN + childId, JSON.stringify([...new Set([...seenFriends(storage, childId), level])].sort((a, b) => a - b))) } catch { /* 저장 거부 */ }
}
/** 홈을 열 때 띄울 만남: 만난 말벗 가운데 아직 장면을 보지 않은 가장 늦은 하나(한 번에 하나). 처음 켠 아이가 이미 여러 레벨을 마쳤으면 지난 것은 본 것으로 친다 */
export function friendToMeet(view: WordFriendsView, seen: readonly number[]): FriendView | null {
  const fresh = view.friends.filter(f => !seen.includes(f.level))
  return fresh.length ? fresh[fresh.length - 1] : null
}

/** 62차 자란 말벗 표(이 기기 · 아이마다). 한번 자라면 되돌리지 않는다(명단 never_back · W3) */
const GROWN = 'everyen-play-friends-grown:'
export function grownFriends(storage: Memory, childId: string): number[] {
  try { const v = JSON.parse(storage?.getItem(GROWN + childId) ?? '[]'); return Array.isArray(v) ? v.filter((n): n is number => Number.isInteger(n)) : [] } catch { return [] }
}
/** 지금 자란 말벗을 표에 더하고, 표에 있는 말벗은 자란 모습으로 돌려준다 */
export function keepGrown(view: WordFriendsView, storage: Memory, childId: string): WordFriendsView {
  const before = grownFriends(storage, childId), now = view.friends.filter(f => f.look === 2).map(f => f.level)
  const all = [...new Set([...before, ...now])].sort((a, b) => a - b)
  if (all.length !== before.length) try { storage?.setItem(GROWN + childId, JSON.stringify(all)) } catch { /* 저장 거부 */ }
  return { ...view, friends: view.friends.map(f => (f.look === 1 && all.includes(f.level) ? { ...f, look: 2, image: f.grownImage ?? f.image } : f)) }
}
