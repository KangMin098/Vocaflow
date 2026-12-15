// apps/web/src/lib/practice/facet-order.ts
// 연습 고르기의 「다른 쪽」 카드 순서 — 실제 통과율이 낮은 면부터, 안 해 본 면은 그 뒤, 같으면 원래 순서.
// 고정 순서로 다섯 장을 같은 무게로 늘어놓으면 다음에 무엇을 할지 학습자가 다시 판단해야 했다.

export interface FacetProgress {
  passed: number
  tried: number
}

export function orderFacetsByNeed<F extends string>(
  facets: readonly F[],
  progressOf: (f: F) => FacetProgress | null,
): F[] {
  const rank = (f: F): number => {
    const p = progressOf(f)
    if (!p || p.tried <= 0) return 2 // 안 해 봄 — 측정된 약점 뒤
    return p.passed / p.tried
  }
  return facets
    .map((f, i) => ({ f, i, r: rank(f) }))
    .sort((a, b) => a.r - b.r || a.i - b.i)
    .map((x) => x.f)
}
