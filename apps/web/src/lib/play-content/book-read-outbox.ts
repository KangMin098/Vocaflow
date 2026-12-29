// apps/web/src/lib/play-content/book-read-outbox.ts
// 읽기 기록의 기기 보낼 함(보완 2026-12-22 — 첫 걷기 §3) — 오늘의 책·한 권 더를 다 읽은 기록을 먼저 기기에 담고 보낸다.
// 보내기가 끊기거나(화면 닫기·연결 끊김) 실패하면 남아 있다가 다음 실행(홈)에서 같은 차례로 다시 보낸다.
// 두 번 들어가지 않게: 서버 액션이 같은 아이·같은 책·같은 출처·같은 한국 날짜(readAt)의 기록이 있으면 새로 쓰지 않는다.
// 아이 녹음·사진은 담지 않는다(책 id·방식·첫 응답·쪽 체류 초·읽은 시각만). 자녀 하나에 최대 30개, 넘치면 오래된 것부터 버린다.
import type { OutboxStorage } from './guide-outbox'

export interface BookReadOutboxItem {
  id: string
  bookId: string
  mode: 'alone' | 'together' | 'aloud'
  responses: { index: number; choice: string }[]
  reading: { source?: 'today' | 'more' | 'shelf'; pageSeconds?: number[] }
  /** 기기에서 다 읽은 시각(ISO) — 서버가 같은 날 중복을 거르는 데만 쓴다(기록 시각은 서버가 정한다). */
  readAt: string
  tries?: number
}

export const BOOK_READ_OUTBOX_LIMIT = 30
/**
 * 실패 횟수로는 버리지 않는다(오프라인·로그인 만료가 길어도 기록이 남게 — 5차 독립 검토).
 * 기기에서 읽은 지 이만큼 지난 기록만 버린다(서버가 계속 거절하는 기록이 뒤를 영영 막지 않게).
 */
export const BOOK_READ_OUTBOX_MAX_AGE_MS = 7 * 86400000
const key = (childId: string) => `everyen-play-book-read-outbox:${childId}`

const MODES = new Set(['alone', 'together', 'aloud'])
function valid(item: unknown): item is BookReadOutboxItem {
  if (!item || typeof item !== 'object') return false
  const x = item as Partial<BookReadOutboxItem>
  return typeof x.id === 'string' && typeof x.bookId === 'string' && x.bookId.length <= 120 && MODES.has(x.mode as string)
    && Array.isArray(x.responses) && !!x.reading && typeof x.reading === 'object' && typeof x.readAt === 'string' && Number.isFinite(Date.parse(x.readAt))
}

function read(storage: OutboxStorage, childId: string): BookReadOutboxItem[] {
  try {
    const raw = JSON.parse(storage.getItem(key(childId)) ?? '[]') as unknown
    return Array.isArray(raw) ? raw.filter(valid) : []
  } catch { return [] }
}

export function bookReadOutbox(storage: OutboxStorage, childId: string): BookReadOutboxItem[] { return read(storage, childId) }

/** 담고 id 를 돌려준다. 기기 저장이 막혀 있으면 null(그때는 보내기만 한 번 시도한다). */
export function pushBookRead(storage: OutboxStorage, childId: string, item: Omit<BookReadOutboxItem, 'id' | 'tries'>, id: string): string | null {
  try {
    storage.setItem(key(childId), JSON.stringify([...read(storage, childId).filter(existing => existing.id !== id), { ...item, id }].slice(-BOOK_READ_OUTBOX_LIMIT)))
    return id
  } catch { return null }
}

const flushing = new Map<string, Promise<{ sent: number; left: number }>>()

/**
 * 차례대로 보낸다. 성공한 것만 함에서 뺀다. 하나가 실패하면 거기서 멈추고(횟수 +1) 다음 실행에 다시.
 * 실패한 기록은 횟수만 올려 남긴다. 읽은 지 BOOK_READ_OUTBOX_MAX_AGE_MS 가 지난 기록만 버린다.
 * 한 자녀의 함은 한 번에 하나만 비운다 — 이 화면 안에서는 Promise 로, 같은 기기의 다른 탭과는 Web Locks(있으면)로.
 * now 는 주입한다(밀리초).
 */
export function flushBookReads(storage: OutboxStorage, childId: string, send: (item: BookReadOutboxItem) => Promise<unknown>, now: () => number = Date.now): Promise<{ sent: number; left: number }> {
  const running = flushing.get(childId)
  if (running) return running.then(() => flushBookReads(storage, childId, send, now))
  type Result = { sent: number; left: number }
  const locks = typeof navigator !== 'undefined' ? (navigator as { locks?: { request: (name: string, run: () => Promise<Result>) => Promise<Result> } }).locks : undefined
  const run = (): Promise<Result> => drain(storage, childId, send, now())
  const work: Promise<Result> = (locks ? locks.request(key(childId), run) : run()).finally(() => flushing.delete(childId))
  flushing.set(childId, work)
  return work
}

async function drain(storage: OutboxStorage, childId: string, send: (item: BookReadOutboxItem) => Promise<unknown>, nowMs: number): Promise<{ sent: number; left: number }> {
  const items = read(storage, childId)
  const done = new Set<string>()
  let sent = 0
  let failed: BookReadOutboxItem | null = null
  for (const item of items) {
    if (nowMs - Date.parse(item.readAt) > BOOK_READ_OUTBOX_MAX_AGE_MS) { done.add(item.id); continue }
    try { await send(item); done.add(item.id); sent += 1 } catch {
      failed = { ...item, tries: (item.tries ?? 0) + 1 }
      break
    }
  }
  // 다른 화면이 그사이 담은 것은 살린다 — 이번에 보낸(또는 버린) 것만 빼고 실패한 것의 횟수만 고친다.
  const left = read(storage, childId).filter(item => !done.has(item.id)).map(item => failed && item.id === failed.id ? failed : item)
  try { if (left.length) storage.setItem(key(childId), JSON.stringify(left)); else storage.removeItem(key(childId)) } catch { /* 다음에 다시 */ }
  return { sent, left: left.length }
}

const kstDay = (at: string | Date) => new Date(new Date(at).getTime() + 9 * 3600000).toISOString().slice(0, 10)

/**
 * 서버 액션: 다시 보낸 기록이 이미 들어갔는가 — 같은 책·같은 출처(없으면 today)·듣기만이 아닌 기록이
 * 기기에서 읽은 날(readAt) 또는 지금 날(한국 날짜)에 있으면 참. 보낼 함이 응답을 못 받고 다시 보낸 경우를 거른다.
 */
export function alreadyRecordedRead(reads: readonly { bookId: string; at: string; way?: string; source?: string }[], input: { bookId: string; source: string; readAt?: string; now: Date }): boolean {
  const days = new Set([kstDay(input.now), ...(input.readAt && Number.isFinite(Date.parse(input.readAt)) ? [kstDay(input.readAt)] : [])])
  return reads.some(read => read.bookId === input.bookId && read.way !== 'listen' && (read.source ?? 'today') === input.source
    && Number.isFinite(Date.parse(read.at)) && days.has(kstDay(read.at)))
}
