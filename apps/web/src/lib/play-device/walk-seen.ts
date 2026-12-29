// apps/web/src/lib/play-device/walk-seen.ts
// 그림 산책으로 본 책(계약 판 10) — 이 기기에만 둔다. 읽은 책·읽은 낱말·들은 시간 기록(play_book_reads)에는 쓰지 않는다.
// 책장의 「본 책」 줄과 하루 한 권 판정(lib/play-content/picture-walk.ts pickPictureWalk)에만 쓴다. 저장소를 못 쓰면 빈 기록.
import type { WalkSeen } from '@/lib/play-content/picture-walk'

export const WALK_SEEN_KEY = 'everyen-play-walk-seen'
/** 남기는 줄 수 상한 */
const CAP = 60

/** 저장 값 → 기록(순수). 꼴이 맞지 않는 줄은 버린다. */
export function parseWalkSeen(raw: string | null): WalkSeen[] {
  if (!raw) return []
  try {
    const value: unknown = JSON.parse(raw)
    if (!Array.isArray(value)) return []
    return value.filter((item): item is WalkSeen => !!item && typeof item === 'object'
      && typeof (item as WalkSeen).bookId === 'string' && (item as WalkSeen).bookId.length <= 64
      && typeof (item as WalkSeen).at === 'string' && Number.isFinite(Date.parse((item as WalkSeen).at)))
      .map(item => ({ bookId: item.bookId, at: item.at,
        ...(typeof item.title === 'string' ? { title: item.title.slice(0, 200) } : {}),
        ...(typeof item.cover === 'string' && /^(https?:\/\/|\/)/.test(item.cover) ? { cover: item.cover.slice(0, 500) } : {}),
        ...(typeof item.childId === 'string' && item.childId.length <= 64 ? { childId: item.childId } : {}) }))
      .slice(-CAP)
  } catch { return [] }
}

export function readWalkSeen(): WalkSeen[] {
  try { return parseWalkSeen(localStorage.getItem(WALK_SEEN_KEY)) }
  catch { return [] }
}

/** 그림 산책을 끝까지 넘겼다고 적는다. at 은 주입(ISO). 책장 「본 책」 줄에 쓸 제목·표지를 함께 둔다. */
export function markWalkSeen(bookId: string, at: string, book: { title?: string; cover?: string; childId?: string | null } = {}): void {
  try {
    const item: WalkSeen = { bookId, at, ...(book.title ? { title: book.title.slice(0, 200) } : {}), ...(book.cover && /^(https?:\/\/|\/)/.test(book.cover) ? { cover: book.cover.slice(0, 500) } : {}), ...(book.childId && book.childId.length <= 64 ? { childId: book.childId } : {}) }
    const next = [...parseWalkSeen(localStorage.getItem(WALK_SEEN_KEY)), item].slice(-CAP)
    localStorage.setItem(WALK_SEEN_KEY, JSON.stringify(next))
  } catch { /* 저장소 없음 — 책장에 꽂히지 않을 뿐 */ }
}

/** 이 아이가 본 줄 — 아이를 모르는 옛 줄(10차 전)은 하루 한 권 판정에서만 함께 본다(includeUnknown). */
export function walkSeenOf(seen: readonly WalkSeen[], childId: string | null | undefined, includeUnknown = false): WalkSeen[] {
  return seen.filter(item => item.childId ? item.childId === childId : includeUnknown)
}

/**
 * 보호자 리포트(10차): 기간(KST 날짜 from~to, 포함) 안에 이 아이가 끝까지 넘긴 그림 산책 수 — 같은 책은 하루 한 번.
 * 이 기기 기록만이라 다른 기기에서 본 것은 없다. 아이를 모르는 옛 줄은 세지 않는다.
 */
export function walkCountIn(seen: readonly WalkSeen[], childId: string, from: string, to: string): number {
  const keys = new Set<string>()
  for (const item of walkSeenOf(seen, childId)) {
    const day = new Date(Date.parse(item.at) + 9 * 3600000).toISOString().slice(0, 10)
    if (day >= from && day <= to) keys.add(`${item.bookId}:${day}`)
  }
  return keys.size
}

/** 책장 「본 책」 줄: 최근에 본 순서, 중복 없이. */
export function seenWalkIds(seen: readonly WalkSeen[], limit = 12): string[] {
  return seenWalkBooks(seen, limit).map(item => item.bookId)
}
/** 책장 「본 책」 줄의 책(최근 순, 중복 없이) — 제목·표지는 본 때 적은 것. */
export function seenWalkBooks(seen: readonly WalkSeen[], limit = 12): WalkSeen[] {
  const out: WalkSeen[] = []
  for (const item of [...seen].sort((a, b) => b.at.localeCompare(a.at))) {
    if (out.some(other => other.bookId === item.bookId)) continue
    out.push(item)
    if (out.length >= limit) break
  }
  return out
}
