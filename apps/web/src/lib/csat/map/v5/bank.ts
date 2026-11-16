// apps/web/src/lib/csat/map/v5/bank.ts
//
// 교재 은행과 학습지도를 잇는 길(S25 · F1 §3 K4 · §4) — 순수 함수.
//   · 채울 칸 → (기준 · 과제 · 유형 묶음)의 대응은 **학습지도가 계산한다**(F1 §4). 공장은 칸을 모른다.
//     규칙 = 정본 v5 의 유형 평균 단계: 품목의 유형마다 TYPE_TABLE 의 평균 오답률 → 단계가 그 칸의 단계와 같고 과제가 같을 때만 그 칸의 품목이다.
//     그래서 화면은 「이 칸에 맞춘 것으로 추정한 교재예요」 라고 말한다(문항의 응답 통계로 잰 단계가 아니다).
//   · 품목의 풀이는 칸 상태 · 판정에 들어가지 않는다 — 여기 값은 계획의 실행 면(「이번 주에 할 것」 · 꼭지 완료 수)에만 쓴다.

import { parseCell, taskOfType, typeMeanLevel, type Basis, type CellId } from './definition'
import type { PlanLine } from './plan'

/** 공장 문항 유형(csat_dcp_items.type) → 평가원 유형 id(TYPE_TABLE 의 키) */
export const FACTORY_TYPE: Readonly<Record<string, string>> = {
  purpose: 'R-PURPOSE', mood: 'R-MOOD', refer: 'R-REFER', irrelevant: 'R-IRRELEVANT',
  claim: 'R-CLAIM', main_point: 'R-GIST', topic: 'R-TOPIC', title: 'R-TITLE', summary: 'R-SUMMARY',
  order: 'R-ORDER', insert: 'R-INSERT', vocab: 'R-VOCAB', grammar: 'R-GRAMMAR', blank: 'R-BLANK', implication: 'R-IMPLY',
}
/** 화면에 쓰는 유형 이름 */
export const FACTORY_TYPE_LABEL: Readonly<Record<string, string>> = {
  purpose: '목적', mood: '심경', refer: '지칭', irrelevant: '무관한 문장', claim: '주장', main_point: '요지', topic: '주제', title: '제목',
  summary: '요약', order: '순서', insert: '문장 넣기', vocab: '어휘', grammar: '어법', blank: '빈칸', implication: '함축',
}
export const typeLabel = (t: string) => FACTORY_TYPE_LABEL[t] ?? t
export const PASSAGE_BAND_LABEL: Readonly<Record<string, string>> = { below: '기준보다 쉬운 글', in: '기준 범위 안의 글', above: '기준보다 어려운 글' }

/** 그 칸에 닿는 공장 유형 — 과제가 같고 유형 평균 단계가 칸의 단계와 같은 것(정본 v5) */
export function itemTypesForCell(cell: CellId): string[] {
  const p = parseCell(cell)
  if (!p) return []
  return Object.entries(FACTORY_TYPE).filter(([, kice]) => taskOfType(kice) === p.task && typeMeanLevel(kice, null) === p.level).map(([t]) => t)
}

/** bank_products_for 의 한 행(꼬리표) */
export interface BankOffer {
  id: string; title: string; basis: Basis; mapTask: string; itemTypes: string[]
  units: number; lessonsPerUnit: number; itemsPerLesson: number; lessonMinutes: number
  passageBand: 'below' | 'in' | 'above'; passageVlAvg: number | null; edition: number
}
type Row = Record<string, unknown>
const int = (v: unknown) => (typeof v === 'number' && Number.isInteger(v) ? v : null)
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
/** 함수가 준 행을 읽는다 — 꼴이 맞지 않으면 버린다 */
export function offerOf(r: Row): BankOffer | null {
  const types = Array.isArray(r.item_types) ? r.item_types.filter((t): t is string => typeof t === 'string') : []
  const units = int(r.units), lpu = int(r.lessons_per_unit), ipl = int(r.items_per_lesson), min = int(r.lesson_minutes)
  if (typeof r.id !== 'string' || !UUID.test(r.id) || typeof r.title !== 'string' || !types.length || !units || !lpu || !ipl || !min) return null
  if (r.basis !== 'g1' && r.basis !== 'g2' && r.basis !== 'kice3') return null
  if (r.passage_band !== 'below' && r.passage_band !== 'in' && r.passage_band !== 'above') return null
  const vl = typeof r.passage_vl_avg === 'number' ? r.passage_vl_avg : typeof r.passage_vl_avg === 'string' && Number.isFinite(Number(r.passage_vl_avg)) ? Number(r.passage_vl_avg) : null
  return { id: r.id, title: r.title, basis: r.basis, mapTask: String(r.map_task ?? ''), itemTypes: types, units, lessonsPerUnit: lpu, itemsPerLesson: ipl, lessonMinutes: min, passageBand: r.passage_band, passageVlAvg: vl, edition: int(r.edition) ?? 1 }
}
/** 품목이 그 칸에 맞는가 — 기준 · 과제가 같고 **모든** 유형이 그 칸에 닿을 때만(하나라도 다른 단계면 그 칸의 교재가 아니다) */
export function offerFitsCell(o: BankOffer, basis: Basis, cell: CellId): boolean {
  const p = parseCell(cell)
  if (!p || o.basis !== basis || o.mapTask !== p.task) return false
  const ok = new Set(itemTypesForCell(cell))
  return o.itemTypes.every((t) => ok.has(t))
}
export const lessonsOf = (o: Pick<BankOffer, 'units' | 'lessonsPerUnit'>) => o.units * o.lessonsPerUnit
export const itemsOf = (o: Pick<BankOffer, 'units' | 'lessonsPerUnit' | 'itemsPerLesson'>) => o.units * o.lessonsPerUnit * o.itemsPerLesson

/** 차례 한 줄(bank_product_outline) 과 그 꼭지의 내 진행(bank_progress)을 합친 것 */
export interface LessonRow { lessonId: string; unitNo: number; lessonNo: number; itemType: string; estMinutes: number; items: number; done: boolean; correct: number; attempted: number; lastAt: string | null }
export function lessonRowsOf(outline: Row[], progress: Row[]): LessonRow[] {
  const prog = new Map(progress.filter((p) => typeof p.lesson_id === 'string').map((p) => [p.lesson_id as string, p]))
  return outline.filter((o) => typeof o.lesson_id === 'string' && UUID.test(o.lesson_id as string)).map((o) => {
    const p = prog.get(o.lesson_id as string)
    return {
      lessonId: o.lesson_id as string, unitNo: int(o.unit_no) ?? 0, lessonNo: int(o.lesson_no) ?? 0, itemType: String(o.item_type ?? ''), estMinutes: int(o.est_minutes) ?? 0, items: int(o.item_count) ?? 0,
      done: p?.done === true, correct: int(p?.correct) ?? 0, attempted: int(p?.attempted) ?? 0, lastAt: typeof p?.last_at === 'string' ? p.last_at : null,
    }
  }).sort((a, b) => a.unitNo - b.unitNo || a.lessonNo - b.lessonNo)
}
/** 마친 꼭지 → 계획 진행(그 줄의 칸 · 마친 시각). 마친 시각은 그 꼭지의 마지막 풀이 시각이다 */
export const lessonsDoneOf = (cell: CellId, rows: LessonRow[]): { cell: CellId; at: string }[] => rows.filter((r) => r.done && r.lastAt).map((r) => ({ cell, at: r.lastAt! }))

/** 「이번 주에 할 것」 한 줄 */
export type WeekTask =
  | { kind: 'bank'; cell: CellId; productId: string; title: string; perWeek: number; doneThisWeek: number; next: LessonRow[]; total: number; finished: number }
  | { kind: 'outside'; cell: CellId; itemsPerWeek: number }
/**
 * 이번 주 계획 칸마다 할 것 — 품목을 놓은 줄은 다음 꼭지(이번 주에 남은 수만큼) · 아닌 줄은 「앱 밖에서 — 유형 · 문항 수」.
 * 듣기 칸도 앱 밖이다. 품목이 놓인 줄이 하나도 없으면 null(화면이 지금과 같다)
 */
export function weekTasksOf(lines: PlanLine[], progress: { cells: { cell: CellId; lessons?: { done: number; planned: number } }[] } | null, lessons: Record<string, LessonRow[]>): WeekTask[] | null {
  if (!progress || !lines.some((l) => l.material === 'bank_product' && l.product && !l.closed)) return null
  return progress.cells.map((c): WeekTask => {
    const line = lines.find((l) => l.cell === c.cell)
    if (line?.material === 'bank_product' && line.product) {
      const rows = lessons[line.product.id] ?? []
      const doneThisWeek = c.lessons?.done ?? 0
      const left = Math.max(0, line.product.lessonsPerWeek - doneThisWeek)
      return { kind: 'bank', cell: c.cell, productId: line.product.id, title: line.product.title, perWeek: line.product.lessonsPerWeek, doneThisWeek, next: rows.filter((r) => !r.done).slice(0, left), total: rows.length, finished: rows.filter((r) => r.done).length }
    }
    return { kind: 'outside', cell: c.cell, itemsPerWeek: line?.itemsPerWeek ?? 0 }
  })
}

/** 교재 곁에 언제나 붙는 말(S25 §1-6) — 칸에 닿는다는 것은 유형 평균으로 낸 추정 · 검수는 AI 만 */
export const BANK_NOTE = '이 칸에 맞춘 것으로 추정한 교재예요(유형의 평균 난도로 맞췄어요). AI 검수만 거쳤어요.'
