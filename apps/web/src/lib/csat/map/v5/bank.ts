// apps/web/src/lib/csat/map/v5/bank.ts
//
// 교재 은행과 학습지도를 잇는 길(S25 · F1 §3 K4 · §4) — 순수 함수.
//   · 채울 칸 → (기준 · 과제 · 유형 묶음)의 대응은 **학습지도가 계산한다**(F1 §4). 공장은 칸을 모른다.
//     규칙 = 정본 v5 의 유형 평균 단계: 품목의 유형마다 TYPE_TABLE 의 평균 오답률 → 단계가 그 칸의 단계와 같고 과제가 같을 때 그 칸의 품목이다.
//     그런 품목이 없을 때만 한 단계 이웃을 붙는 꼴(fit)과 함께 낸다(규칙 B · v5-canon-1.12 · 아래 offersForCell).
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

// ── 규칙 B(S37 · `_f/B_SLOT_RULE.md` §2 · v5-canon-1.12) ─────────────────────────────────────────────
// 정확히 닿는 교재를 먼저 보여 주고, 그런 교재가 없을 때만 같은 과제의 한 단계 이웃을 「한 단계 쉬운 / 어려운 유형」 이라고 밝혀 보여 준다.
// 두 단계 이상 다른 유형이 하나라도 든 교재는 보여 주지 않는다. 여러 유형을 묶은 교재는 그 칸 유형의 몫이 절반 이상일 때 그 칸의 교재다.
// 몫은 꼬리표 item_types 의 항목 비율로 센다(공장은 단원마다 한 유형을 적는다 — 꼭지별 유형을 따로 부르지 않는다).

/** 교재가 그 칸에 붙는 꼴 — exact 정확 · easier 한 단계 쉬운 유형 · harder 한 단계 어려운 유형 · mixed 그 칸 유형과 한 단계 이웃 유형이 섞임 */
export type Fit = 'exact' | 'easier' | 'harder' | 'mixed'
export const FITS: readonly Fit[] = ['exact', 'easier', 'harder', 'mixed']
/** 칸에 보이는 교재 한 줄 — 꼬리표 + 붙는 꼴 */
export interface CellOffer extends BankOffer {
  fit: Fit
  /** 그 칸 유형의 몫(0~1) */
  share: number
  /** exact 단(정확 · 절반 이상이 그 칸 유형인 섞임) / neighbor 단(정확한 것이 없을 때만 보이는 이웃) */
  tier: 'exact' | 'neighbor'
  /** 내가 이 교재의 꼭지를 모두 마쳤다(진행을 읽은 교재만 — 모르면 false) */
  finished: boolean
  /** 그 칸의 교재를 다 푼 뒤 「다음에 해 볼 수 있는 것」 으로 보이는 이웃 */
  next: boolean
}
/** 칸에 한 번에 보이는 교재 수 — 나머지는 「더 보기」 */
export const OFFERS_SHOWN = 3

const levelOfFactoryType = (t: string) => (FACTORY_TYPE[t] ? typeMeanLevel(FACTORY_TYPE[t], null) : null)
const taskOfFactoryType = (t: string) => (FACTORY_TYPE[t] ? taskOfType(FACTORY_TYPE[t]) : null)

/** 그 칸 근처(같은 과제 · 한 단계 안)에 닿는 공장 유형 — 은행 조회에 넘긴다(정확 + 이웃) */
export function itemTypesNearCell(cell: CellId): string[] {
  const p = parseCell(cell)
  if (!p) return []
  return Object.keys(FACTORY_TYPE).filter((t) => { const l = levelOfFactoryType(t); return taskOfFactoryType(t) === p.task && l !== null && Math.abs(l - p.level) <= 1 })
}
/** 한 단계 이웃 칸에만 닿는 유형(정확히 닿는 유형은 없다) — 0 일 때 「이 칸은 … 가운데 덜/더 틀리는 문항들」 */
function neighbourTypes(cell: CellId): { easier: string[]; harder: string[] } {
  const p = parseCell(cell)
  if (!p) return { easier: [], harder: [] }
  const at = (d: number) => Object.keys(FACTORY_TYPE).filter((t) => taskOfFactoryType(t) === p.task && levelOfFactoryType(t) === p.level + d)
  return { easier: at(-1), harder: at(1) }
}

/** 교재가 칸에 붙는 꼴 — 기준 · 과제가 다르거나 두 단계 이상 다른 유형이 들었으면 null(보이지 않음) */
export function fitOf(o: Pick<BankOffer, 'basis' | 'mapTask' | 'itemTypes'>, basis: Basis, cell: CellId): { fit: Fit; share: number; tier: 'exact' | 'neighbor' } | null {
  const p = parseCell(cell)
  if (!p || o.basis !== basis || o.mapTask !== p.task || !o.itemTypes.length) return null
  const diffs: number[] = []
  for (const t of o.itemTypes) {
    const l = levelOfFactoryType(t)
    if (l === null || taskOfFactoryType(t) !== p.task) return null
    diffs.push(l - p.level)
  }
  if (diffs.some((d) => Math.abs(d) >= 2)) return null
  const share = diffs.filter((d) => d === 0).length / diffs.length
  if (share === 1) return { fit: 'exact', share, tier: 'exact' }
  if (share === 0 && diffs.every((d) => d === -1)) return { fit: 'easier', share, tier: 'neighbor' }
  if (share === 0 && diffs.every((d) => d === 1)) return { fit: 'harder', share, tier: 'neighbor' }
  return { fit: 'mixed', share, tier: share >= 0.5 ? 'exact' : 'neighbor' }
}

const FIT_ORDER: Record<Fit, number> = { exact: 0, mixed: 1, easier: 2, harder: 3 }
const BAND_ORDER = { in: 0, below: 1, above: 2 } as const
/**
 * 한 칸에 보일 교재 — 정확 단이 있으면 그것만(다 풀었으면 그 뒤에 이웃을 「다음에 해 볼 수 있는 것」 으로) · 없으면 이웃 단(쉬운 쪽 먼저).
 * 순서: 안 푼 것 → 지문 수준이 기준 범위 안 → 판이 새 것. 화면은 앞의 셋(OFFERS_SHOWN)을 먼저 보이고 나머지는 「더 보기」.
 */
export function offersForCell(found: BankOffer[], basis: Basis, cell: CellId, finished: ReadonlySet<string> = new Set()): CellOffer[] {
  const seen = new Set<string>()
  const fitted: CellOffer[] = []
  for (const o of found) {
    if (seen.has(o.id)) continue
    const f = fitOf(o, basis, cell)
    if (!f) continue
    seen.add(o.id)
    fitted.push({ ...o, ...f, finished: finished.has(o.id), next: false })
  }
  const sort = (xs: CellOffer[]) => [...xs].sort((a, b) => Number(a.finished) - Number(b.finished) || FIT_ORDER[a.fit] - FIT_ORDER[b.fit] || BAND_ORDER[a.passageBand] - BAND_ORDER[b.passageBand] || b.edition - a.edition)
  const exact = sort(fitted.filter((o) => o.tier === 'exact'))
  const near = sort(fitted.filter((o) => o.tier === 'neighbor'))
  if (exact.length === 0) return near
  if (exact.every((o) => o.finished)) return [...exact, ...near.map((o) => ({ ...o, next: true }))]
  return exact
}

const typeList = (types: string[]) => [...new Set(types)].map(typeLabel).join(' · ')
/** 교재 곁의 말 — 붙는 꼴마다(S30 §2-3). 「딱 맞는」 · 「추천」 은 쓰지 않는다 */
export function fitSays(o: Pick<CellOffer, 'fit' | 'itemTypes' | 'next' | 'units' | 'lessonsPerUnit'>, cell: CellId): string {
  const p = parseCell(cell)
  const lv = (t: string) => (p ? (levelOfFactoryType(t) ?? p.level) - p.level : 0)
  const lead = o.next ? '이 칸의 교재를 다 풀었어요. 다음에 해 볼 수 있는 것 — ' : '이 칸에 맞춘 교재는 아직 없어요. '
  if (o.fit === 'exact') return BANK_NOTE
  if (o.fit === 'harder') return `${lead}이것은 같은 과제의 한 단계 어려운 유형(${typeList(o.itemTypes)}) 교재예요. 많이 틀려도 이 칸의 상태는 바뀌지 않아요. AI 검수만 거쳤어요.`
  if (o.fit === 'easier') return `${lead}이것은 같은 과제의 한 단계 쉬운 유형(${typeList(o.itemTypes)}) 교재예요. 다 맞혀도 이 칸이 채워진 것은 아니에요 — 칸은 시험 기록으로만 바뀌어요. AI 검수만 거쳤어요.`
  const total = lessonsOf(o), here = o.itemTypes.filter((t) => lv(t) === 0), other = o.itemTypes.filter((t) => lv(t) !== 0)
  const k = Math.round((total * here.length) / o.itemTypes.length)
  const way = other.every((t) => lv(t) < 0) ? '쉬운' : other.every((t) => lv(t) > 0) ? '어려운' : '쉽거나 어려운'
  return `${total}꼭지 가운데 ${k}꼭지가 이 칸의 유형(${typeList(here)})이고, ${total - k}꼭지는 한 단계 ${way} 유형(${typeList(other)})이에요. AI 검수만 거쳤어요.`
}
/** 주 4꼭지(기본)로 풀면 걸리는 주 — 기간은 학습자가 넣지 않고 보여 주기만 한다 */
export const weeksAtBase = (o: Pick<BankOffer, 'units' | 'lessonsPerUnit'>, perWeek = 4) => Math.max(1, Math.ceil(lessonsOf(o) / perWeek))

/**
 * 그 칸에 보일 교재가 없을 때의 말(S30 §3-1) — 지어내지 않는다: 없다고 말하고 대신 할 것을 말한다.
 * 유형 이름은 그 칸에 평균으로 닿는 유형이 있을 때만 쓴다. 정확히 닿는 유형이 없는 칸은 이웃 유형의 사실만 말한다.
 */
export function noOfferSays(cell: CellId, itemsPerWeek: number): string {
  const exact = itemTypesForCell(cell)
  const head = '이 칸에 맞는 교재가 아직 없어요.'
  if (exact.length) return `${head} 앱 밖에서 이 칸의 유형(${typeList(exact)})을 주 ${itemsPerWeek}문항 연습하고 「한 것 표시」 를 해요.`
  const { easier, harder } = neighbourTypes(cell)
  const fact = harder.length ? ` 이 칸은 ${typeList(harder)} 가운데 덜 틀리는 문항들이에요.` : easier.length ? ` 이 칸은 ${typeList(easier)} 가운데 더 틀리는 문항들이에요.` : ''
  return `${head}${fact} 앱 밖에서 이 칸의 기출을 주 ${itemsPerWeek}문항 연습하고 「한 것 표시」 를 해요.`
}
