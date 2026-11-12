// apps/web/src/lib/library/withdrawn.ts
//
// 회수된 자료(WP-A) — 학습자가 쓰던 도서·단어장이 발행 해제되면 RLS 가 원본 행을 숨긴다
// (library_books: status='published' AND copyright_safe_in_kr · shared_word_sets: is_published + 도서 발행).
// 그래서 학습자 쪽에서는 「원본 제목·상태를 읽을 수 없음」이 회수의 유일한 신호다.
//
// 규칙
// - 조회 오류(error)는 회수가 아니다 — 호출부가 「확인하지 못함」으로 그린다.
// - 오류 없이 내 행(texts · 구독)은 있는데 원본 임베드가 null 이면 회수됨.
// - 회수된 도서의 이름·진도는 학습자 자신의 texts 행에서만 만든다(원본 제목은 읽을 수 없다).
// - 순수 함수만 둔다(시계 · 네트워크 없음).

export const WITHDRAWN_LABEL = '회수됨'

/** 원본 임베드가 보이면 live, 보이지 않으면 withdrawn. 오류 판정은 호출부 몫이다. */
export function classifyEmbed<T>(embed: T | null | undefined): 'live' | 'withdrawn' {
  return embed ? 'live' : 'withdrawn'
}

export interface OwnChapterRow {
  id?: string | null
  title?: string | null
  chapter_idx: number | null
  status: string | null
  updated_at?: string | null
  cefr_level?: string | null
}

export interface WithdrawnBookSummary {
  bookId: string
  /** 학습자 texts.title 에서 「— Chapter N」 꼬리를 뗀 이름. 없으면 '이름을 확인할 수 없는 책' */
  displayTitle: string
  enrolledChapters: number
  completedChapters: number
  inProgressChapters: number
  lastStudiedAt: string | null
  /** 학습자 행의 수준(유사 수준 추천 기준) — 가장 흔한 값 */
  cefrLevel: string | null
}

const CHAPTER_SUFFIX = /\s*[—–-]\s*chapter\s+\d+\s*$/i

export function bookTitleFromChapterTitle(title: string | null | undefined): string | null {
  const t = (title ?? '').replace(CHAPTER_SUFFIX, '').trim()
  return t.length > 0 ? t : null
}

const DONE = new Set(['completed', 'done', 'mastered', 'read'])
const IN_PROGRESS = new Set(['in_progress', 'extracted', 'reading'])

/** 학습자 자신의 챕터 행으로 회수된 책 요약을 만든다. 행이 없으면 null(등록하지 않은 책). */
export function summarizeWithdrawnBook(
  bookId: string,
  rows: readonly OwnChapterRow[],
  isDone: (status: string) => boolean = (s) => DONE.has(s),
): WithdrawnBookSummary | null {
  if (rows.length === 0) return null
  let completed = 0
  let inProgress = 0
  let last: string | null = null
  const titleCount = new Map<string, number>()
  const levelCount = new Map<string, number>()
  for (const r of rows) {
    const st = r.status ?? ''
    if (isDone(st)) completed += 1
    else if (IN_PROGRESS.has(st)) inProgress += 1
    if (r.updated_at && (!last || r.updated_at > last)) last = r.updated_at
    const t = bookTitleFromChapterTitle(r.title)
    if (t) titleCount.set(t, (titleCount.get(t) ?? 0) + 1)
    if (r.cefr_level) levelCount.set(r.cefr_level, (levelCount.get(r.cefr_level) ?? 0) + 1)
  }
  return {
    bookId,
    displayTitle: mostCommon(titleCount) ?? '이름을 확인할 수 없는 책',
    enrolledChapters: rows.length,
    completedChapters: completed,
    inProgressChapters: inProgress,
    lastStudiedAt: last,
    cefrLevel: mostCommon(levelCount),
  }
}

function mostCommon(m: Map<string, number>): string | null {
  let best: string | null = null
  let n = 0
  for (const [k, v] of m) {
    if (v > n) {
      best = k
      n = v
    }
  }
  return best
}

/** 구독 행을 원본이 보이는 것과 회수된 것으로 나눈다. 임베드 키 이름은 호출부가 고른다. */
export function partitionByEmbed<R, E>(
  rows: readonly R[],
  pick: (row: R) => E | null | undefined,
): { live: Array<{ row: R; embed: E }>; withdrawn: R[] } {
  const live: Array<{ row: R; embed: E }> = []
  const withdrawn: R[] = []
  for (const row of rows) {
    const e = pick(row)
    if (e) live.push({ row, embed: e })
    else withdrawn.push(row)
  }
  return { live, withdrawn }
}
