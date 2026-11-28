// apps/web/src/components/csat/goal/flow/types.ts
// 「길」 흐름 장면의 자료 — 모두 v5 엔진 결과에서 옮겨 온 값. 점수 · 판정 · 숙달을 여기서 만들지 않는다.

export interface FlowCell {
  id: string
  name: string
  /** v5 판정 안정 여부 */
  stable: boolean
}

export interface FlowPoint {
  /** 응답지 순서(0부터) */
  sheet: number
  /** 그 응답지 안의 문항 순서(0부터) */
  item: number
  /** cells 의 칸 번호 · 필수 능력이 아닌 문항은 -1 */
  cell: number
  ok: boolean
}

export interface FlowLesson { unitNo: number; lessonNo: number; today: boolean }

export interface FlowData {
  score: number | null
  grade: number | null
  targetGrade: number | null
  /** 응답지 이름표('1회' · '2회' …) — 오래된 것부터 */
  sheets: string[]
  /** 필수 능력 칸 — 엔진 순서 그대로 */
  cells: FlowCell[]
  points: FlowPoint[]
  /** 먼저 볼 칸(cells 번호) */
  first: number
  /** 그 칸에 이어진 교재 — 없으면 null(교재 준비 중) */
  book: { label: string; lessons: FlowLesson[] } | null
}
