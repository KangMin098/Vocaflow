// apps/web/src/lib/textbook/video-bundle-series.ts
//
// 영상 번들(`scripts/video-source.mts`)에 실을 시리즈를 고른다.
//
// 「낸 권」은 조판 기록(`textbook_volume_renders.series`)에서 읽는다 — 상수(`SeriesDef.status`)가
// 아니다(DD-76). 2026-12-05 학교급 브랜드 28 시리즈가 카탈로그에 들어오면서, 한 권도 안 찍은
// 시리즈가 `draft` 로 광고 번들에 실리게 됐다(REVIEW-3 5). 낸 권이 없는 시리즈는 **뺀다.**

/** 조판 기록 행 → 낸 권이 있는 시리즈 id. 옛 행(series 없음)은 독해다. */
export function shippedSeriesOf(rows: ReadonlyArray<{ series: string | null }>): Set<string> {
  return new Set(rows.map((r) => r.series ?? 'reading'))
}

/** 낸 권이 하나라도 있는 시리즈만, 카탈로그 순서 그대로. */
export function bundleSeries<T extends { id: string }>(
  catalog: readonly T[],
  shipped: ReadonlySet<string>,
): T[] {
  return catalog.filter((s) => shipped.has(s.id))
}
