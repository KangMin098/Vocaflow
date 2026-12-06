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
  /** 걸음 — 이 자리에 놓인 교재의 마친 꼭지 / 꼭지 수. 교재가 없으면 null(걸음 줄을 그리지 않는다). 자리 상태와 무관 */
  steps?: { done: number; total: number } | null
  /** 문항이 모자라 아직 정해지지 않은 자리 — 다 맞았지만 안정 문항 수 전이면 더 볼 문항 수(N). 0/0 은 'none'. 아니면 0 */
  short?: number | 'none'
  /** 닫힌 줄의 「지금」 값(가장 최근 회차 맞힌 수/문항 수) — 있으면 줄 끝 합계 자리에 「지금 1/8」 로 그린다(검수 첫화면 ③). 없으면 합계 */
  now?: string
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
