// apps/web/src/lib/curriculum/reading-lines.ts
// 낮은 구간(미취학·초등)의 「두 가지 읽기」 두 줄 — 순수 함수. DB·시계를 읽지 않는다.
//
// 지시함 「판정 — 적용 · 낮은 칸 다시 쓰기 · O5 (18:55)」 4:
//   혼자 읽는 글·책 n            — readable_from_v(readAloneLabel 의 칸)가 이 구간 칸 안인 발행 책 + 글
//   함께 읽는 그림책 n · 새 낱말 m개 — read_along_from_v(readAlongLabel 의 칸)가 이 구간 칸 안인 발행 도서,
//                                 m 은 new_words_at_read_along 의 **중앙값**
// 정의는 lib/library/readable-level.ts 가 정본이다. 숫자는 실측만 — 모르면 「집계 준비 중」(0 으로 접지 않는다, I5).

import type { AudienceBand } from '@/lib/learner/audience'

import type { ReadAlongStats } from './load'

export const UNKNOWN = '집계 준비 중'

/** 두 줄이 나가는 구간 — 함께 읽는 칸은 그림책에만 채워진다 */
export function wantsReadingLines(band: AudienceBand | null | undefined): boolean {
  return band === 'preschool' || band === 'elementary'
}

export interface ReadingLine {
  label: string
  /** null 이면 「집계 준비 중」 */
  value: string | null
}

function fmt(n: number): string {
  return n.toLocaleString('ko-KR')
}

export function readingLines(alone: { book: number | null; article: number | null } | null, along: ReadAlongStats | null): [ReadingLine, ReadingLine] {
  const aloneN = alone && alone.book !== null && alone.article !== null ? alone.book + alone.article : null
  const alongValue =
    along === null
      ? null
      : along.newWordsMedian !== null && along.count > 0
        ? `${fmt(along.count)} · 새 낱말 ${fmt(along.newWordsMedian)}개`
        : fmt(along.count)
  return [
    { label: '혼자 읽는 글·책', value: aloneN === null ? null : fmt(aloneN) },
    { label: '함께 읽는 그림책', value: alongValue },
  ]
}

/**
 * 학습자 도서 서재(/library/books) 머리 두 줄 — DB 집계가 아니라 **진열된 책**을 센 값으로 만든다
 * (6막 2차 N2: 「혼자 읽는 글·책 43」 옆에 「전체 도서 1」이 서던 불일치). 글은 이 화면에 없으므로 「책」만.
 */
export function shelfReadingLines(c: { alone: number; along: number; alongNewWordsMedian: number | null }): [ReadingLine, ReadingLine] {
  const [, alongLine] = readingLines({ book: c.alone, article: 0 }, { count: c.along, newWordsMedian: c.alongNewWordsMedian })
  return [{ label: '혼자 읽는 책', value: fmt(c.alone) }, alongLine]
}

/** 화면 한 줄 문자열(테스트·aria 용) */
export function readingLineText(line: ReadingLine): string {
  return `${line.label} ${line.value ?? UNKNOWN}`
}
