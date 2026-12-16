// apps/web/src/lib/play-device/book-store.ts
// B5 받기(TTS §6.2): 책 클립을 기기 캐시에 책 단위로 보관한다. 최근 연 책 GUIDE_FLOW.deviceBookLimit(20)권만 남기고
// 오래된 책의 클립은 다른 책이 쓰지 않을 때만 지운다. 해시 대조는 clip-verify 가 맡고, 여기는 대조를 통과한(bad 아님) 클립만 넣는다.
// 개인 정보는 없다 — 공개 클립 주소와 책 id 순서만 보관한다.
import { GUIDE_FLOW } from '@/lib/play-content/guide-flow'

export const GUIDE_BOOK_CACHE = 'everyen-play-guide-books-v1'
const INDEX_KEY = '/__guide-book-index'

export interface BookStoreEntry { bookId: string; srcs: string[]; bytes: number }
export interface BookStoreIndex { books: BookStoreEntry[] }
export interface BookStoreDeps {
  caches?: CacheStorage
  fetch?: (src: string) => Promise<Response>
  limit?: number
}

async function readIndex(cache: Cache): Promise<BookStoreIndex> {
  try {
    const res = await cache.match(INDEX_KEY)
    const value = res ? await res.json() as BookStoreIndex : null
    return value && Array.isArray(value.books) ? value : { books: [] }
  } catch { return { books: [] } }
}

/** 최근 쓴 순서로 한 권을 맨 앞에 두고 limit 을 넘는 책을 뺀다(순수 함수). */
export function touchIndex(index: BookStoreIndex, entry: BookStoreEntry, limit: number): { index: BookStoreIndex; evicted: string[] } {
  const books = [entry, ...index.books.filter(b => b.bookId !== entry.bookId)]
  const kept = books.slice(0, Math.max(1, limit))
  const still = new Set(kept.flatMap(b => b.srcs))
  const evicted = [...new Set(books.slice(kept.length).flatMap(b => b.srcs))].filter(src => !still.has(src))
  return { index: { books: kept }, evicted }
}

/** 한 권의 클립을 보관한다. 이미 있는 클립은 다시 받지 않는다. 돌려주는 값: 이 책의 보관 크기(실측 바이트). */
export async function keepBook(bookId: string, srcs: readonly (string | null | undefined)[], deps: BookStoreDeps = {}): Promise<BookStoreEntry> {
  const storage = deps.caches ?? caches
  const get = deps.fetch ?? ((src: string) => fetch(src, { credentials: 'omit' }))
  const cache = await storage.open(GUIDE_BOOK_CACHE)
  const unique = [...new Set(srcs.filter((s): s is string => typeof s === 'string' && s.startsWith('/')))]
  let bytes = 0
  const kept: string[] = []
  for (const src of unique) {
    try {
      let res = await cache.match(src)
      if (!res) {
        const fresh = await get(src)
        if (!fresh.ok) continue
        await cache.put(src, fresh.clone())
        res = fresh
      }
      bytes += (await res.arrayBuffer()).byteLength
      kept.push(src)
    } catch { /* 못 받은 클립은 보관하지 않는다 — 재생 쪽이 소리 없음으로 둔다 */ }
  }
  const entry = { bookId, srcs: kept, bytes }
  const { index, evicted } = touchIndex(await readIndex(cache), entry, deps.limit ?? GUIDE_FLOW.deviceBookLimit)
  await Promise.all(evicted.map(src => cache.delete(src)))
  await cache.put(INDEX_KEY, new Response(JSON.stringify(index), { headers: { 'content-type': 'application/json' } }))
  return entry
}

/** 보관 중인 책 수와 크기(보호자 화면·진행 기록용 실측). */
export async function storedBooks(deps: BookStoreDeps = {}): Promise<{ books: number; bytes: number }> {
  try {
    const index = await readIndex(await (deps.caches ?? caches).open(GUIDE_BOOK_CACHE))
    return { books: index.books.length, bytes: index.books.reduce((sum, b) => sum + b.bytes, 0) }
  } catch { return { books: 0, bytes: 0 } }
}
