// apps/web/src/lib/play-world/friends/roster.ts
// 말벗 명단(서른 · 레벨마다 하나) 읽기. 콘텐츠 세션의 PLAY_WORD_FRIENDS_ROSTER.json 이 오면 roster.json 한 파일만 바꾼다.
// 지금 roster.json 은 임시다(temporary: true) — 이름은 영어 자리 이름, 그림은 섬 1 친구 원화 다섯을 돌려 쓴다.
// 모양이 틀린 줄은 멈추지 않고 버린다. 레벨 번호가 겹치면 앞의 것.
import raw from './roster.json'

export type FriendLook = { image: string }
export type WordFriend = {
  /** 1~30. 그 레벨을 마치면 만난다 */ level: number
  /** 1~6 */ island: number
  id: string
  /** 아이에게 읽어 주는 영어 이름(화면에 한국어 없음) */ name: string
  /** 두 모습: [처음, 자란 뒤] */ looks: [FriendLook, FriendLook]
  /** 제 낱말 묶음. 없으면 그 레벨 유닛의 새 낱말 */ words?: string[]
}
export type Roster = { temporary: boolean; friends: WordFriend[] }

const whole = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi
const text = (v: unknown, max = 200): v is string => typeof v === 'string' && v.trim().length > 0 && v.length <= max
const look = (v: unknown): FriendLook | null => (v && typeof v === 'object' && text((v as { image?: unknown }).image, 300) && (v as { image: string }).image.startsWith('/') ? { image: (v as { image: string }).image } : null)

/** 무엇이 와도 쓸 수 있는 명단으로 */
export function cleanRoster(input: unknown): Roster {
  const r = input && typeof input === 'object' ? (input as Record<string, unknown>) : {}
  const rows = Array.isArray(r.friends) ? r.friends : [], seen = new Set<number>(), friends: WordFriend[] = []
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue
    const f = row as Record<string, unknown>
    const looks = Array.isArray(f.looks) ? f.looks.map(look) : []
    if (!whole(f.level, 1, 30) || !whole(f.island, 1, 6) || !text(f.id, 80) || !text(f.name, 40) || /[ㄱ-ㆎ가-힣]/.test(f.name) || !looks[0] || seen.has(f.level)) continue
    seen.add(f.level)
    const words = Array.isArray(f.words) ? [...new Set(f.words.filter((w): w is string => text(w, 40)).map(w => w.toLowerCase()))] : []
    friends.push({ level: f.level, island: f.island, id: f.id, name: f.name, looks: [looks[0], looks[1] ?? looks[0]], ...(words.length ? { words } : {}) })
  }
  return { temporary: r.temporary !== false, friends: friends.sort((a, b) => a.level - b.level) }
}

export const ROSTER: Roster = cleanRoster(raw)
