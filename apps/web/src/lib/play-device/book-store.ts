// apps/web/src/lib/play-device/book-store.ts
// B5 받기(TTS §6.2): 책 클립을 기기 캐시에 책 단위로 보관한다. 최근 연 책 GUIDE_FLOW.deviceBookLimit(20)권만 남기고
// 오래된 책의 클립은 다른 보관 책이 쓰지 않을 때만 지운다.
// 보관하는 바이트는 해시 대조를 지난 바로 그 바이트다(다시 받지 않는다). 어긋난 클립은 캐시에서 지워 다음에 새로 받게 한다.
// 색인 갱신은 한 줄로 세운다(동시에 두 권을 보관해도 색인이 덮이지 않게). 개인 정보 없음 — 공개 클립 주소·책 id·크기만.
import { GUIDE_FLOW } from '@/lib/play-content/guide-flow'
import { expectedClipHash, prefetchClips, type ClipCheck, type ClipVerifyDeps } from './clip-verify'

export const GUIDE_BOOK_CACHE = 'everyen-play-guide-books-v1'
const INDEX_KEY = '/__guide-book-index'

export interface BookStoreEntry { bookId: string; srcs: string[]; bytes: number }
export interface BookStoreIndex { books: BookStoreEntry[] }
export interface BookStoreDeps { caches?: CacheStorage; limit?: number }
export interface VerifiedClip { src: string; bytes: ArrayBuffer }

const NARRATION = '/__guide-book-audio/'

/** 공개 책 낭독만 내용 해시로 보관한다. 외부 주소, 서명, 녹음 주소는 색인에 쓰지 않는다. */
export function bookClipKey(src: string, index: Parameters<typeof prefetchClips>[1]): string | null {
  if (src.startsWith('/') && !src.startsWith('//')) return src
  const hash = expectedClipHash(null, index, src)
  const origin = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, '')
  if (!hash || !origin?.startsWith('https://')) return null
  const prefix = origin + '/storage/v1/object/public/play-book-audio/'
  if (!src.startsWith(prefix)) return null
  const match = /^[a-f0-9-]{36}\/(?:clear|story)\/([a-f0-9]{64})\.wav$/.exec(src.slice(prefix.length))
  return match?.[1] === hash ? NARRATION + hash + '.wav' : null
}

let queue: Promise<unknown> = Promise.resolve()
function serial<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task)
  queue = run.catch(() => undefined)
  return run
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
  const replaced = index.books.find(b => b.bookId === entry.bookId)?.srcs.filter(src => src.startsWith(NARRATION)) ?? []
  const evicted = [...new Set([...replaced, ...books.slice(kept.length).flatMap(b => b.srcs)])].filter(src => !still.has(src))
  return { index: { books: kept }, evicted }
}

/** 대조를 지난 클립 바이트를 한 권으로 보관하고, 어긋난 클립은 지운다. 돌려주는 값: 이 책의 보관 크기(실측 바이트). */
export function keepBook(bookId: string, clips: readonly VerifiedClip[], bad: readonly string[] = [], deps: BookStoreDeps & { retain?: ReadonlySet<string> } = {}): Promise<BookStoreEntry> {
  return serial(async () => {
    const cache = await (deps.caches ?? caches).open(GUIDE_BOOK_CACHE)
    await Promise.all(bad.map(src => cache.delete(src)))
    const unique = new Map(clips.filter(c => c.src.startsWith('/')).map(c => [c.src, c.bytes]))
    let bytes = 0
    for (const [src, body] of unique) {
      await cache.put(src, new Response(body.slice(0), { headers: { 'content-type': src.endsWith('.mp3') ? 'audio/mpeg' : 'audio/wav', 'content-length': String(body.byteLength) } }))
      bytes += body.byteLength
    }
    const previous = await readIndex(cache)
    const srcs = [...unique.keys()]
    // 중간에 닫은 책은 이번 판에서 여전히 쓰는 기존 파일도 색인에 남긴다. 재생 때는 다시 해시를 대조한다.
    if (deps.retain) {
      const prior = previous.books.find(book => book.bookId === bookId)
      for (const src of prior?.srcs ?? []) {
        if (!deps.retain.has(src) || unique.has(src) || bad.includes(src)) continue
        const stored = await cache.match(src)
        if (!stored) continue
        const length = Number(stored.headers.get('content-length'))
        bytes += Number.isSafeInteger(length) && length > 0 ? length : (await stored.arrayBuffer()).byteLength
        srcs.push(src)
      }
    }
    const entry = { bookId, srcs, bytes }
    const { index, evicted } = touchIndex(previous, entry, deps.limit ?? GUIDE_FLOW.deviceBookLimit)
    await Promise.all(evicted.map(src => cache.delete(src)))
    await cache.put(INDEX_KEY, new Response(JSON.stringify(index), { headers: { 'content-type': 'application/json' } }))
    return entry
  })
}

/** 이미 보관한 책인가(같은 클립 목록) — 홈 선반이 같은 책을 되풀이해 받지 않게. */
export async function hasBook(bookId: string, srcs: readonly string[], deps: BookStoreDeps = {}): Promise<boolean> {
  try {
    const index = await readIndex(await (deps.caches ?? caches).open(GUIDE_BOOK_CACHE))
    const found = index.books.find(b => b.bookId === bookId)
    return !!found && srcs.every(src => found.srcs.includes(src))
  } catch { return false }
}

/** 받기 → 해시 대조 → 통과한 바이트만 보관. 책 열기(대조 결과도 씀)와 내일 책(skipIfStored)이 같이 쓴다. */
export async function verifyAndKeep(bookId: string, srcs: readonly string[], hashIndex: Parameters<typeof prefetchClips>[1], verify: ClipVerifyDeps, deps: BookStoreDeps & { skipIfStored?: boolean } = {}): Promise<{ checks: Map<string, ClipCheck>; entry: BookStoreEntry } | null> {
  const keys = srcs.map(src => bookClipKey(src, hashIndex)).filter((key): key is string => key !== null)
  if (deps.skipIfStored && keys.length && await hasBook(bookId, keys, deps)) return null
  const bodies = new Map<string, ArrayBuffer>()
  const checks = await prefetchClips(srcs, hashIndex, { ...verify, fetch: async src => { const res = await verify.fetch(src); return { ok: res.ok, arrayBuffer: async () => { const b = await res.arrayBuffer(); bodies.set(src, b); return b } } } })
  const good: VerifiedClip[] = [], bad: string[] = []
  checks.forEach((check, src) => {
    const key = bookClipKey(src, hashIndex)
    if (!key) return
    if (check.state === 'bad') {
      if (check.reason === 'mismatch') bad.push(key)
    } else if (bodies.has(src)) good.push({ src: key, bytes: bodies.get(src)! })
  })
  // 미리 받는 중 연결이 끊기면 이전 판의 정상 캐시를 빈 색인으로 교체하지 않는다.
  if (!bad.length && [...checks.values()].some(check => check.state === 'bad' && check.reason === 'fetch')) {
    return { checks, entry: { bookId, srcs: [], bytes: 0 } }
  }
  const entry = typeof caches !== 'undefined' || deps.caches ? await keepBook(bookId, good, bad, deps).catch(() => ({ bookId, srcs: [], bytes: 0 })) : { bookId, srcs: [], bytes: 0 }
  return { checks, entry }
}

/** 보관 중인 책 수와 크기(진행 기록용 실측). */
export async function storedBooks(deps: BookStoreDeps = {}): Promise<{ books: number; bytes: number }> {
  try {
    const index = await readIndex(await (deps.caches ?? caches).open(GUIDE_BOOK_CACHE))
    return { books: index.books.length, bytes: index.books.reduce((sum, b) => sum + b.bytes, 0) }
  } catch { return { books: 0, bytes: 0 } }
}

/** 보관 중인 책 id(색인 그대로 — 오늘의 책·다시 읽기 책은 'today:' 앞붙임). 듣기만은 이 책들만 튼다. 못 읽으면 빈 목록. */
export async function storedBookIds(deps: BookStoreDeps = {}): Promise<Set<string>> {
  try {
    const index = await readIndex(await (deps.caches ?? caches).open(GUIDE_BOOK_CACHE))
    return new Set(index.books.filter(b => b.srcs.length > 0).map(b => b.bookId))
  } catch { return new Set() }
}
