// apps/web/src/components/csat/goal/scene/types.ts
// 장면 자료 — JSON 으로 그대로 넘길 수 있는 꼴(화면 · 영상 inputProps 공용). 시간 · 판정 · 점수 계산 없음.

export interface SceneSheet {
  /** '1차' · '2차' — 회차 순서 이름표 */
  label: string
  date: string
  /** 문항 하나 = 표시 하나. true = 맞음 */
  marks: boolean[]
}

export interface SceneLesson { unitNo: number; lessonNo: number; items: number; today: boolean; done: boolean }

export interface SceneBook {
  /** 짧은 이름표(예: 주제 · 요지 2주) */
  label: string
  /** 정확히 맞춘 교재 · 비슷한 교재(이웃 난도) · 다 마침 — cellBookOf 그대로 */
  kind: 'book' | 'neighbor' | 'done'
  lessons: SceneLesson[]
}

export interface SceneCell {
  id: string
  name: string
  correct: number
  n: number
  sheets: SceneSheet[]
  book: SceneBook | null
  /** 도달을 확인할 때 꼭 보는 자리(필수) — 길 위 표식 */
  gate?: boolean
}

export interface GuideSceneData {
  score: number | null
  grade: number | null
  targetGrade: number | null
  /** 필수 능력 칸 — 안정 칸 먼저, 그다음 남은 칸(먼저 볼 순서). */
  road: { id: string; stable: boolean }[]
  /** 남은 칸 — 먼저 볼 순서 */
  missing: SceneCell[]
  /** 「먼저」 이름표가 붙는 칸 */
  firstId: string | null
}
