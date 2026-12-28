// apps/web/src/lib/play-world/friends/friends.ts
// 61차 말벗 — 레벨을 마칠 때마다 그 레벨의 말벗을 만난다(여섯 섬에 서른). 만난 말벗은 홈에 산다.
// 말벗의 자람(두 모습)은 제 낱말 묶음의 복습 간격(다시 만나기 · FSRS)에서 매번 셈한다. 저장하지 않는다.
// 읽은 양 · 금화 · 별 · 점수와 잇지 않는다. 열매 · 매직약 · 겨루기 · 도감은 없다(뒤로 미룸).
import type { Roster, WordFriend } from './roster'

/** 낱말 하나의 복습 간격(일): 마지막으로 만난 때부터 다음 다시 만날 때까지 */
export type Intervals = ReadonlyMap<string, number>
/** 자란 모습이 되는 간격 — 한 주 넘게 기억이 버티는 낱말 */
export const GROWN_INTERVAL_DAYS = 7
/** 묶음 가운데 그만큼 버티면 자란다(절반) */
export const GROWN_SHARE = 0.5
const DAY = 86400000

export type FriendView = { level: number; id: string; name: string; image: string; look: 1 | 2 }
export type WordFriendsView = { friends: FriendView[]; temporary: boolean }

/** 낱말 기억(wordMemory 의 due)과 증거 시각에서 간격을 셈한다. 한 번도 만나지 않은 낱말은 없다 */
export function reviewIntervals(evidence: readonly { word: string; at: Date }[], memory: ReadonlyMap<string, { due: Date }>, now: Date): Map<string, number> {
  const last = new Map<string, number>()
  for (const e of evidence) { const t = e.at.getTime(); if (t <= now.getTime() && t > (last.get(e.word) ?? -Infinity)) last.set(e.word, t) }
  const out = new Map<string, number>()
  for (const [word, at] of last) { const m = memory.get(word); if (m) out.set(word.toLowerCase(), Math.max(0, (m.due.getTime() - at) / DAY)) }
  return out
}

/** 그 묶음의 절반 넘게(GROWN_SHARE 이상)가 한 주 넘게 버티면 자란 모습(2). 빈 묶음은 처음 모습 */
export function friendLook(words: readonly string[], intervals: Intervals): 1 | 2 {
  const bundle = [...new Set(words.map(w => w.toLowerCase()))]
  if (!bundle.length) return 1
  const held = bundle.filter(w => (intervals.get(w) ?? 0) >= GROWN_INTERVAL_DAYS).length
  return held / bundle.length >= GROWN_SHARE ? 2 : 1
}

/** 마친 레벨 수까지의 말벗(만난 말벗). 앞에서부터 빈틈없이 마친 레벨만 센다(growthOf 의 levelsDone) */
export const metFriends = (levelsDone: number, roster: Roster): WordFriend[] => roster.friends.filter(f => f.level <= levelsDone)

/** 레벨 하나를 막 마친 때 만나는 말벗. 없으면 null */
export const friendOnLevelFinish = (levelsBefore: number, levelsAfter: number, roster: Roster): WordFriend | null =>
  levelsAfter > levelsBefore ? roster.friends.find(f => f.level === levelsAfter) ?? null : null

/** 홈에 넘기는 모양. levelWords: 레벨 → 그 레벨 유닛의 새 낱말(명단에 words 가 없을 때) */
export function wordFriendsView(levelsDone: number, roster: Roster, levelWords: (level: number) => readonly string[], intervals: Intervals): WordFriendsView {
  return {
    temporary: roster.temporary,
    friends: metFriends(levelsDone, roster).map(f => {
      const look = friendLook(f.words ?? levelWords(f.level), intervals)
      return { level: f.level, id: f.id, name: f.name, image: f.looks[look - 1].image, look }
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
