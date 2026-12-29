// apps/web/src/lib/play-world/friends/books.ts
// 63차 친구 책(PLAY_FRIEND_BOOKS_AND_GOODS_DESIGN §2) — 뼈대. PLAY_FRIENDS === '1' 아래의 덧층이다.
//  - 열림: 그 레벨의 유닛 여섯을 마치면(만난 말벗 = metFriends) 그 친구의 책이 열린다. 첫 쪽은 만남 장면.
//  - 마침: 책의 문항 쪽을 모두 「맞혀서」 지나야 한다. 쪽만 넘겨서는 마쳐지지 않는다. 틀리면 도움(답을 비춤) 뒤 다시 골라 지난다.
//  - 친구는 책을 마친 뒤에만 함께한다(joinedLevels). 다시 읽어도 빛조각은 더 주지 않는다(마친 표는 한 번).
// 책의 글 · 문항은 임시 자리다(data-slot="book-page"). 콘텐츠(섬 1 다섯 권부터)가 오면 bookText 자리를 바꾼다.
// 저장: 이 기기 · 아이마다(everyen-play-friend-books:<child>). DB 쓰기 없음.

/** 섬마다 쪽 수(§2 표) */
export const BOOK_PAGES: readonly number[] = [8, 8, 10, 12, 14, 16]
/** 섬마다 책에서 하는 일(§2 표). 뼈대는 모두 「듣고 고르기」로 그리고, 갈래는 콘텐츠가 채울 자리로 남긴다 */
export const BOOK_TASKS: readonly (readonly string[])[] = [
  ['listen-pick-picture', 'say-word'],
  ['match-letter-sound', 'read-word'],
  ['listen-pick-sentence', 'read-sentence'],
  ['read-answer', 'order-events'],
  ['read-answer', 'write-sentence'],
  ['retell', 'write-three'],
]
/** 책의 다섯 마디(§2) — 쪽마다 어느 마디인지 */
export const BOOK_PARTS = ['from', 'likes', 'habit', 'quiet-day', 'met-hero'] as const
export type BookPart = (typeof BOOK_PARTS)[number]

export type BookPage =
  | { index: 0; kind: 'meet' }
  | { index: number; kind: 'question'; part: BookPart; task: string; /** 읽어 주는 낱말(정답) */ answer: string; /** 섞인 고르기 */ choices: string[]; /** 임시 글 자리 */ text: string }
export type FriendBook = { level: number; island: number; friendId: string; name: string; pages: BookPage[] }

/** 같은 책이면 늘 같은 순서(다시 열어도 바뀌지 않음), 책 · 쪽마다는 다른 순서 */
function seeded(seed: string): () => number {
  let h = 2166136261
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619)
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296 }
}
export function shuffled<T>(items: readonly T[], seed: string): T[] {
  const out = [...items], rnd = seeded(seed)
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [out[i], out[j]] = [out[j], out[i]] }
  return out
}

/** 임시 글(영어 · 그 레벨 낱말만). 콘텐츠의 책 글이 오면 이 자리를 바꾼다 */
const bookText = (name: string, word: string) => `${name} and the ${word}.`

/** 친구 하나의 책. words: 그 친구의 낱말 묶음(없으면 레벨 낱말). 낱말이 셋 아래면 문항을 못 만들어 만남 쪽만 있다 → 마칠 수 없다(빈 책은 함께하지 않음) */
export function makeBook(friend: { level: number; island: number; id: string; name: string }, words: readonly string[]): FriendBook {
  const bundle = [...new Set(words.map(w => w.toLowerCase()))]
  const count = BOOK_PAGES[friend.island - 1] ?? BOOK_PAGES[0], tasks = BOOK_TASKS[friend.island - 1] ?? BOOK_TASKS[0]
  const pages: BookPage[] = [{ index: 0, kind: 'meet' }]
  if (bundle.length >= 3) {
    for (let index = 1; index < count; index++) {
      const answer = bundle[(index - 1) % bundle.length]
      const others = shuffled(bundle.filter(w => w !== answer), `${friend.id}:${index}:others`).slice(0, 2)
      pages.push({ index, kind: 'question', part: BOOK_PARTS[Math.min(BOOK_PARTS.length - 1, Math.floor(((index - 1) * BOOK_PARTS.length) / (count - 1)))], task: tasks[(index - 1) % tasks.length], answer, choices: shuffled([answer, ...others], `${friend.id}:${index}`), text: bookText(friend.name, answer) })
    }
  }
  return { level: friend.level, island: friend.island, friendId: friend.id, name: friend.name, pages }
}

export const questionPages = (book: FriendBook): number[] => book.pages.filter(p => p.kind === 'question').map(p => p.index)
/** 문항 쪽을 모두 맞혀 지났는가. 문항이 없는 책은 마쳐지지 않는다 */
export function bookFinished(book: FriendBook, passed: readonly number[]): boolean {
  const need = questionPages(book)
  return need.length > 0 && need.every(i => passed.includes(i))
}

/** 쪽 하나에서 고른 것. 맞히면 지난 쪽. 틀리면 도움(답을 비춤) — 지나지는 않는다. 넘기기는 여기를 거치지 않으므로 지남이 되지 않는다 */
export function pickOnPage(page: BookPage, pick: string): { passed: boolean; help: string | null } {
  if (page.kind !== 'question') return { passed: false, help: null }
  return pick === page.answer ? { passed: true, help: null } : { passed: false, help: page.answer }
}
/** 다음 쪽으로 갈 수 있는가: 만남 쪽이거나 이미 지난 문항 쪽만 */
export const canTurn = (page: BookPage, passed: readonly number[]): boolean => page.kind === 'meet' || passed.includes(page.index)

// ── 이 기기의 책 표 ──
const BOOKS = 'everyen-play-friend-books:'
type Memory = Pick<Storage, 'getItem' | 'setItem'> | null
export type BookMemory = { /** 마친 책(레벨) */ done: number[]; /** 레벨 → 지난 쪽 */ passed: Record<string, number[]> }
const ints = (v: unknown): number[] => (Array.isArray(v) ? [...new Set(v.filter((n): n is number => Number.isInteger(n)))].sort((a, b) => a - b) : [])
export function readBooks(storage: Memory, childId: string): BookMemory {
  try {
    const v = JSON.parse(storage?.getItem(BOOKS + childId) ?? '{}') as Record<string, unknown>
    const passed: Record<string, number[]> = {}
    if (v.passed && typeof v.passed === 'object') for (const [k, p] of Object.entries(v.passed as Record<string, unknown>)) if (/^\d+$/.test(k)) passed[k] = ints(p)
    return { done: ints(v.done), passed }
  } catch { return { done: [], passed: {} } }
}
function writeBooks(storage: Memory, childId: string, m: BookMemory): void { try { storage?.setItem(BOOKS + childId, JSON.stringify(m)) } catch { /* 저장 거부 */ } }

/** 쪽을 맞혀 지난 것을 적는다. 그로써 책을 다 지나면 마친 표에 더한다(한 번만). 돌려주는 값: 이번에 처음 마쳤는가 */
export function passPage(storage: Memory, childId: string, book: FriendBook, pageIndex: number): { memory: BookMemory; finishedNow: boolean } {
  const m = readBooks(storage, childId), key = String(book.level)
  if (!questionPages(book).includes(pageIndex)) return { memory: m, finishedNow: false }
  m.passed[key] = ints([...(m.passed[key] ?? []), pageIndex])
  const finishedNow = !m.done.includes(book.level) && bookFinished(book, m.passed[key])
  if (finishedNow) m.done = ints([...m.done, book.level])
  writeBooks(storage, childId, m)
  return { memory: m, finishedNow }
}
/** 함께하는 친구(책을 마친 레벨). 만난(유닛 여섯을 마친) 레벨 안에서만 */
export const joinedLevels = (met: readonly number[], books: BookMemory): number[] => met.filter(l => books.done.includes(l))
