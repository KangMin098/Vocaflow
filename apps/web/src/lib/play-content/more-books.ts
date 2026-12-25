// apps/web/src/lib/play-content/more-books.ts
/**
 * 한 권 더(PLAY_METHOD_ALIGNMENT_DESIGN §3.3) — 오늘의 책을 마친 뒤 보여 줄 표지 셋(순수 함수).
 * - 읽지 않은 책 가운데 쉬운 책만: 섬 3 이상은 아는 낱말 98%(COVERAGE.independent) 이상, 섬 1~2 는 오늘의 책과 같은 「그림으로 이해되는 책」(읽어 주기).
 * - 섬 1~3(구간 가·나)은 아이와 같은 구간의 책만. 섬 1~2 읽어 주기도 오늘의 책과 같은 바닥(readAloudChoice — 80% 미만 없음, 80~95%는 미리 만나기 셋 이하)을 지난 책만(5차 §1).
 * - 같은 묶음(꾸러미 series — 계약 판 8 §22, 두 AI 일치 id)의 다음 차례 책을 먼저. series 가 없으면 같은 글쓴이·같은 단계로 대신한다.
 * - 책갈피를 꽂아 둔 책(어제 예산이 다 되어 멈춘 책)은 맨 앞.
 * - 더 읽은 책의 질문은 하나(moreQuestionCount). 금화·별은 여기서 다루지 않는다(권수에 비례하지 않음).
 */
import { COVERAGE } from './motto'
import { bookCoverage, defaultModeForIsland, type TodayBook, type TodayBookPick } from './book-reads'
import { readAloudChoice } from './read-aloud-fit'
import { bookListenRead } from './listen-read'
import { LISTEN_READ_MIN_ISLAND } from '@/lib/play-factory/read-aloud-words'
import { stageOf } from './stages'

export const MORE_BOOK_COUNT = 3
/** 더 읽은 책에는 내용 질문을 하나만 묻는다. */
export const MORE_QUESTION_COUNT = 1

export interface MoreBooksInput {
  learnedWords: Iterable<string>
  readBookIds: Iterable<string>
  /** 방금 마친 책 — 묶음·글쓴이·단계 기준 */
  after: Pick<TodayBook, 'id' | 'level' | 'author' | 'series'> | null
  now: Date
  /** 아이의 섬(1~6). 없으면 3 이상으로 본다. */
  island?: number
  /** 책갈피를 꽂아 둔 책 id */
  bookmarkId?: string | null
  count?: number
}

const same = (a: string | null | undefined, b: string | null | undefined) => !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase()

/** 고르는 순서의 무리: 0 책갈피 · 1 같은 묶음(또는 묶음이 없을 때 같은 글쓴이·같은 단계) · 2 같은 단계 · 3 나머지. */
export function moreBookRank(book: Pick<TodayBook, 'id' | 'level' | 'author' | 'series'>, after: MoreBooksInput['after'], bookmarkId?: string | null): number {
  if (bookmarkId && book.id === bookmarkId) return 0
  if (after) {
    if (after.series ? book.series?.id === after.series.id : same(book.author, after.author) && book.level === after.level) return 1
    if (book.level === after.level) return 2
  }
  return 3
}

/**
 * 같은 묶음 안의 차례 — 방금 마친 책 바로 뒤 차례부터 오름차순, 앞 차례는 그 뒤(가까운 것부터). 같은 묶음이 아니면 맨 뒤(0 순위 무리 안에서만 쓴다).
 */
export function seriesStep(book: Pick<TodayBook, 'series'>, after: MoreBooksInput['after']): number {
  const a = after?.series, b = book.series
  if (!a || !b || a.id !== b.id) return Number.MAX_SAFE_INTEGER
  return b.order > a.order ? b.order - a.order : 10000 + (a.order - b.order)
}

export function pickMoreBooks(books: readonly TodayBook[], input: MoreBooksInput): TodayBookPick[] {
  const read = new Set(input.readBookIds)
  if (input.after) read.add(input.after.id)
  const learned = [...input.learnedWords]
  const picture = input.island !== undefined && input.island <= 2
  const stage = input.island !== undefined && input.island <= 3 ? stageOf(input.island) : null
  // 계약 판 14 · 20차 N4: 섬 4+ 한 권 더는 혼자 읽을 수 있는 책(solo)만 — 판정은 오늘의 책과 같은 listenReadChoice.
  const listenRead = input.island !== undefined && input.island >= LISTEN_READ_MIN_ISLAND
  const ownStage = listenRead ? stageOf(input.island!) : null
  const scored = books.filter(book => !read.has(book.id)).flatMap(book => {
    if (listenRead) {
      if (stageOf(book.level) !== ownStage) return []
      const choice = bookListenRead(book, learned, input.island!)
      return choice.mode === 'solo' && choice.ratio !== null ? [{ book, coverage: choice.ratio, rank: moreBookRank(book, input.after, input.bookmarkId) }] : []
    }
    if (stage && stageOf(book.level) !== stage) return []
    if (picture && !(book.pictureLed && book.level <= 2 && readAloudChoice(book.pages, learned, book.premeet ?? [], book.names ?? []).eligible)) return []
    const coverage = bookCoverage(book, learned, input.now, book.names)
    if (!picture && coverage < COVERAGE.independent) return []
    return [{ book, coverage, rank: moreBookRank(book, input.after, input.bookmarkId) }]
  })
  scored.sort((a, b) => a.rank - b.rank || (a.rank === 1 ? seriesStep(a.book, input.after) - seriesStep(b.book, input.after) : 0) || b.coverage - a.coverage || a.book.level - b.book.level || a.book.id.localeCompare(b.book.id))
  return scored.slice(0, Math.max(0, input.count ?? MORE_BOOK_COUNT)).map(({ book, coverage }) => {
    if (listenRead) return { book, coverage, mode: 'alone' as const, reading: 'solo' as const, independentEligible: input.island! >= 5, levelShortage: false }
    const mode = picture ? 'aloud' : defaultModeForIsland(book.level)
    return { book, coverage, mode, independentEligible: mode === 'alone' && coverage >= COVERAGE.independent, levelShortage: false }
  })
}
