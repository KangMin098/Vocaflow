// apps/web/src/lib/articles/canonical-text.ts
//
// 같은 학습자 · 같은 기사 마커(`article:<id>`)의 texts 행이 둘 이상일 때 **정본 하나**를 고르는 규칙.
// start-learning 의 SELECT→INSERT 는 DB UNIQUE 제약 없이 동시 호출(두 탭)에서 중복 행을 남길 수 있다.
// 행은 지우지 않는다(삭제 금지) — 모든 조회가 같은 행(가장 오래된 created_at, 같으면 id 사전순)을 고르게 해 진도가 갈라지지 않게 한다.
// 서버 조회(start-learning · article-practice-actions · set-membership-query)는 `order('created_at').limit(1)` 로 같은 규칙을 쓴다.

export type MarkerRow = { id: string; created_at?: string | null }

/** created_at 오름차순 → id 사전순. created_at 이 없으면 뒤로. */
export function compareCanonical(a: MarkerRow, b: MarkerRow): number {
  const at = a.created_at ?? '\uffff'
  const bt = b.created_at ?? '\uffff'
  if (at !== bt) return at < bt ? -1 : 1
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0
}

export function pickCanonical<T extends MarkerRow>(rows: readonly T[]): T | null {
  if (!rows.length) return null
  return [...rows].sort(compareCanonical)[0]
}

/**
 * 목록에서 같은 마커 키의 중복 행을 정본 하나만 남긴다(순서는 원래대로 유지).
 * keyOf 가 null 을 주는 행(기사 마커 없음)은 그대로 둔다.
 */
export function dedupeByMarker<T extends MarkerRow>(rows: readonly T[], keyOf: (r: T) => string | null): T[] {
  const best = new Map<string, T>()
  for (const r of rows) {
    const k = keyOf(r)
    if (!k) continue
    const cur = best.get(k)
    if (!cur || compareCanonical(r, cur) < 0) best.set(k, r)
  }
  return rows.filter((r) => {
    const k = keyOf(r)
    return !k || best.get(k) === r
  })
}
