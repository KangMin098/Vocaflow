// apps/web/src/lib/track/purposes.ts
//
// 목적 트랙(지시함 3막 K)의 순수 매핑 — 목적 하나가 어떤 서가와 어떤 단어장 묶음으로 이어지는가.
// 서버 로더(`./load.ts`)가 DB 실측을 읽어 여기 규칙으로 거른다. 숫자는 이 파일에 없다(I5).
//
//   시험     → 기출 문항(csat_items) · 시험·레벨 단어장(eng_test · level · exam-items 프리셋 band-high-exam-outside)
//   업무     → 경제·기술 갈래 발행 글 · 분야 단어장(business · domain-specialty 프리셋 band-general-business = bel_1.0)
//   여행     → 음식·문화 갈래 발행 글 · 생활 주제 단어장
//   원서 읽기 → 내 칸에서 읽히는 발행 도서 · 도서 동반 단어장(companion · unlock · chapter · recycle)

export type Purpose = 'exam' | 'work' | 'travel' | 'books'

export const PURPOSES: readonly Purpose[] = ['exam', 'work', 'travel', 'books']

export type ShelfSpec =
  | { kind: 'exam_items'; href: string }
  | { kind: 'articles'; tags: readonly string[]; href: string }
  | { kind: 'books_at_rung'; href: string }

export interface PurposeDef {
  id: Purpose
  label: string
  /** 한 줄 — 이 목적에서 무엇으로 이어지는가 */
  line: string
  shelfLabel: string
  shelf: ShelfSpec
}

export const PURPOSE_DEFS: Record<Purpose, PurposeDef> = {
  exam: {
    id: 'exam',
    label: '시험',
    line: '기출 문항과 시험에 자주 나오는 낱말',
    shelfLabel: '기출 문항',
    shelf: { kind: 'exam_items', href: '/csat' },
  },
  work: {
    id: 'work',
    label: '업무',
    line: '일하는 글과 그 분야의 낱말',
    shelfLabel: '경제 · 기술 글',
    shelf: { kind: 'articles', tags: ['economics', 'technology', 'data', 'engineering', 'business'], href: '/library/scripts' },
  },
  travel: {
    id: 'travel',
    label: '여행',
    line: '음식 · 문화 · 사람에 관한 글과 생활 낱말',
    shelfLabel: '음식 · 문화 글',
    shelf: { kind: 'articles', tags: ['food', 'culture', 'travel', 'language-learning'], href: '/library/scripts' },
  },
  books: {
    id: 'books',
    label: '원서 읽기',
    line: '내 칸에서 읽히는 책과 그 책의 낱말',
    shelfLabel: '읽히는 책',
    shelf: { kind: 'books_at_rung', href: '/library/books' },
  },
}

export interface WordSetRow {
  id: string
  slug: string | null
  title: string | null
  category: string | null
  subcategory: string | null
  word_count: number | null
}

const SET_SLUGS: Record<Purpose, readonly string[]> = {
  exam: ['band-high-exam-outside', 'cat-freq-2k'],
  work: ['band-general-business', 'cat-topic-work-and-business', 'cat-topic-communication'],
  travel: ['cat-topic-food-and-drink', 'cat-topic-homes-and-buildings', 'cat-topic-culture', 'cat-topic-people', 'cat-phrasal'],
  books: [],
}
const SET_CATEGORIES: Record<Purpose, readonly string[]> = {
  exam: ['eng_test'],
  work: ['business'],
  travel: [],
  books: [],
}
const SET_SUBCATEGORIES: Record<Purpose, readonly string[]> = {
  exam: ['level'],
  work: [],
  travel: [],
  books: ['companion', 'unlock', 'chapter', 'recycle'],
}

/** 이 단어장이 이 목적의 묶음인가 */
export function setMatches(purpose: Purpose, set: WordSetRow): boolean {
  return (
    (set.slug !== null && SET_SLUGS[purpose].includes(set.slug)) ||
    (set.category !== null && SET_CATEGORIES[purpose].includes(set.category)) ||
    (set.subcategory !== null && SET_SUBCATEGORIES[purpose].includes(set.subcategory))
  )
}

/** 목적의 단어장 묶음 — 이름 있는 것만, 낱말 수 많은 순(같으면 들어온 순서) */
export function setsForPurpose(purpose: Purpose, sets: readonly WordSetRow[], max = 6): WordSetRow[] {
  return sets
    .map((s, i) => ({ s, i }))
    .filter(({ s }) => setMatches(purpose, s) && (s.title ?? '').trim().length > 0)
    .sort((a, b) => (b.s.word_count ?? 0) - (a.s.word_count ?? 0) || a.i - b.i)
    .slice(0, max)
    .map(({ s }) => s)
}

/** 화면에 내려갈 서가 수의 상태 — 못 읽음(null)은 0 이 아니라 「모름」 */
export type CountState = { kind: 'count'; n: number } | { kind: 'empty' } | { kind: 'unknown' }

export function countState(n: number | null | undefined): CountState {
  if (n === null || n === undefined || !Number.isFinite(n)) return { kind: 'unknown' }
  return n > 0 ? { kind: 'count', n } : { kind: 'empty' }
}

/** 목적 하나가 지금 열려 있나 — 서가나 단어장 중 하나라도 실측으로 있으면 */
export function purposeReady(shelf: CountState, setCount: number): boolean {
  return shelf.kind === 'count' || setCount > 0
}

export function isPurpose(v: unknown): v is Purpose {
  return typeof v === 'string' && (PURPOSES as readonly string[]).includes(v)
}

/**
 * 처음 펼칠 목적 — 고르기 전 빈 화면을 두지 않는다(6막 결함 #8).
 * 주소의 ?purpose= 가 맞으면 그것, 아니면 열린(ready) 첫 목적, 하나도 없으면 첫 목적.
 */
export function initialPurpose(
  purposes: readonly { id: Purpose; ready: boolean }[],
  requested?: unknown,
): Purpose | null {
  if (isPurpose(requested) && purposes.some((p) => p.id === requested)) return requested
  return (purposes.find((p) => p.ready) ?? purposes[0])?.id ?? null
}
