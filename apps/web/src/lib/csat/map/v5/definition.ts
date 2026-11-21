// apps/web/src/lib/csat/map/v5/definition.ts
//
// 학습지도 뼈대 v5 정본(`docs/csat-learner/v5/codebook.md` · v5-canon-1.13)의 1층 정의 — 과제 12 × 난도 단계 D1~D4 · 등급별 필요 수준표.
// 순수 자료. DB · 시계 · 환경을 읽지 않는다. 필요 수준표는 docs 의 grade-requirements-v2.json 사본(requirements.data.json — 테스트가 같은지 확인한다).
// 경계 · 창 · 문턱은 전부 「다시 맞출 것」(정본 §4)이다 — 여기 상수 한 곳에서만 바꾼다.

import requirementsData from './requirements.data.json'
import hakData from './requirements.hak.data.json'
import hakTypeMeanData from './type-mean.hak.data.json'

export const CANON_REV = 'v5-canon-1.15' as const

/** L0 = 학력평가 듣기(과제 구분 없는 한 덩어리) — 학력평가 기준에서만 칸이 된다. 평가원 듣기 3과제(L1 · L2 · L3)와 섞지 않는다 */
export type TaskId = 'R5' | 'E2' | 'R1' | 'R6' | 'R3' | 'R2' | 'V2' | 'S2' | 'R4' | 'L1' | 'L2' | 'L3' | 'L0'
export type Level = 1 | 2 | 3 | 4
/** 칸 = 과제 × 난도 단계 — `R4-D3` */
export type CellId = `${TaskId}-D${Level}`
export type Section = 'reading' | 'listening'

export interface TaskDef {
  id: TaskId
  section: Section
  name: string
  canDo: string
  /** 평가원 회당 배점(독해는 실측 평균 · 듣기는 37점을 문항 수로 나눈 어림값) — 채울 칸의 순서에만 쓴다 */
  pointsPerExam: number
}

export const TASKS: readonly TaskDef[] = [
  { id: 'R5', section: 'reading', name: '상황 · 의도', canDo: '글쓴이 · 인물의 목적 · 심경을 상황 단서로 판단한다', pointsPerExam: 3.8 },
  { id: 'E2', section: 'reading', name: '선지-본문 대응', canDo: '선지 진술 · 자료 수치를 본문 세부와 대조한다', pointsPerExam: 9.9 },
  { id: 'R1', section: 'reading', name: '지시 추적', canDo: '대명사 · 지칭이 누구/무엇인지 추적한다', pointsPerExam: 2.4 },
  { id: 'R6', section: 'reading', name: '흐름 이탈', canDo: '글의 흐름에서 벗어난 문장을 가려낸다', pointsPerExam: 1.9 },
  { id: 'R3', section: 'reading', name: '중심 의미', canDo: '글의 핵심을 가르고 압축 · 재명명한다', pointsPerExam: 12.2 },
  { id: 'R2', section: 'reading', name: '연결 · 흐름', canDo: '문장 사이 관계와 단서로 자리 · 순서를 정한다', pointsPerExam: 11.0 },
  { id: 'V2', section: 'reading', name: '문맥 의미', canDo: '낱말의 뜻이 문맥에 맞는지 판단한다', pointsPerExam: 4.5 },
  { id: 'S2', section: 'reading', name: '어법 형태', canDo: '문장 구조가 요구하는 형태가 맞는지 판단한다', pointsPerExam: 2.4 },
  { id: 'R4', section: 'reading', name: '빈칸 · 함축 추론', canDo: '쓰이지 않은 의미를 논지로 채운다', pointsPerExam: 12.5 },
  { id: 'L1', section: 'listening', name: '담화 요지', canDo: '들은 담화의 목적 · 의견 · 주제를 판단한다', pointsPerExam: 7.5 },
  { id: 'L2', section: 'listening', name: '세부 정보 청취', canDo: '금액 · 할 일 · 이유 · 언급 · 그림 · 도표 세부를 듣고 고른다', pointsPerExam: 17.5 },
  { id: 'L3', section: 'listening', name: '관계 · 상황 추론', canDo: '대화 맥락으로 관계 · 상황에 맞는 말을 고른다', pointsPerExam: 12.0 },
]
/** 고1 · 고2 학력평가 듣기 — 이 기준에서는 유형을 나누지 않고(사용자 결정 2026-11-15 · S9 §0-3) 「듣기」 한 덩어리로 받는다. 단계는 그 회차 응답 통계 오답률의 대역(필요 수준표를 만든 방식 그대로). 배점은 듣기 17문항 37점 */
export const HAK_LISTENING: TaskDef = { id: 'L0', section: 'listening', name: '듣기(유형 구분 없음)', canDo: '학력평가 듣기 문항을 듣고 푼다 — 이 기준에서는 유형을 나누지 않고 한 덩어리로 본다', pointsPerExam: 37 }
const TASK_BY_ID = new Map([...TASKS, HAK_LISTENING].map((t) => [t.id, t]))

// ── 기준(설계서 §0-보3) — 지도의 기준은 학습자가 고른다(실제 학년에 묶지 않는다). 기준 사이의 환산은 하지 않는다 ──
export type Basis = 'kice3' | 'g2' | 'g1'
export const BASES: readonly Basis[] = ['g1', 'g2', 'kice3']
export const isBasis = (v: unknown): v is Basis => v === 'kice3' || v === 'g2' || v === 'g1'
export const BASIS_LABEL: Record<Basis, string> = { g1: '고1 학력평가', g2: '고2 학력평가', kice3: '고3 · 수능' }
/** 그 기준의 필요 수준표 이름 — 무엇으로 만든 기준인지 */
export const BASIS_TABLE: Record<Basis, string> = { g1: '2022~2026년 학력평가 기준', g2: '2022~2026년 학력평가 기준', kice3: '평가원(수능 · 모의평가) 기준' }
/** 그 기준의 지도에 놓이는 과제 — 학력평가 기준은 독해 9 + 듣기 한 덩어리 · 고3 · 수능 기준은 독해 9 + 듣기 3 */
export const tasksOf = (basis: Basis): readonly TaskDef[] => (basis === 'kice3' ? TASKS : [...TASKS.filter((t) => t.section === 'reading'), HAK_LISTENING])
export const taskOf = (id: TaskId): TaskDef => TASK_BY_ID.get(id)!
export const isTaskId = (v: unknown): v is TaskId => typeof v === 'string' && TASK_BY_ID.has(v as TaskId)

/** 난도 단계 경계(오답률) — D1 < 0.15 ≤ D2 < 0.35 ≤ D3 < 0.55 ≤ D4 */
export const LEVEL_CUTS = [0.15, 0.35, 0.55] as const
export const levelOfWrongRate = (w: number): Level => (w < LEVEL_CUTS[0] ? 1 : w < LEVEL_CUTS[1] ? 2 : w < LEVEL_CUTS[2] ? 3 : 4)

/**
 * 독해 문항 유형 → 주 과제 · 유형 평균 단계. 통계가 없는 새 문항의 난도 단계는 **유형 평균**으로만 붙인다(정본 §1-2).
 * 평균 오답률은 개발 DB `csat_skeleton_item_map`(평가원 응답 통계)에서 2026-11-15 에 읽은 값이다.
 */
export const TYPE_TABLE: Readonly<Record<string, { task: TaskId; meanWrong: number }>> = {
  'R-PURPOSE': { task: 'R5', meanWrong: 0.051 }, 'R-MOOD': { task: 'R5', meanWrong: 0.067 },
  'R-FACT': { task: 'E2', meanWrong: 0.07 }, 'R-NOTICE': { task: 'E2', meanWrong: 0.052 }, 'R-CHART': { task: 'E2', meanWrong: 0.076 }, 'X-FACT': { task: 'E2', meanWrong: 0.101 },
  'R-REFER': { task: 'R1', meanWrong: 0.19 }, 'X-REFER': { task: 'R1', meanWrong: 0.117 },
  'R-IRRELEVANT': { task: 'R6', meanWrong: 0.241 },
  'R-CLAIM': { task: 'R3', meanWrong: 0.16 }, 'R-GIST': { task: 'R3', meanWrong: 0.178 }, 'R-TOPIC': { task: 'R3', meanWrong: 0.32 }, 'R-TITLE': { task: 'R3', meanWrong: 0.35 }, 'R-SUMMARY': { task: 'R3', meanWrong: 0.4 }, 'X-TITLE': { task: 'R3', meanWrong: 0.347 },
  'R-ORDER': { task: 'R2', meanWrong: 0.46 }, 'R-INSERT': { task: 'R2', meanWrong: 0.486 }, 'X-ORDER': { task: 'R2', meanWrong: 0.116 },
  'R-VOCAB': { task: 'V2', meanWrong: 0.419 }, 'X-VOCAB': { task: 'V2', meanWrong: 0.424 },
  'R-GRAMMAR': { task: 'S2', meanWrong: 0.434 },
  'R-BLANK': { task: 'R4', meanWrong: 0.551 }, 'R-BLANK2': { task: 'R4', meanWrong: 0.265 }, 'R-IMPLY': { task: 'R4', meanWrong: 0.462 }, 'X-BLANK': { task: 'R4', meanWrong: 0.38 }, 'X-BLANK2': { task: 'R4', meanWrong: 0.48 },
}
/** 듣기 과제의 평균 오답률(유형 평균 규칙에 쓴다) */
export const LISTENING_MEAN_WRONG: Readonly<Record<'L1' | 'L2' | 'L3', number>> = { L1: 0.06, L2: 0.063, L3: 0.11 }

export const taskOfType = (typeId: string | null | undefined): TaskId | null => (typeId && TYPE_TABLE[typeId] ? TYPE_TABLE[typeId].task : null)
/** 통계가 없는 문항의 단계 — 유형 평균(독해) 또는 과제 평균(듣기). 유형을 모르면 null */
export function typeMeanLevel(typeId: string | null | undefined, task: TaskId | null): Level | null {
  if (typeId && TYPE_TABLE[typeId]) return levelOfWrongRate(TYPE_TABLE[typeId].meanWrong)
  if (task === 'L1' || task === 'L2' || task === 'L3') return levelOfWrongRate(LISTENING_MEAN_WRONG[task])
  return null
}

/**
 * 교재 맞춤의 유형 평균(v5-canon-1.15 · S48 · S47 ㉣) — 고1 · 고2 기준은 그 학년 학력평가(2022~2026)의 유형 평균, 고3 · 수능은 평가원 평균(TYPE_TABLE).
 * **교재가 어느 칸에 붙는지에만 쓴다** — 칸 상태 · 판정 · 문항 단계에는 쓰지 않는다(그쪽은 typeMeanLevel · 응답 통계 그대로).
 * 그 학년 문항이 HAK_TYPE_MIN_ITEMS 미만이거나 없는 유형(지칭 R-REFER — 2022~ 학평에 단독 지칭 문항이 없다)은 평가원 평균으로 둔다.
 */
export const HAK_TYPE_MIN_ITEMS = 10
const HAK_TYPE_MEAN = (hakTypeMeanData as unknown as { grades: Record<'g1' | 'g2', Record<string, [number, number]>> }).grades
export function basisTypeMean(typeId: string, basis: Basis): { meanWrong: number; source: 'hak' | 'kice' } | null {
  const hak = basis === 'kice3' ? undefined : HAK_TYPE_MEAN[basis]?.[typeId]
  if (hak && hak[1] >= HAK_TYPE_MIN_ITEMS) return { meanWrong: hak[0], source: 'hak' }
  return TYPE_TABLE[typeId] ? { meanWrong: TYPE_TABLE[typeId].meanWrong, source: 'kice' } : null
}
export function basisTypeMeanLevel(typeId: string, basis: Basis): Level | null {
  const m = basisTypeMean(typeId, basis)
  return m ? levelOfWrongRate(m.meanWrong) : null
}

export const cellId = (task: TaskId, level: Level): CellId => `${task}-D${level}`
export function parseCell(cell: string): { task: TaskId; level: Level } | null {
  const m = /^([A-Z]\d)-D([1-4])$/.exec(cell)
  return m && isTaskId(m[1]) ? { task: m[1], level: Number(m[2]) as Level } : null
}

// ── 칸 상태(정본 §1-4 · 사용자 확정 2026-11-15 · 전부 「다시 맞출 것」) ──
export const STABLE_RATE = 0.75
export const SHAKY_RATE = 0.5
export const MIN_ITEMS = 3
/** 「안정」 으로 부르는 최소 문항 수(v5-canon-1.14 · S-7) — 3~4문항에서 0.75 이상이면 「안정(문항 적음)」(stable_few) · 채울 칸에 남는다 */
export const STABLE_MIN_ITEMS = 5
/** 「최근에 무게」 — 실제 시점 기준 최근 시험 3회 또는 최근 8주(더 많은 기록이 잡히는 쪽) */
export const WINDOW_EXAMS = 3
export const WINDOW_DAYS = 56
/** 도달 최소선을 볼 때만 쓰는 긴 창(제안 · 스위치 CSAT_MAP_REACH_RULE=long_window 뒤) — 회차당 1문항 안팎인 칸도 5문항에 닿게 */
export const REACH_WINDOW_EXAMS = 6

// ── 필요 수준표(듣기 포함 100점 · 합성 응답지에서 산출 — 정본 §1-3 · §5) ──
export type Grade = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9
interface RequirementGrade {
  target: { total: number; reading: number; readingMax: number; listening: number; listeningMax: number; readingP25: number; readingP75: number; listeningP25: number; listeningP75: number }
  exact: { cells: string[] }
  margin: { cells: string[] }
}
const REQ = requirementsData as unknown as { synthetic_source: boolean; grades: Record<string, RequirementGrade> }
export const REQUIREMENTS_SYNTHETIC = REQ.synthetic_source === true
const asCells = (xs: string[]): CellId[] => xs.filter((c) => parseCell(c) !== null) as CellId[]
/** 기준별 필요 수준표 — 고3 · 수능은 정본 표(requirements.data.json) 그대로 · 고1 · 고2 는 「2022~2026년 학력평가 기준」(requirements.hak.data.json) */
const HAK = hakData as unknown as { rev: string; label: string; synthetic_source: boolean; tracks: Record<string, { folds: number; grades: Record<string, RequirementGrade>; unstableExact: Record<string, string[]> }>; kice3: { folds: number; unstableExact: Record<string, string[]> } }
const gradesOf = (basis: Basis): Record<string, RequirementGrade> => (basis === 'kice3' ? REQ.grades : HAK.tracks[basis]?.grades ?? {})
/** 딱 맞춘 판 — 도달 확인의 최소선 */
export const exactCells = (g: Grade, basis: Basis = 'kice3'): CellId[] => asCells(gradesOf(basis)[String(g)]?.exact.cells ?? [])
/** 여유 판 — 목표로 삼는 판(한 등급 위 학습자의 안정 칸) */
export const marginCells = (g: Grade, basis: Basis = 'kice3'): CellId[] => asCells(gradesOf(basis)[String(g)]?.margin.cells ?? [])
export const scoreTarget = (g: Grade, basis: Basis = 'kice3') => gradesOf(basis)[String(g)]?.target ?? null
/**
 * 불안정 칸(S12 §0-3 ③) — 표를 만든 자료에서 회차를 하나씩 빼고 다시 만들었을 때 **들어왔다 나갔다 한 칸**이다(전 분할에서 같은 칸은 안정).
 * g 등급의 목표 판(여유 판)은 한 등급 위의 안정 칸이므로, 한 등급 위(g − 1 · 1등급은 그대로)에서 흔들린 칸을 본다.
 *   inTable = 지금 표에 있지만 분할에 따라 빠지기도 한 칸 → 화면에 「이 칸은 기준이 아직 불안정해요」
 *   outOfTable = 지금 표에는 없지만 분할에 따라 들어오기도 한 칸 → 채울 칸은 아니고, 그런 칸이 있다고만 말한다
 */
export function unstableCells(g: Grade, basis: Basis = 'kice3'): { inTable: CellId[]; outOfTable: CellId[]; folds: number } {
  const src = basis === 'kice3' ? HAK.kice3 : HAK.tracks[basis]
  const shaky = asCells(src?.unstableExact[String(Math.max(1, g - 1))] ?? [])
  const table = new Set<string>(marginCells(g, basis))
  return { inTable: shaky.filter((c) => table.has(c)), outOfTable: shaky.filter((c) => !table.has(c)), folds: src?.folds ?? 0 }
}
/** 100점 절대 등급 */
export const GRADE_CUTS = [90, 80, 70, 60, 50, 40, 30, 20] as const
export function gradeOfScore(score: number): Grade {
  const i = GRADE_CUTS.findIndex((c) => score >= c)
  return (i < 0 ? 9 : i + 1) as Grade
}
export const isGrade = (v: unknown): v is Grade => typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 9
