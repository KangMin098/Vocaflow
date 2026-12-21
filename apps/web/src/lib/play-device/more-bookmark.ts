// apps/web/src/lib/play-device/more-bookmark.ts
// 한 권 더(PLAY_METHOD_ALIGNMENT §3.3)의 책갈피 — 하루 예산이 다 되어 멈춘 책과 쪽을 이 기기에 한 권만 둔다.
// 다음에 「한 권 더」를 열면 그 책이 맨 앞에 오고 그 쪽에서 이어진다. 개인 정보 없음(아이 id·책 id·쪽).
// 저장소를 쓸 수 없으면(비공개 창 등) 책갈피 없이 지금처럼 동작한다.

export interface MoreBookmark { bookId: string; page: number }

const key = (childId: string) => `everyen-play-more-bookmark:v1:${childId}`

/** 저장 값 읽기(순수) — 꼴이 맞지 않으면 null. */
export function parseBookmark(raw: string | null): MoreBookmark | null {
  if (!raw) return null
  try {
    const value = JSON.parse(raw) as Partial<MoreBookmark>
    return typeof value.bookId === 'string' && /^[a-zA-Z0-9:_-]{1,120}$/.test(value.bookId) && Number.isInteger(value.page) && (value.page as number) >= 0 && (value.page as number) < 500
      ? { bookId: value.bookId, page: value.page as number } : null
  } catch { return null }
}

export function readBookmark(childId: string): MoreBookmark | null {
  try { return parseBookmark(localStorage.getItem(key(childId))) } catch { return null }
}

export function saveBookmark(childId: string, mark: MoreBookmark): void {
  try { localStorage.setItem(key(childId), JSON.stringify(mark)) } catch { /* 이번 실행에서만 */ }
}

/** 그 책을 끝까지 읽으면 책갈피를 뺀다(다른 책이면 그대로 둔다). */
export function clearBookmark(childId: string, bookId: string): void {
  try { if (readBookmark(childId)?.bookId === bookId) localStorage.removeItem(key(childId)) } catch { /* 이번 실행에서만 */ }
}
