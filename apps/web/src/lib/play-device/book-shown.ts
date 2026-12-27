// apps/web/src/lib/play-device/book-shown.ts
// 오늘의 책을 책 자리에 내보인 날(12차) — 이 기기에만 둔다(DB 스키마 변경 없음). 읽은 책 기록(play_book_reads)에는 쓰지 않는다.
// 섬 1~2 오늘의 책 차례(pickTodayBook 의 「만남」)에서 읽지 않고 지나간 날만 채운다 — 읽은 날은 서버의 읽은 책 기록이 먼저다.
// 서버가 고르므로 쿠키에 둔다(서버가 요청마다 읽는다). 꼴: 아이마다 `<아이 id>*<책 id 앞 12자>.<YYMMDD>_…`, 아이끼리 `!`.
// 저장소(쿠키)를 못 쓰면 빈 기록 — 그때는 읽은 책 기록만으로 고른다.
import type { BookMeeting } from '@/lib/play-content/book-reads'

export const BOOK_SHOWN_COOKIE = 'everyen-play-book-shown'
/** 아이마다 남기는 책 수 · 아이 수 상한(쿠키 4KB 안: 아이 하나 ≈ 37 + 32×20 바이트). */
export const BOOK_SHOWN_CAP = { books: 32, children: 3 } as const
const PREFIX = 12
const CHILD = /^[0-9a-f-]{36}$/i
const ENTRY = /^([0-9a-z-]{1,12})\.(\d{6})$/i

export interface BookShown { book: string; day: string }
export type BookShownLog = { childId: string; items: BookShown[] }[]

const kstDay = (at: Date) => new Date(at.getTime() + 9 * 3600000).toISOString().slice(0, 10)
const toShort = (day: string) => day.slice(2, 4) + day.slice(5, 7) + day.slice(8, 10)
const fromShort = (short: string) => `20${short.slice(0, 2)}-${short.slice(2, 4)}-${short.slice(4, 6)}`

/** 쿠키 값 → 기록(순수). 꼴이 맞지 않는 칸은 버린다. */
export function parseBookShown(raw: string | null | undefined): BookShownLog {
  if (!raw) return []
  let value = raw
  try { value = decodeURIComponent(raw) } catch { return [] }
  const out: BookShownLog = []
  for (const part of value.split('!').slice(0, BOOK_SHOWN_CAP.children)) {
    const [childId, entries = ''] = part.split('*')
    if (!childId || !CHILD.test(childId)) continue
    const items = entries.split('_').flatMap(entry => {
      const match = ENTRY.exec(entry)
      if (!match) return []
      const day = fromShort(match[2])
      return Number.isFinite(Date.parse(`${day}T00:00:00Z`)) ? [{ book: match[1].toLowerCase(), day }] : []
    }).slice(0, BOOK_SHOWN_CAP.books)
    out.push({ childId: childId.toLowerCase(), items })
  }
  return out
}

export function serializeBookShown(log: BookShownLog): string {
  return log.slice(0, BOOK_SHOWN_CAP.children)
    .map(child => `${child.childId}*${child.items.slice(0, BOOK_SHOWN_CAP.books).map(item => `${item.book}.${toShort(item.day)}`).join('_')}`)
    .join('!')
}

/** 오늘(KST) 이 책을 내보였다고 더한다(순수). 책마다 가장 최근 날 하나 · 최근 아이·최근 책 먼저 · 상한 밖은 버린다. */
export function addBookShown(log: BookShownLog, childId: string, bookId: string, now: Date): BookShownLog {
  if (!CHILD.test(childId) || !bookId) return log
  const child = childId.toLowerCase()
  const book = bookId.toLowerCase().slice(0, PREFIX)
  const day = kstDay(now)
  const mine = log.find(item => item.childId === child)?.items ?? []
  const items = [{ book, day }, ...mine.filter(item => item.book !== book)].sort((a, b) => b.day.localeCompare(a.day)).slice(0, BOOK_SHOWN_CAP.books)
  return [{ childId: child, items }, ...log.filter(item => item.childId !== child)].slice(0, BOOK_SHOWN_CAP.children)
}

/**
 * 서버: 이 아이의 내보인 기록 → 만남(shown). 책 id 앞 12자를 책장의 책 id 에 맞춘다(맞는 책이 하나일 때만).
 * at 은 그날 한국 낮 12시(그날 안에서만 쓰인다).
 */
export function bookShownMeetings(raw: string | null | undefined, childId: string, shelfIds: readonly string[]): BookMeeting[] {
  const items = parseBookShown(raw).find(item => item.childId === childId.toLowerCase())?.items ?? []
  return items.flatMap(item => {
    const ids = shelfIds.filter(id => id.toLowerCase().startsWith(item.book))
    return ids.length === 1 ? [{ bookId: ids[0], at: `${item.day}T12:00:00+09:00`, shown: true }] : []
  })
}

/** 기기: 오늘의 책을 책 자리에 내보였다고 적는다. now 는 주입. 쿠키를 못 쓰면 아무것도 하지 않는다. */
export function markBookShown(childId: string | null | undefined, bookId: string, now: Date): void {
  if (!childId) return
  try {
    const current = document.cookie.split('; ').find(item => item.startsWith(`${BOOK_SHOWN_COOKIE}=`))?.slice(BOOK_SHOWN_COOKIE.length + 1)
    const next = serializeBookShown(addBookShown(parseBookShown(current), childId, bookId, now))
    document.cookie = `${BOOK_SHOWN_COOKIE}=${encodeURIComponent(next)}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`
  } catch { /* 쿠키 없음 — 읽은 책 기록만으로 고른다 */ }
}
