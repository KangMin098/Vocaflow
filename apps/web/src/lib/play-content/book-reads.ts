// apps/web/src/lib/play-content/book-reads.ts
/**
 * 오늘의 책(PLAY_MOTTO_DESIGN §5.2·§8.3, PROGRESS R4) — 고르기(순수)와 읽기 기록 포트.
 * 코스 밖 별도 순서라 섬 1~2 코스 revision 을 건드리지 않는다.
 * 기록은 승인 ① 전까지 메모리 구현만 쓴다(표 play_book_reads 승인 뒤 같은 포트로 DB 구현).
 */
import { analyzeTextFit } from '@/lib/textfit/coverage'
import type { KidsWord } from '@/components/kids/contracts'
import { COVERAGE, GRADUATION, type BookMaterials, type BookQuestion, type MottoSkill } from './motto'

export type TodayBookMode = 'alone' | 'aloud'

export interface TodayBook {
  id: string
  title: string
  /** 섬(1~6) */
  level: number
  cover: string
  /** words: 그 쪽 글의 낱말 그림(코스 책 쪽과 같은 그림) — 배경 장면만으로는 「Bear」 쪽에 곰이 보이지 않는다. */
  pages: { image: string; imageAlt: string; text: string; audio: string; words?: KidsWord[] }[]
  questions: BookQuestion[]
  guardian?: BookMaterials['guardian']
}

/** 질문에 낸 첫 응답 — 다시 고른 것은 세지 않는다(§1 「스스로」). */
export interface QuestionFirstResponse { index: number; choice: string; correct: boolean }

export interface BookReadRecord {
  childId: string
  bookId: string
  /** 마지막 방식 — 한 번이라도 읽어 주기로 바꾸면 'aloud'(도움 받아 함). */
  mode: TodayBookMode
  questionFirstResponses: QuestionFirstResponse[]
  at: string
  /** 고를 때 잰 적합도(0~1) — 혼자 읽기 근거(98%) 판정에 쓴다. */
  coverage?: number
}

export interface BookReadsPort {
  record(entry: BookReadRecord): Promise<BookReadRecord>
  list(childId: string): Promise<BookReadRecord[]>
}

const ID = /^[a-zA-Z0-9:_-]{1,120}$/

export function createMemoryBookReads(): BookReadsPort {
  const rows: BookReadRecord[] = []
  return {
    async record(entry) {
      if (!ID.test(entry.childId) || !ID.test(entry.bookId) || (entry.mode !== 'alone' && entry.mode !== 'aloud') || !Number.isFinite(Date.parse(entry.at))) throw new Error('Invalid book read')
      if (entry.questionFirstResponses.length > GRADUATION.questions || entry.questionFirstResponses.some(r => !Number.isInteger(r.index) || r.index < 0 || r.index >= GRADUATION.questions)) throw new Error('Invalid question responses')
      if (new Set(entry.questionFirstResponses.map(r => r.index)).size !== entry.questionFirstResponses.length) throw new Error('Duplicate first response')
      const row: BookReadRecord = { ...entry, questionFirstResponses: entry.questionFirstResponses.map(r => ({ ...r })) }
      rows.push(row)
      return row
    },
    async list(childId) { return rows.filter(row => row.childId === childId).map(row => ({ ...row })) },
  }
}

/** 서버 한 프로세스 안에서만 사는 기본 구현(재시작하면 사라진다 — 승인 ① 전 임시). */
export const memoryBookReads = createMemoryBookReads()

/** 혼자 읽은 책(§1 read): 혼자 읽기로 끝까지 + 적합도 98% 이상 + 첫 응답 3개 중 2개 이상. */
export function isIndependentRead(record: BookReadRecord): boolean {
  return record.mode === 'alone' && (record.coverage ?? 0) >= COVERAGE.independent
    && record.questionFirstResponses.length >= GRADUATION.questions
    && record.questionFirstResponses.filter(r => r.correct).length >= GRADUATION.passQuestions
}

/** 보호자 네 칸(§7.4)의 「혼자 읽은 책」 근거 — 책 하나는 한 번만. */
export function bookReadMottoEvents(records: readonly BookReadRecord[]): { skill: MottoSkill; at: string }[] {
  const seen = new Set<string>()
  return [...records].sort((a, b) => a.at.localeCompare(b.at)).flatMap(record => {
    if (!isIndependentRead(record) || seen.has(`${record.childId}:${record.bookId}`)) return []
    seen.add(`${record.childId}:${record.bookId}`)
    return [{ skill: 'read' as const, at: record.at }]
  })
}

// ── 고르기 ──────────────────────────────────────────────────────────────────

/** 기능어는 아는 낱말로 본다(TextFit 과 같은 원칙 — the/a 를 미지어로 세지 않는다). */
const FUNCTION_WORDS = new Set(['a', 'an', 'the', 'and', 'or', 'but', 'is', 'am', 'are', 'was', 'were', 'i', 'you', 'he', 'she', 'it', 'we', 'they', 'my', 'your', 'his', 'her', 'its', 'our', 'their', 'to', 'of', 'in', 'on', 'at', 'for', 'with', 'this', 'that', 'can', 'do', 'does', 'not', 'no', 'yes', 'be', 'has', 'have'])

export function bookTokens(book: Pick<TodayBook, 'pages'>): { counts: Record<string, number>; totalTokens: number } {
  const counts: Record<string, number> = {}
  let totalTokens = 0
  for (const page of book.pages) for (const raw of page.text.toLowerCase().match(/[a-z']+/g) ?? []) {
    const word = raw.replace(/'s$/, '')
    totalTokens += 1
    if (!FUNCTION_WORDS.has(word)) counts[word] = (counts[word] ?? 0) + 1
  }
  return { counts, totalTokens }
}

/** 배운 낱말을 known 으로 넣은 TextFit 적합도. 복수형 -s 는 원형으로도 본다. */
export function bookCoverage(book: Pick<TodayBook, 'pages'>, learned: Iterable<string>, now: Date): number {
  const known = new Set([...learned].map(word => word.toLowerCase()))
  const { counts, totalTokens } = bookTokens(book)
  const familiarity = new Map<string, 'known' | 'unknown'>()
  for (const word of Object.keys(counts)) if (known.has(word) || (word.endsWith('s') && known.has(word.slice(0, -1)))) familiarity.set(word, 'known')
  return analyzeTextFit({ counts, totalTokens, userVLevel: null, familiarity, fsrs: new Map(), dictVLevel: new Map(), now }).coverage
}

export interface TodayBookPick {
  book: TodayBook
  coverage: number
  /** 기본 방식 — 맞는 책은 혼자 읽기, 기준 미달 책은 읽어 주기. */
  mode: TodayBookMode
  /** 혼자 읽기로 끝내면 「혼자 읽은 책」 근거가 될 수 있는가(98%). */
  independentEligible: boolean
  /** 이 섬에 맞는 처음 보는 책이 없다 → 어드민 부족 표시(§8.3). */
  levelShortage: boolean
}

/**
 * 읽지 않은 책 중 적합도 95% 이상에서 가장 높은 책(동률은 id 순). 없으면 가장 높은 책을 읽어 주기로 주고 부족 표시.
 * 읽지 않은 책이 하나도 없으면 null(부족 표시는 호출 쪽이 재고 패널로).
 */
export function pickTodayBook(books: readonly TodayBook[], input: { learnedWords: Iterable<string>; readBookIds: Iterable<string>; now: Date }): TodayBookPick | null {
  const read = new Set(input.readBookIds)
  const learned = [...input.learnedWords]
  const scored = books.filter(book => !read.has(book.id)).map(book => ({ book, coverage: bookCoverage(book, learned, input.now) }))
    .sort((a, b) => b.coverage - a.coverage || a.book.id.localeCompare(b.book.id))
  const best = scored[0]
  if (!best) return null
  const fits = best.coverage >= COVERAGE.today
  return { book: best.book, coverage: best.coverage, mode: fits ? 'alone' : 'aloud', independentEligible: fits && best.coverage >= COVERAGE.independent, levelShortage: !fits }
}
