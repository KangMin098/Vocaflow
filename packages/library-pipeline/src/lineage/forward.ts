// packages/library-pipeline/src/lineage/forward.ts
//
// 계보 전방 기록(R0 Cycle 5 · C1-01 · 사용자 결정 2026-11-12).
//
// 과거 행은 세트 `source_run_id` · 도서 `source_fetched_at` 을 남기지 않아 백필로 도출할 수 없었다
// (docs/final/review/lineage-underivable-markers-20261112.sql 이 「도출 불가」로 표식한다).
// 앞으로 만드는 행은 쓰는 순간 기록한다:
//   · 단어 세트: VCB run 은 `source_run_id`, 그 밖의 생산자(도서·지문 RPC · 컴포저 · 스크립트)는
//     `curation_query.lineage.run_ref` — 어느 실행이 이 세트를 만들었는지의 참조.
//   · 도서: `source_fetched_at` = 원문을 실제로 가져온 시각(RawBook.fetched_at).
//
// DB 쪽 강제는 마이그레이션 `*_lineage_forward_required.sql` 의 트리거가 같은 규칙으로 한다
// (공개 전환 시점에만 검사 — 기존 공개 행은 건드리지 않는다). 아래 술어는 그 트리거와 같은 정의다.

export const LINEAGE_UNDERIVABLE = 'underivable' as const

export interface WordSetRunLineage {
  run_ref: string
  producer: string
  recorded_at: string
}

function toIso(value: Date | string, label: string): string {
  const d = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(d.getTime())) throw new Error(`${label}: 유효한 시각이 아니다 (${String(value)})`)
  return d.toISOString()
}

/** 세트를 만든 실행의 참조. 빈 값으로는 만들지 않는다 — 빈 참조는 기록이 없는 것과 같다. */
export function wordSetRunLineage(input: {
  producer: string
  runRef: string
  recordedAt: Date | string
}): WordSetRunLineage {
  const producer = input.producer.trim()
  const runRef = input.runRef.trim()
  if (!producer) throw new Error('wordSetRunLineage: producer 가 비어 있다')
  if (!runRef) throw new Error('wordSetRunLineage: runRef 가 비어 있다')
  return { run_ref: runRef, producer, recorded_at: toIso(input.recordedAt, 'wordSetRunLineage.recordedAt') }
}

/** curation_query 에 lineage 를 더한다. 기존 lineage 의 다른 키(백필·도출 불가 표식)는 보존한다. */
export function withRunLineage<T extends Record<string, unknown>>(
  curationQuery: T,
  lineage: WordSetRunLineage,
): T & { lineage: Record<string, unknown> } {
  const prev = curationQuery.lineage
  const base = prev && typeof prev === 'object' && !Array.isArray(prev) ? (prev as Record<string, unknown>) : {}
  return { ...curationQuery, lineage: { ...base, ...lineage } }
}

/** 원문 수집 시각 → `library_books.source_fetched_at`. 없거나 깨진 값이면 쓰지 않고 던진다. */
export function bookSourceFetchedAt(raw: { fetched_at?: Date | string | null }): string {
  if (raw.fetched_at == null) throw new Error('bookSourceFetchedAt: fetched_at 이 없다 — 수집 시각 없이 기록하지 않는다')
  return toIso(raw.fetched_at, 'bookSourceFetchedAt')
}

type Json = Record<string, unknown> | null | undefined

function lineageOf(obj: Json): Record<string, unknown> {
  const l = obj?.lineage
  return l && typeof l === 'object' && !Array.isArray(l) ? (l as Record<string, unknown>) : {}
}

/** DB 트리거 `shared_word_sets_lineage_forward_required` 와 같은 정의. */
export function wordSetHasRunReference(row: { source_run_id?: number | null; curation_query?: Json }): boolean {
  if (row.source_run_id != null) return true
  const l = lineageOf(row.curation_query)
  if (typeof l.run_ref === 'string' && l.run_ref.trim() !== '') return true
  return l.source_run_id_status === LINEAGE_UNDERIVABLE
}

/** DB 트리거 `library_books_lineage_forward_required` 와 같은 정의. */
export function bookHasFetchLineage(row: { source_fetched_at?: string | null; curation_metadata?: Json }): boolean {
  if (row.source_fetched_at != null) return true
  return lineageOf(row.curation_metadata).source_fetched_at_status === LINEAGE_UNDERIVABLE
}
