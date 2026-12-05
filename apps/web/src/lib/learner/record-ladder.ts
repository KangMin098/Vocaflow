// apps/web/src/lib/learner/record-ladder.ts
// 기록(4막 M) — 열두 칸 사다리 위에 지나온 칸과 그 날짜, 읽은 책·글 수를 모으는 순수 함수.
// DB·시계를 읽지 않는다. 날짜는 `level_events.created_at` 에 있는 것만 쓴다 — 없으면 null(꾸미지 않는다).

import { MAX_LEVEL, passedLevels, RUNG_LEVELS } from '@/lib/curriculum/bands'

/** skipped = 현재 칸 아래인데 지나온 기록이 없는 칸(배치 진단으로 건너뜀) */
export type RungState = 'passed' | 'skipped' | 'current' | 'ahead'

export interface RecordLevelEvent {
  from_level: number | null
  to_level: number | null
  created_at: string | null
}

export interface RecordRung {
  level: number
  state: RungState
  /** 그 칸에 처음 도착한 날(YYYY-MM-DD, KST) — 기록이 없으면 null */
  reachedOn: string | null
}

const KST_OFFSET_MS = 9 * 60 * 60 * 1000

function kstDay(iso: string | null): string | null {
  if (!iso) return null
  const t = Date.parse(iso)
  if (!Number.isFinite(t)) return null
  return new Date(t + KST_OFFSET_MS).toISOString().slice(0, 10)
}

/**
 * 열두 칸 — 현재 칸(진단된 경우만), 지나온 칸(`passedLevels` 와 같은 규칙), 그 위는 ahead.
 * 미진단(current=null)이면 전부 ahead 이고 날짜도 없다.
 */
export function buildRecordLadder(
  current: number | null,
  events: readonly RecordLevelEvent[] | null,
): RecordRung[] {
  const cur = current === null || !Number.isFinite(current) ? null : Math.max(0, Math.min(MAX_LEVEL, Math.trunc(current)))
  const passed = new Set(passedLevels(cur, events))
  const firstDay = new Map<number, string>()
  for (const e of events ?? []) {
    const lv = e.to_level
    const day = kstDay(e.created_at)
    if (typeof lv !== 'number' || !day) continue
    const prev = firstDay.get(lv)
    if (!prev || day < prev) firstDay.set(lv, day)
  }
  return RUNG_LEVELS.map((level) => {
    const state: RungState = cur === null ? 'ahead' : level === cur ? 'current' : passed.has(level) ? 'passed' : level < cur ? 'skipped' : 'ahead'
    return { level, state, reachedOn: state === 'ahead' || state === 'skipped' ? null : firstDay.get(level) ?? null }
  })
}

/** 읽기 시작한 책 수 — 내 `texts` 중 도서 챕터(library_book_id)로 진도가 0보다 큰 것의 서로 다른 책 수 */
export function countBooksRead(
  rows: readonly { library_book_id: string | null; progress_percent: number | null }[],
): number {
  const ids = new Set<string>()
  for (const r of rows) {
    if (r.library_book_id && typeof r.progress_percent === 'number' && r.progress_percent > 0) ids.add(r.library_book_id)
  }
  return ids.size
}

/** 문제까지 푼 글 수 — 내 연습 영수증(article_practice_receipt)의 서로 다른 글 수 */
export function countArticlesRead(rows: readonly { article_id: string | null }[]): number {
  const ids = new Set<string>()
  for (const r of rows) if (r.article_id) ids.add(r.article_id)
  return ids.size
}
