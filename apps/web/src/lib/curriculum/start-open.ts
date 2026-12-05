// apps/web/src/lib/curriculum/start-open.ts
// `/start` 결과의 「이 칸에서 지금 열린 것」 — 칸별 발행 실측(`curriculum_supply`)에서 만든다.
// 그 칸에 발행 자료가 0이면(예: V0 — 낮은 칸 글 30편은 readable_from_v 1~2) 「준비 중」 막다른 말 대신
// 바로 위에서 처음으로 자료가 있는 칸의 수를 「V1 글」처럼 칸을 밝혀 보인다(6막 1차 결함 #4).
// 공급을 못 읽었으면 null(「집계 준비 중」), 위 칸 어디에도 없으면 빈 목록(「준비 중」) 그대로다.

export interface OpenItem {
  label: string
  count: number
}

export interface RungOpenInput {
  level: number
  /** 그 칸 발행 수(자산별 라벨·수) — 공급을 못 읽었으면 null */
  items: OpenItem[] | null
}

const top3 = (items: OpenItem[]): OpenItem[] =>
  items
    .filter((x) => x.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 3)

export function openForRungs(rungs: readonly RungOpenInput[]): Map<number, OpenItem[] | null> {
  const sorted = [...rungs].sort((a, b) => a.level - b.level)
  const out = new Map<number, OpenItem[] | null>()
  sorted.forEach((r, i) => {
    if (r.items === null) {
      out.set(r.level, null)
      return
    }
    const own = top3(r.items)
    if (own.length > 0) {
      out.set(r.level, own)
      return
    }
    for (const up of sorted.slice(i + 1)) {
      if (up.items === null) break
      const near = top3(up.items)
      if (near.length > 0) {
        out.set(
          r.level,
          near.map((x) => ({ label: `V${up.level} ${x.label}`, count: x.count })),
        )
        return
      }
    }
    out.set(r.level, [])
  })
  return out
}
