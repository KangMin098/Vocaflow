// apps/web/src/components/kids/papercut/motion/stage/covers.ts
// 전환 셋의 모양(그리는 도구를 모른다) — k=1 이면 화면을 빈틈없이 덮는다. 시험이 그것을 지킨다.
//  page: 책을 들고 날 때 — 종이 한 장이 오른쪽에서 넘어와 왼쪽으로 넘어간다
//  roll: 하루의 디딤돌 사이 — 구슬이 구르며 길을 깔고, 다시 구르며 걷어 간다
//  fold: 홈과 나머지 사이 — 네 귀가 가운데로 접혔다 펴진다
export type CoverKind = 'page' | 'roll' | 'fold'
export type Poly = { points: number[]; tone: 0 | 1 | 2 | 3 }
export type Cover = { polys: Poly[]; ball?: { x: number; y: number; r: number; turn: number } }

/** phase cover: k 0→1 덮임 · open: k 0→1 걷힘 */
export function coverShape(kind: CoverKind, phase: 'cover' | 'open', k: number, w: number, h: number): Cover {
  if (kind === 'page') {
    const lift = Math.sin(Math.PI * k) * h * 0.09 // 넘어가는 동안 끝이 들려 커 보인다
    if (phase === 'cover') { const x = w * (1 - k), a = Math.min(w, x + w * 0.05 * (1 - k)); return { polys: [{ points: [w, 0, a, -lift * 0.6, a, h + lift * 0.6, w, h], tone: 1 }, { points: [w, -1, x - 1, -lift - 1, x - 1, h + lift + 1, w + 1, h + 1], tone: 0 }] } }
    const x = w * (1 - k); return { polys: [{ points: [-1, -1, x + 1, -lift - 1, x + 1, h + lift + 1, -1, h + 1], tone: 0 }] }
  }
  if (kind === 'roll') {
    const r = Math.min(h * 0.3, w * 0.22), x = -r + (w + 2 * r) * k, y = h * 0.52
    const points = phase === 'cover' ? [-1, -1, x, -1, x, h + 1, -1, h + 1] : [x, -1, w + 1, -1, w + 1, h + 1, x, h + 1]
    return { polys: [{ points, tone: 2 }], ball: { x, y, r, turn: (x + r) / r } }
  }
  const e = phase === 'cover' ? k : 1 - k, cx = w / 2, cy = h / 2, o = 3 // 끝이 가운데를 조금 넘어 겹친다
  return { polys: [
    { points: [-1, -1, w + 1, -1, cx, -1 + (cy + 1 + o) * e], tone: 0 }, { points: [-1, h + 1, w + 1, h + 1, cx, h + 1 - (cy + 1 + o) * e], tone: 1 },
    { points: [-1, -1, -1, h + 1, -1 + (cx + 1 + o) * e, cy], tone: 2 }, { points: [w + 1, -1, w + 1, h + 1, w + 1 - (cx + 1 + o) * e, cy], tone: 3 },
  ] }
}
/** 점이 다각형 안인가(시험용) */
export function inside(p: readonly number[], x: number, y: number): boolean {
  let c = false
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > y !== p[j + 1] > y && x < ((p[j] - p[i]) * (y - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) c = !c
  return c
}
