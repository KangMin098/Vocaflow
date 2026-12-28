// apps/web/src/lib/play-world/friends/roster.ts
// 말벗 명단(서른 · 레벨마다 하나) 읽기. 정본은 docs/vocaflow-2.0/PLAY_WORD_FRIENDS_ROSTER.json(vocaflow/play-word-friends-roster@1) 하나다.
// roster.json 은 scripts/play-world/friends/make-roster.mjs 가 정본에서 앱에 필요한 칸만 옮긴 것(시험이 정본과 같은지 본다).
// 정본의 level 은 섬 안의 레벨(1~5)이다 → 앱의 레벨 번호는 (섬 − 1) × 5 + level(1~30).
// 그림: 정본에는 아직 원화 주소가 없다. 원화가 오기 전까지 섬 1 친구 원화 다섯을 돌려 쓴다(FRIEND_ART).
// 모양이 틀린 줄은 멈추지 않고 버린다. 레벨이 겹치면 앞의 것. 스키마 이름이 다르면 빈 명단.
import raw from './roster.json'

export const ROSTER_SCHEMA = 'vocaflow/play-word-friends-roster@1'
export const LEVELS_PER_ISLAND = 5
export type FriendLook = { image: string }
export type WordFriend = {
  /** 1~30. 그 레벨을 마치면 만난다 */ level: number
  /** 1~6 */ island: number
  id: string
  /** 아이에게 읽어 주는 영어 이름(화면에 한국어 없음) */ name: string
  /** 두 모습: [처음, 자란 뒤] */ looks: [FriendLook, FriendLook]
  /** 제 낱말 묶음(명단의 words). 없으면 그 레벨 유닛의 새 낱말 */ words?: string[]
}
export type Roster = { friends: WordFriend[] }

/** 원화가 오기 전 자리 그림 — 섬 1 친구 원화 다섯 */
const FRIEND_ART = [1, 2, 3, 4, 5].map(n => `/kids/media/friends/friend-sound-${n}.webp`)
export const friendArt = (level: number): [FriendLook, FriendLook] => { const image = FRIEND_ART[(level - 1) % FRIEND_ART.length]; return [{ image }, { image }] }

const whole = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi
const text = (v: unknown, max = 200): v is string => typeof v === 'string' && v.trim().length > 0 && v.length <= max

/** 무엇이 와도 쓸 수 있는 명단으로(정본 · roster.json 둘 다 같은 꼴) */
export function cleanRoster(input: unknown): Roster {
  const r = input && typeof input === 'object' ? (input as Record<string, unknown>) : {}
  if (r.schema !== ROSTER_SCHEMA) return { friends: [] }
  const rows = Array.isArray(r.friends) ? r.friends : [], seen = new Set<number>(), friends: WordFriend[] = []
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue
    const f = row as Record<string, unknown>
    if (!whole(f.island, 1, 6) || !whole(f.level, 1, LEVELS_PER_ISLAND) || !text(f.name, 40) || !/^[A-Za-z][A-Za-z' -]*$/.test(f.name)) continue
    const level = (f.island - 1) * LEVELS_PER_ISLAND + f.level
    if (seen.has(level)) continue
    seen.add(level)
    const words = Array.isArray(f.words) ? [...new Set(f.words.filter((w): w is string => text(w, 40)).map(w => w.trim().toLowerCase()))] : []
    friends.push({ level, island: f.island, id: `word-friend-${String(level).padStart(2, '0')}`, name: f.name.trim(), looks: friendArt(level), ...(words.length ? { words } : {}) })
  }
  return { friends: friends.sort((a, b) => a.level - b.level) }
}

export const ROSTER: Roster = cleanRoster(raw)
