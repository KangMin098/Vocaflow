// apps/web/src/lib/curriculum/start-open.ts
// `/start` 결과의 「이 칸에서 지금 열린 것」 — 칸별 발행 실측(`curriculum_supply`)에서 만든다.
// 그 칸에 발행 자료가 0이면(예: V0 — 낮은 칸 글 30편은 readable_from_v 1~2) 「준비 중」 막다른 말 대신
// 바로 위에서 처음으로 자료가 있는 칸의 수를 「V1 글」처럼 칸을 밝혀 보인다(6막 1차 결함 #4).
// 공급을 못 읽었으면 null(「집계 준비 중」), 위 칸 어디에도 없으면 빈 목록(「준비 중」) 그대로다.

export interface OpenItem {
  label: string
  count: number
  /** 위 칸에서 빌려 온 항목이면 그 칸 — 머리말이 「이 칸」이라고 하지 않게 한다(6막 2차 N4) */
  fromLevel?: number
}

/**
 * 결과 머리말 — 그 칸 자료면 「이 칸에서 지금 열린 것」, 위 칸에서 빌려 왔으면
 * 「V0에는 아직 없어 — 바로 위 V1에서 열린 것」처럼 다른 칸임을 밝힌다(6막 2차 N4).
 */
export function openHeading(level: number | null, items: readonly OpenItem[] | null): string {
  const borrowed = items?.find((x) => typeof x.fromLevel === 'number')?.fromLevel
  if (typeof borrowed === 'number' && level !== null && borrowed !== level) {
    return `V${level}에는 아직 없어요 — 바로 위 V${borrowed}에서 열린 것`
  }
  return '이 칸에서 지금 열린 것'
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
    // 그 칸 하나의 수임을 라벨에 박는다 — 「V4 칸 짧은 글 38」(6막 3차 #13, 구문독해의 「V1~V4 누적」과 구별)
    const own = top3(r.items).map((x) => ({ ...x, label: `V${r.level} 칸 ${x.label}` }))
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
          near.map((x) => ({ label: `V${up.level} ${x.label}`, count: x.count, fromLevel: up.level })),
        )
        return
      }
    }
    out.set(r.level, [])
  })
  return out
}

/**
 * 숫자의 범위를 밝히는 한 줄(6막 2차 #13) — /start 의 수는 **그 칸 하나**의 발행 수이고,
 * 구문독해 출처 줄(「V4까지(V1~V4) 읽히는 발행 글」)은 누적이다. 둘이 나란히 보여도 다른 정의임이 보이게 한다.
 * 보일 항목이 없으면 null.
 */
export function openScopeNote(level: number | null, items: readonly OpenItem[] | null): string | null {
  if (level === null || !items || items.length === 0) return null
  const from = items.find((x) => typeof x.fromLevel === 'number')?.fromLevel ?? level
  return `V${from} 칸 하나에서 읽히는 수예요 — 아래 칸 자료는 세지 않았어요`
}
