// apps/web/src/lib/csat/map/v5/bank.ts
//
// 교재 은행과 학습지도를 잇는 길(S25 · F1 §3 K4 · §4) — 순수 함수.
//   · 채울 칸 → (기준 · 과제 · 유형 묶음)의 대응은 **학습지도가 계산한다**(F1 §4). 공장은 칸을 모른다.
//     규칙 = 정본 v5 의 유형 평균 단계: 품목의 유형마다 TYPE_TABLE 의 평균 오답률 → 단계가 그 칸의 단계와 같고 과제가 같을 때 그 칸의 품목이다.
//     그런 품목이 없을 때만 한 단계 이웃을 붙는 꼴(fit)과 함께 낸다(규칙 B · v5-canon-1.12 · 아래 offersForCell).
//     그래서 화면은 「이 칸에 맞춘 것으로 추정한 교재예요」 라고 말한다(문항의 응답 통계로 잰 단계가 아니다).
//   · 품목의 풀이는 칸 상태 · 판정에 들어가지 않는다 — 여기 값은 계획의 실행 면(「이번 주에 할 것」 · 꼭지 완료 수)에만 쓴다.

import { basisTypeMeanLevel, parseCell, taskOfType, typeMeanLevel, type Basis, type CellId } from './definition'
import mixData from './cell-type-mix.data.json'
import type { EditionNote } from './edition'
import type { PlanLine } from './plan'
import { bookTitle } from './plain-words'

/** 공장 문항 유형(csat_dcp_items.type) → 평가원 유형 id(TYPE_TABLE 의 키) */
export const FACTORY_TYPE: Readonly<Record<string, string>> = {
  purpose: 'R-PURPOSE', mood: 'R-MOOD', refer: 'R-REFER', irrelevant: 'R-IRRELEVANT',
  // 내용 일치(S49 · 작업 A S47 의 원장 길) — 평가원 유형 R-FACT(선지-본문 대응 E2). 어휘 `vocab_choice` 도 R-VOCAB(V2) —
  // 꼭지 화면은 dcp-parse.parseBankItem(작업 A LONG_A 1)이 밑줄 문항으로 받고, 채점은 bank_grade_item 의 vocab_choice 분기(20261119060000 · 개발 DB 적용 판 20261118204159)가 한다
  content_match: 'R-FACT', vocab_choice: 'R-VOCAB',
  claim: 'R-CLAIM', main_point: 'R-GIST', topic: 'R-TOPIC', title: 'R-TITLE', summary: 'R-SUMMARY',
  // 글의 순서 다섯 선지형(작업 A · 2026-11-20 · 마이그레이션 20261120200000_bank_order_choice) — 평가원 R-ORDER 와 같은 과제 R2.
  // 단계는 유형 평균(R-ORDER D3)이 아니라 B 정본으로 R2-D1 · R2-D2 에 붙인다(FACTORY_TYPE_LEVELS). 'order' 보다 앞에 둬 R-ORDER 의 평가원 이름은 「순서」 로 남는다.
  order_choice: 'R-ORDER',
  // 지칭(교재 · 장문 43~45 꼴 long_reference · 2026-11-21 B) — DB 유형 이름은 long_reference('refer' 는 DB CHECK 에 없다).
  // 평가원 장문 지칭은 X-REFER(R1) — 학평 · 평가원 칸 섞임에서 R1 칸 문항 대부분이 X-REFER 다(cell-type-mix.data.json).
  long_reference: 'X-REFER',
  // 어법 5밑줄(수능 29번 꼴 · 2026-11-21 B②) — DB 유형 이름은 grammar_choice('grammar' 는 DB CHECK 에 없다). 저장 꼴은 vocab_choice 와 같다(dcp-underline).
  grammar_choice: 'R-GRAMMAR',
  order: 'R-ORDER', insert: 'R-INSERT', vocab: 'R-VOCAB', grammar: 'R-GRAMMAR', blank: 'R-BLANK', implication: 'R-IMPLY',
}
/** 화면에 쓰는 유형 이름 */
export const FACTORY_TYPE_LABEL: Readonly<Record<string, string>> = {
  purpose: '목적', mood: '심경', refer: '지칭', long_reference: '지칭', irrelevant: '무관한 문장', content_match: '내용 일치', vocab_choice: '어휘', grammar_choice: '어법', claim: '주장', main_point: '요지', topic: '주제', title: '제목',
  summary: '요약', order_choice: '글의 순서', order: '순서', insert: '문장 넣기', vocab: '어휘', grammar: '어법', blank: '빈칸', implication: '함축',
}
export const typeLabel = (t: string) => FACTORY_TYPE_LABEL[t] ?? t
export const PASSAGE_BAND_LABEL: Readonly<Record<string, string>> = { below: '기준보다 쉬운 글', in: '기준 범위 안의 글', above: '기준보다 어려운 글' }

/**
 * 교재 맞춤에 쓰는 유형 평균표(v5-canon-1.15 · S48) — 없으면(지금 · 스위치 꺼짐) 평가원 평균. `{ basis, byBasis: true }` 이면 고1 · 고2 기준은 그 학년 학평 평균
 * (definition.basisTypeMean · CSAT_MAP_CELL_MIX=1 일 때 서버가 정한다 · 화면은 BankView.byBasis 를 받아 같은 표로 말한다). 칸 상태 · 판정에는 쓰지 않는다.
 */
export interface TypeRule { basis: Basis; byBasis: true }
const kiceLevelOf = (t: string, rule?: TypeRule | null) => (FACTORY_TYPE[t] ? (rule?.byBasis ? basisTypeMeanLevel(FACTORY_TYPE[t], rule.basis) : typeMeanLevel(FACTORY_TYPE[t], null)) : null)
/** 유형 평균 단계 대신 정해 둔 칸 단계(B 정본) — 한 유형이 같은 과제의 여러 단계에 닿는다. 기준(basis)과 무관 */
// 지칭 규격 판정(검수 세션 2026-11-21 20:45): 짧은 글 지칭(학평 단일 지문 꼴 · 밑줄 다섯) refer → R1-D1, 장문 지칭(수능 43~45 꼴) long_reference → R1-D2.
// 장문 권이 열리기 전에는 refer 가 R1-D2 의 이웃 품목으로 잡힌다(가장 가까운 단계 1). 기준(고1 · 고2 · 고3)과 무관
export const FACTORY_TYPE_LEVELS: Readonly<Record<string, readonly number[]>> = { order_choice: [1, 2], refer: [1], long_reference: [2] }
/** 그 공장 유형이 닿는 단계들 */
const levelsOfFactoryType = (t: string, rule?: TypeRule | null): readonly number[] => {
  if (FACTORY_TYPE_LEVELS[t]) return FACTORY_TYPE_LEVELS[t]
  const l = kiceLevelOf(t, rule)
  return l === null ? [] : [l]
}
/** 칸 단계에 가장 가까운 그 유형의 단계(없으면 null) */
const nearestLevel = (t: string, level: number, rule?: TypeRule | null): number | null =>
  levelsOfFactoryType(t, rule).reduce<number | null>((best, l) => (best === null || Math.abs(l - level) < Math.abs(best - level) ? l : best), null)

/** 그 칸에 닿는 공장 유형 — 과제가 같고 유형 평균 단계가 칸의 단계와 같은 것(정본 v5) */
export function itemTypesForCell(cell: CellId, rule?: TypeRule | null): string[] {
  const p = parseCell(cell)
  if (!p) return []
  return Object.entries(FACTORY_TYPE).filter(([t, kice]) => taskOfType(kice) === p.task && levelsOfFactoryType(t, rule).includes(p.level)).map(([t]) => t)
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
  return { id: r.id, title: bookTitle(r.title), basis: r.basis, mapTask: String(r.map_task ?? ''), itemTypes: types, units, lessonsPerUnit: lpu, itemsPerLesson: ipl, lessonMinutes: min, passageBand: r.passage_band, passageVlAvg: vl, edition: int(r.edition) ?? 1 }
}
/** 품목이 그 칸에 맞는가 — 기준 · 과제가 같고 **모든** 유형이 그 칸에 닿을 때만(하나라도 다른 단계면 그 칸의 교재가 아니다) */
export function offerFitsCell(o: BankOffer, basis: Basis, cell: CellId, byBasis = false): boolean {
  const p = parseCell(cell)
  if (!p || o.basis !== basis || o.mapTask !== p.task) return false
  const ok = new Set(itemTypesForCell(cell, byBasis ? { basis, byBasis } : null))
  return o.itemTypes.every((t) => ok.has(t))
}
export const lessonsOf = (o: Pick<BankOffer, 'units' | 'lessonsPerUnit'>) => o.units * o.lessonsPerUnit
export const itemsOf = (o: Pick<BankOffer, 'units' | 'lessonsPerUnit' | 'itemsPerLesson'>) => o.units * o.lessonsPerUnit * o.itemsPerLesson

/** 차례 한 줄(bank_product_outline) 과 그 꼭지의 내 진행(bank_progress)을 합친 것 */
export interface LessonRow {
  lessonId: string; unitNo: number; lessonNo: number; itemType: string; estMinutes: number; items: number; done: boolean; correct: number; attempted: number; lastAt: string | null
  /** 닫힌 판의 꼭지(S49) — 차례 함수가 닫힌 판을 내주지 않아 내 진행으로만 안다. 마친 기록은 세고, 지금은 열 수 없다 */
  closed?: true
}
export function lessonRowsOf(outline: Row[], progress: Row[]): LessonRow[] {
  const prog = new Map(progress.filter((p) => typeof p.lesson_id === 'string').map((p) => [p.lesson_id as string, p]))
  // 차례가 비었는데 내 진행이 있다 = 닫힌 판(bank_progress 는 판 상태를 보지 않는다) — 마친 꼭지가 계획 진행에서 사라지지 않게 진행으로 꼭지를 세운다
  if (!outline.length && prog.size) return [...prog.values()].filter((p) => UUID.test(p.lesson_id as string)).map((p): LessonRow => ({
    lessonId: p.lesson_id as string, unitNo: int(p.unit_no) ?? 0, lessonNo: int(p.lesson_no) ?? 0, itemType: '', estMinutes: 0, items: 0,
    done: p.done === true, correct: int(p.correct) ?? 0, attempted: int(p.attempted) ?? 0, lastAt: typeof p.last_at === 'string' ? p.last_at : null, closed: true,
  })).sort((a, b) => a.unitNo - b.unitNo || a.lessonNo - b.lessonNo)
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
  | { kind: 'bank'; cell: CellId; productId: string; title: string; perWeek: number; doneThisWeek: number; next: LessonRow[]; total: number; finished: number
      /** 새 판(S49) — moved 새 판으로 이었다 · kept 하던 판을 끝까지 · waiting 하던 판이 닫혀 남은 꼭지를 아직 못 연다. 없으면 키도 없다 */
      edition?: 'moved' | 'kept' | 'waiting' }
  | { kind: 'outside'; cell: CellId; itemsPerWeek: number }
/**
 * 이번 주 계획 칸마다 할 것 — 품목을 놓은 줄은 다음 꼭지(이번 주에 남은 수만큼) · 아닌 줄은 「앱 밖에서 — 유형 · 문항 수」.
 * 듣기 칸도 앱 밖이다. 품목이 놓인 줄이 하나도 없으면 null(화면이 지금과 같다)
 */
export function weekTasksOf(lines: PlanLine[], progress: { cells: { cell: CellId; lessons?: { done: number; planned: number } }[] } | null, lessons: Record<string, LessonRow[]>, editions: readonly EditionNote[] = []): WeekTask[] | null {
  if (!progress || !lines.some((l) => l.material === 'bank_product' && l.product && !l.closed)) return null
  return progress.cells.map((c): WeekTask => {
    const line = lines.find((l) => l.cell === c.cell)
    if (line?.material === 'bank_product' && line.product) {
      const rows = lessons[line.product.id] ?? []
      const doneThisWeek = c.lessons?.done ?? 0
      const left = Math.max(0, line.product.lessonsPerWeek - doneThisWeek)
      const note = editions.find((n) => n.cell === c.cell && (n.kind === 'moved' ? n.to : n.productId) === line.product!.id)
      // 하던 판의 꼭지를 모두 마쳤으면 알릴 것이 없다(새 판은 계획 줄의 교재 목록에 보인다)
      const allDone = rows.length > 0 && rows.every((r) => r.done)
      const edition = !note ? null : note.kind === 'moved' ? 'moved' : allDone ? null : rows.every((r) => r.closed) ? 'waiting' : 'kept'
      return { kind: 'bank', cell: c.cell, productId: line.product.id, title: line.product.title, perWeek: line.product.lessonsPerWeek, doneThisWeek, next: rows.filter((r) => !r.done && !r.closed).slice(0, left), total: rows.length, finished: rows.filter((r) => r.done).length, ...(edition ? { edition } : {}) }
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
  /** 지문의 실제 시험 띠가 이 기준에 맞는가(S45 §3 · CSAT_MAP_BAND_FIT=1 이고 띠 값이 충분할 때만 있다 — 없으면 키도 없다) */
  band?: BandFitInfo
  /** 그 칸의 실제 기출 문항 가운데 이 교재 유형의 몫(S47 · CSAT_MAP_CELL_MIX=1 이고 이웃 단 교재일 때만 — 없으면 키도 없다) */
  mix?: CellMixFit
}
/** 칸에 한 번에 보이는 교재 수 — 나머지는 「더 보기」 */
export const OFFERS_SHOWN = 3

const taskOfFactoryType = (t: string) => (FACTORY_TYPE[t] ? taskOfType(FACTORY_TYPE[t]) : null)

/** 그 칸 근처(같은 과제 · 한 단계 안)에 닿는 공장 유형 — 은행 조회에 넘긴다(정확 + 이웃) */
export function itemTypesNearCell(cell: CellId, rule?: TypeRule | null): string[] {
  const p = parseCell(cell)
  if (!p) return []
  return Object.keys(FACTORY_TYPE).filter((t) => { const l = nearestLevel(t, p.level, rule); return taskOfFactoryType(t) === p.task && l !== null && Math.abs(l - p.level) <= 1 })
}
/** 한 단계 이웃 칸에만 닿는 유형(정확히 닿는 유형은 없다) — 0 일 때 「이 칸은 … 가운데 덜/더 틀리는 문항들」 */
function neighbourTypes(cell: CellId, rule?: TypeRule | null): { easier: string[]; harder: string[] } {
  const p = parseCell(cell)
  if (!p) return { easier: [], harder: [] }
  const at = (d: number) => Object.keys(FACTORY_TYPE).filter((t) => taskOfFactoryType(t) === p.task && nearestLevel(t, p.level, rule) === p.level + d)
  return { easier: at(-1), harder: at(1) }
}

/** 교재가 칸에 붙는 꼴 — 기준 · 과제가 다르거나 두 단계 이상 다른 유형이 들었으면 null(보이지 않음) */
export function fitOf(o: Pick<BankOffer, 'basis' | 'mapTask' | 'itemTypes'>, basis: Basis, cell: CellId, byBasis = false): { fit: Fit; share: number; tier: 'exact' | 'neighbor' } | null {
  const p = parseCell(cell)
  if (!p || o.basis !== basis || o.mapTask !== p.task || !o.itemTypes.length) return null
  const rule: TypeRule | null = byBasis ? { basis, byBasis } : null
  const diffs: number[] = []
  for (const t of o.itemTypes) {
    const l = nearestLevel(t, p.level, rule)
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
/**
 * 같은 칸에 같은 이름의 권이 둘 이상이면 학습자가 가를 수 있게 이름 끝에 「 · n권」 을 붙인다(V 21:05 — 고1 V2-D3 두 권이 같은 이름).
 * 차례 = 판(edition) 오름차순 · 같으면 받은 차례(RPC 의 created_at 순 = 연 차례 · 결정적). 이름이 하나뿐인 권은 그대로. 제자리에서 고친다.
 */
export function numberSameTitles<T extends { id: string; title: string; edition: number }>(xs: T[]): T[] {
  const groups = new Map<string, T[]>()
  for (const o of xs) groups.set(o.title, [...(groups.get(o.title) ?? []), o])
  for (const g of groups.values()) {
    if (g.length < 2) continue
    // 판이 같으면 받은 차례 = 연 차례(bank_products_for 가 edition · created_at · id 로 정렬해 준다 — V 09:15 · id 차례는 새 권을 1권으로 만들었다)
    const at = new Map(xs.map((o, i) => [o, i]))
    ;[...g].sort((a, b) => a.edition - b.edition || at.get(a)! - at.get(b)!).forEach((o, i) => { o.title = `${o.title} · ${i + 1}권` })
  }
  return xs
}
/**
 * 그 칸에서 학습자에게 보이는 권 이름 — offersForCell 과 같이 「 · n권」 번호를 붙인 이름(저장 · 카드 제목이 목록과 같게 · V 08:45).
 * 그 칸에 맞지 않는 권이면 원래 이름.
 */
export function shownTitleOf(found: BankOffer[], basis: Basis, cell: CellId, productId: string, byBasis = false): string | null {
  const seen = new Set<string>()
  const fitted: { id: string; title: string; edition: number }[] = []
  for (const o of found) {
    if (seen.has(o.id) || !fitOf(o, basis, cell, byBasis)) continue
    seen.add(o.id)
    fitted.push({ id: o.id, title: o.title, edition: o.edition })
  }
  numberSameTitles(fitted)
  return fitted.find((o) => o.id === productId)?.title ?? found.find((o) => o.id === productId)?.title ?? null
}
export function offersForCell(found: BankOffer[], basis: Basis, cell: CellId, finished: ReadonlySet<string> = new Set(), byBasis = false): CellOffer[] {
  const seen = new Set<string>()
  const fitted: CellOffer[] = []
  for (const o of found) {
    if (seen.has(o.id)) continue
    const f = fitOf(o, basis, cell, byBasis)
    if (!f) continue
    seen.add(o.id)
    fitted.push({ ...o, ...f, finished: finished.has(o.id), next: false })
  }
  numberSameTitles(fitted)
  const sort = (xs: CellOffer[]) => [...xs].sort((a, b) => Number(a.finished) - Number(b.finished) || FIT_ORDER[a.fit] - FIT_ORDER[b.fit] || BAND_ORDER[a.passageBand] - BAND_ORDER[b.passageBand] || b.edition - a.edition)
  const exact = sort(fitted.filter((o) => o.tier === 'exact'))
  const near = sort(fitted.filter((o) => o.tier === 'neighbor'))
  if (exact.length === 0) return near
  if (exact.every((o) => o.finished)) return [...exact, ...near.map((o) => ({ ...o, next: true }))]
  return exact
}

const typeList = (types: string[]) => [...new Set(types.map(typeLabel))].join(' · ') // 이름으로 거른다 — vocab · vocab_choice 는 둘 다 「어휘」
/** 이웃 교재의 짧은 말 — 교재 유형이 칸 유형과 같으면 「같은 유형(…)의 한 단계 어려운 난도 교재」, 다르면 「같은 과제의 한 단계 어려운 유형(…) 교재」(F 17단계 · 칸 카드와 계획 줄이 같은 말) */
export function neighborKindSays(o: Pick<CellOffer, 'fit' | 'itemTypes'> & { mix?: CellMixFit }, cell: CellId, rule?: TypeRule | null): string | null {
  if (o.fit !== 'harder' && o.fit !== 'easier') return null
  const way = o.fit === 'harder' ? '어려운' : '쉬운'
  // 칸 유형은 규칙 표(itemTypesForCell)나 그 칸 실제 기출의 유형 섞임(mix — 절반 넘게 같은 유형)으로 안다(F 17단계 재검: 화면은 mix 로만 알았다)
  const sameType = typeList(o.itemTypes) !== '' && ((o.mix?.share ?? 0) >= 0.5 || o.itemTypes.every((t) => new Set(itemTypesForCell(cell, rule).map(typeLabel)).has(typeLabel(t))))
  return sameType ? `같은 유형(${typeList(o.itemTypes)})의 한 단계 ${way} 난도 교재` : `같은 과제의 한 단계 ${way} 유형(${typeList(o.itemTypes)}) 교재`
}
/** 교재 곁의 말 — 붙는 꼴마다(S30 §2-3). 「딱 맞는」 · 「추천」 은 쓰지 않는다 */
export function fitSays(o: Pick<CellOffer, 'fit' | 'itemTypes' | 'next' | 'units' | 'lessonsPerUnit'> & { band?: BandFitInfo; mix?: CellMixFit }, cell: CellId, rule?: TypeRule | null): string {
  const says = o.mix ? `${typeFitSays(o, cell, rule)} ${mixFitSays(o.mix)}` : typeFitSays(o, cell, rule)
  return o.band ? `${says} ${bandSays(o.band)}` : says
}
function typeFitSays(o: Pick<CellOffer, 'fit' | 'itemTypes' | 'next' | 'units' | 'lessonsPerUnit'> & { mix?: CellMixFit }, cell: CellId, rule?: TypeRule | null): string {
  const p = parseCell(cell)
  const lv = (t: string) => (p ? (nearestLevel(t, p.level, rule) ?? p.level) - p.level : 0)
  const lead = o.next ? '이 칸의 교재를 다 풀었어요. 다음에 해 볼 수 있는 것 — ' : '이 칸에 맞춘 교재는 아직 없어요. '
  if (o.fit === 'exact') return BANK_NOTE
  // 교재 유형 이름이 이 칸 유형 이름과 같으면 다른 것은 유형이 아니라 난도 단계다(F 17단계 낮음)
  if (o.fit === 'harder') return `${lead}이것은 ${neighborKindSays(o, cell, rule)}예요. 많이 틀려도 이 칸의 상태는 바뀌지 않아요. AI 검수만 거쳤어요.`
  if (o.fit === 'easier') return `${lead}이것은 ${neighborKindSays(o, cell, rule)}예요. 다 맞혀도 이 칸이 채워진 것은 아니에요 — 칸은 시험 기록으로만 바뀌어요. AI 검수만 거쳤어요.`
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
/**
 * 같은 칸의 새 판을 작업 A 가 만들고 있는 칸(S46 §1-4 · `_f/B_EVAL_LOOP.md` §3 의 17권 — 2026-11-18). 여기 있는 칸에서만 「새 판 준비 중」 이라고 말한다
 * — 만들지 않는 칸에 「준비 중」 을 약속하지 않는다(S37). 새 판이 열리면 그 칸은 이 목록에서 뺀다(열린 교재가 목록에 보이므로 말이 겹치지 않게).
 */
// S49: 새 판이 열린 칸을 뺐다 — 고1 R3-D2(2권째 0e7b8b3b) · 고2 R3-D3(제목 · 요약 54a82af3) · 고3 · 수능 R3-D2(2권째 c8eae1a2) · R4-D3(함축 16e9bfcd)
// LONG_B 후속: 고2 E2-D1(내용 일치 6a6d18f9 · A LONG_A 2단계에서 엶)
export const NEW_EDITION_CELLS: Record<Basis, readonly CellId[]> = {
  g1: ['R3-D1', 'R4-D2'],
  g2: ['R2-D3', 'R2-D2', 'E2-D2', 'V2-D3', 'R5-D1'],
  kice3: ['R3-D1', 'R2-D3', 'E2-D1', 'V2-D3', 'R5-D1'],
}
/** 그 칸의 교재를 다 풀었고(한 권 이상 끝남 · 아직 안 푼 교재 없음) 작업 A 가 새 판을 만드는 칸일 때만 그 사실 한 줄 */
export function newEditionSays(basis: Basis, cell: CellId, offers: readonly Pick<CellOffer, 'finished'>[]): string | null {
  if (!NEW_EDITION_CELLS[basis].includes(cell) || offers.length === 0 || offers.some((o) => !o.finished)) return null
  return '이 칸의 새 교재를 만들고 있어요 — 나오면 이 줄에 보여요. 그동안은 위처럼 이어 가요.'
}

/**
 * 그 칸의 교재를 모두 풀었고 다음에 해 볼 교재(이웃)도 없을 때(S45 · 평가 고리 ④) — 막다른 길이 아니라 다음 길을 말한다.
 * 교재 풀이는 칸 상태에 들어가지 않으므로(정본 규칙 7) 「다 풀었다」 가 「채워졌다」 가 아니라는 것도 함께 말한다.
 */
export const allDoneOf = (offers: readonly Pick<CellOffer, 'finished' | 'next'>[]) => offers.length > 0 && offers.every((o) => o.finished) && !offers.some((o) => o.next)
export function allDoneSays(cell: CellId, itemsPerWeek: number, rule?: TypeRule | null): string {
  const exact = itemTypesForCell(cell, rule)
  const what = exact.length ? `이 칸의 유형(${typeList(exact)})을` : '이 칸의 기출을'
  return `이 칸의 교재를 다 풀었어요. 다음 교재는 아직 없어요 — 「교재 빼기」 를 누르면 이 줄은 앱 밖에서 ${what} 주 ${itemsPerWeek}문항 연습하는 줄로 이어 가요. 칸이 채워졌는지는 다음 응답지로 봐요.`
}

/**
 * 교재를 만들지 않기로 정한 칸(작업 A `_f/A_TO_B_s65-cells-20261121.md` · B 결정 2026-11-21) — 표시만 · 칸 상태 · 판정 · 계획 배분은 그대로.
 *   none          교재 없는 칸 — 정확 유형(지칭)은 원장 길 유형이 칸에 붙지 않고 띠 맞는 이야기 글도 없다. 앱 밖 기출로 연습.
 *   neighbor_only 이웃 품목만 — 정확 유형이 없어 같은 과제의 한 단계 이웃 유형 교재로만 잇는다(나오면 이 줄에 이웃 교재가 보인다).
 *   고1 R3-D1(주장) — 고1 띠 주장 문항이 14/16 뿐(당위 표현 글 소진 · 초안 da218585 · 작업 N1 2026-11-22) → 이웃 품목(주제 · 요지 R3-D2 권) 확정.
 */
export const CELL_BOOK_PLAN: Partial<Record<Basis, Partial<Record<CellId, 'none' | 'neighbor_only'>>>> = {
  // N 11-22 밤: 계획에 들어오는데(받는 칸 사실 셈 · 목표 1~8) 정확 유형 권이 은행에 없는 칸 넷 → 이웃만 — 고1 V2-D2 · 고2 V2-D4 · 고3 R3-D1 · 고3 V2-D2(이웃 권은 cell-book-plan 시험에 고정)
  g1: { 'R1-D2': 'none', 'R4-D2': 'neighbor_only', 'E2-D2': 'neighbor_only', 'R3-D1': 'neighbor_only', 'V2-D2': 'neighbor_only' },
  g2: { 'R1-D2': 'none', 'R4-D2': 'neighbor_only', 'E2-D2': 'neighbor_only', 'V2-D4': 'neighbor_only' },
  // 고3 이웃만 — `_f/B_EMPTY_CELLS_20261121.md` §1 8~10행(정확 유형 없음 · 학습자 수요 0 · 11-21 B 결정)
  kice3: { 'R2-D4': 'neighbor_only', 'S2-D2': 'neighbor_only', 'S2-D4': 'neighbor_only', 'R3-D1': 'neighbor_only', 'V2-D2': 'neighbor_only' },
}
export const cellBookPlan = (basis: Basis | null | undefined, cell: CellId) => (basis ? CELL_BOOK_PLAN[basis]?.[cell] ?? null : null)
const BOOK_PLAN_HEAD = {
  none: '이 칸은 교재를 만들지 않는 칸이에요(교재 없는 칸 — 이 칸의 문항은 시험과 같은 길이의 이야기 글로만 맞게 만들 수 있는데, 그런 글이 아직 모이지 않았어요).',
  neighbor_only: '이 칸에 꼭 맞춘 교재는 만들지 않고, 같은 과제의 한 단계 이웃 유형 교재로 이어 가요 — 그 교재가 나오면 이 줄에 보여요.',
} as const
export function noOfferSays(cell: CellId, itemsPerWeek: number, rule?: TypeRule | null, basis?: Basis | null): string {
  const exact = itemTypesForCell(cell, rule)
  const plan = cellBookPlan(basis, cell)
  const head = plan ? BOOK_PLAN_HEAD[plan] : '이 칸에 맞는 교재가 아직 없어요.'
  if (exact.length) return `${head} 앱 밖에서 이 칸의 유형(${typeList(exact)})을 주 ${itemsPerWeek}문항 연습하고 「한 것 표시」 를 해요.`
  const { easier, harder } = neighbourTypes(cell, rule)
  const fact = harder.length ? ` 이 칸은 ${typeList(harder)} 가운데 쉬운 편(오답률이 낮은 편) 문항들이에요.` : easier.length ? ` 이 칸은 ${typeList(easier)} 가운데 어려운 편(오답률이 높은 편) 문항들이에요.` : ''
  return `${head}${fact} 앱 밖에서 이 칸의 기출을 주 ${itemsPerWeek}문항 연습하고 「한 것 표시」 를 해요.`
}

// ── 띠 맞춤(S45 §3 · CSAT_MAP_BAND_FIT=1 일 때만 · engine.ts bandFitOn) ─────────────────────────────
// 교재 지문마다 작업 A 의 「실제 시험 띠」(source_ledger_span_band · 잣대 exam-band-2.1)를 읽어, 그 분포가 학습자 기준의 띠에 맞는지 말한다.
// 붙는 꼴(fit · 유형 단계)과 따로다 — 교재를 고르는 규칙 B · 칸 상태 · 판정에 들어가지 않고 곁의 말에만 덧붙는다.
// 띠 값이 없거나 적은 교재(띠를 잰 지문이 절반 미만)는 아무 말도 더하지 않는다(지금 그대로).

/** 실제 시험 띠 — 낮은 것부터. below = 고1 학평보다 쉬움 · top = 고3 학평 · 평가원 모의 · 수능 띠 · above = 수능보다 어려움 */
export type ExamBand = 'below' | 'hak1' | 'hak2' | 'top' | 'above'
export const EXAM_BANDS: readonly ExamBand[] = ['below', 'hak1', 'hak2', 'top', 'above']
/**
 * 기준 → 그 기준의 시험 띠. 출처: 띠 표 제안 원문(`_g/census/out/exam-band/PROPOSAL_ledger_band.sql` 29행 ·
 * 표 정의 `supabase/migrations/20261118150000_source_ledger_span_band.sql` 의 근거) — 「LEDGER_LEVEL_FOR_BASIS 대신 { g1:'hak1', g2:'hak2', kice3:'top' } 를 이 표의 exam_band 로 본다」.
 * 같은 원문 11행: top = 고3·수능 띠(고3 학평 · 평가원 모의 · 수능).
 */
export const BAND_OF_BASIS: Readonly<Record<Basis, ExamBand>> = { g1: 'hak1', g2: 'hak2', kice3: 'top' }
const BAND_RANK: Record<ExamBand, number> = { below: 0, hak1: 1, hak2: 2, top: 3, above: 4 }
/** 이 몫 이상의 지문에 띠 값이 있어야 말한다 */
export const BAND_MIN_COVERAGE = 0.5

/** same 이 기준에 맞음 · lower 한 단계 아래 · higher 한 단계 위 · spread 한쪽으로 모이지 않음 */
export type BandFit = 'same' | 'lower' | 'higher' | 'spread'
export interface BandFitInfo {
  fit: BandFit
  /** 교재의 지문(문항) 수 · 그 가운데 띠를 잰 수 */
  total: number; banded: number
  /** 잰 지문 가운데 기준 띠 · 그보다 아래 · 위 */
  same: number; lower: number; higher: number
}
/** 품목 하나의 띠 세기 — 띠 값이 없는 지문은 none */
export interface ProductBandCount { total: number; bands: Partial<Record<ExamBand, number>> }

/**
 * 띠 분포 → 이 기준에 맞는가(순수). 잰 지문이 절반 미만이면 null(말하지 않음).
 * 잰 지문의 절반 이상이 기준 띠면 same · 아니면 한 단계 아래 띠가 절반 이상이면 lower · 한 단계 위면 higher · 그 밖은 spread.
 */
export function bandFitOf(count: ProductBandCount, basis: Basis): BandFitInfo | null {
  const target = BAND_RANK[BAND_OF_BASIS[basis]]
  let banded = 0, same = 0, lower = 0, higher = 0, below1 = 0, above1 = 0
  for (const b of EXAM_BANDS) {
    const n = count.bands[b] ?? 0
    if (!Number.isInteger(n) || n <= 0) continue
    const d = BAND_RANK[b] - target
    banded += n
    if (d === 0) same += n
    else if (d < 0) { lower += n; if (d === -1) below1 += n }
    else { higher += n; if (d === 1) above1 += n }
  }
  const total = Math.max(count.total, banded)
  if (banded === 0 || banded < total * BAND_MIN_COVERAGE) return null
  const fit: BandFit = same * 2 >= banded ? 'same' : below1 * 2 >= banded ? 'lower' : above1 * 2 >= banded ? 'higher' : 'spread'
  return { fit, total, banded, same, lower, higher }
}

/** 띠의 말 — 짧게. 잰 지문 수를 함께 밝힌다 */
export function bandSays(b: BandFitInfo): string {
  const of = `(지문 ${b.total}편 가운데 ${b.banded}편을 잰 값)`
  if (b.fit === 'same') return `지문은 이 기준의 시험 수준에 맞아요${of}.`
  if (b.fit === 'lower') return `지문은 이 기준보다 한 단계 아래 시험 수준이에요${of}.`
  if (b.fit === 'higher') return `지문은 이 기준보다 한 단계 위 시험 수준이에요${of}.`
  return `지문의 시험 수준이 고르지 않아요 — 이 기준 ${b.same}편 · 아래 ${b.lower}편 · 위 ${b.higher}편${of}.`
}

/** bank_product_bands 의 행(product_id · exam_band(없으면 null) · n) → 품목별 세기. 꼴이 맞지 않는 행은 버린다 */
export function productBandCountsOf(rows: Row[]): Record<string, ProductBandCount> {
  const out: Record<string, ProductBandCount> = {}
  for (const r of rows) {
    const n = int(r.n)
    if (typeof r.product_id !== 'string' || !UUID.test(r.product_id) || !n || n < 0) continue
    const band = r.exam_band
    if (band !== null && band !== undefined && !(EXAM_BANDS as readonly unknown[]).includes(band)) continue
    const c = (out[r.product_id] ??= { total: 0, bands: {} })
    c.total += n
    if (band) c.bands[band as ExamBand] = (c.bands[band as ExamBand] ?? 0) + n
  }
  return out
}

/** 칸마다의 교재에 띠 맞춤을 붙인다(순수). 말할 것이 없는 교재는 그대로(키도 붙이지 않는다) */
export function withBandFit(offers: Record<string, CellOffer[]>, counts: Record<string, ProductBandCount>, basis: Basis): Record<string, CellOffer[]> {
  const out: Record<string, CellOffer[]> = {}
  for (const [cell, xs] of Object.entries(offers)) {
    out[cell] = xs.map((o) => {
      const c = counts[o.id]
      const band = c ? bandFitOf(c, basis) : null
      return band ? { ...o, band } : o
    })
  }
  return out
}

// ── 칸의 실제 기출 유형 구성(S47 · CSAT_MAP_CELL_MIX=1 일 때만 · engine.ts cellMixOn) ─────────────────────────
// 「정확히 맞는 교재 유형이 없는 칸」(R3-D1 · R2-D2 · R4-D2 · E2 …)은 유형 평균 단계로는 이웃만 닿지만, 그 칸의 실제 기출 문항은 대부분 그 이웃 유형의
// 덜(더) 틀리는 문항이다(예: 고3 · 수능 R3-D1 = 주장 · 요지 93%). 그 사실을 곁의 말에만 덧붙인다 — 교재를 고르는 규칙 B · 붙는 꼴(fit) · 칸 상태 · 판정은 그대로다.
// 자료 = cell-type-mix.data.json(개발 DB 의 응답 통계 단계 문항 3,528 · 2026-11-18). 유형 평균 대신 이 구성으로 「정확」 을 가르는 것은 정본을 바꾸므로 제안만(_f/B_CELL_TYPE_COVERAGE.md §3).

/** 평가원 유형 이름 — 공장 유형이 아닌 것까지(칸 구성을 말할 때) */
const KICE_TYPE_LABEL: Readonly<Record<string, string>> = {
  ...Object.fromEntries(Object.entries(FACTORY_TYPE).map(([f, k]) => [k, FACTORY_TYPE_LABEL[f]])),
  'R-NOTICE': '안내문', 'R-FACT': '내용 일치', 'R-CHART': '도표', 'X-FACT': '장문 내용 일치', 'X-REFER': '장문 지칭', 'X-ORDER': '장문 순서',
  'X-TITLE': '장문 제목', 'X-VOCAB': '장문 어휘', 'X-BLANK': '장문 빈칸', 'X-BLANK2': '장문 빈칸(두 개)', 'R-BLANK2': '빈칸(두 개)',
}
export const kiceTypeLabel = (t: string) => KICE_TYPE_LABEL[t] ?? t
/** 칸 구성을 말하는 최소 기출 문항 수 — 이보다 적으면 말하지 않는다 */
export const MIX_MIN_ITEMS = 8
const MIX = (mixData as unknown as { cells: Record<string, Record<string, Record<string, number>>> }).cells
/** 그 기준 · 칸의 실제 기출 문항 유형 구성(많은 순) */
export function cellTypeMix(basis: Basis, cell: CellId): { type: string; n: number; share: number }[] {
  const m = MIX[basis]?.[cell] ?? {}
  const total = Object.values(m).reduce((a, n) => a + n, 0)
  return Object.entries(m).map(([type, n]) => ({ type, n, share: n / total })).sort((a, b) => b.n - a.n || a.type.localeCompare(b.type))
}
const pct = (x: number) => `${Math.round(x * 100)}%`
/** 칸 구성 한 줄 — 「이 칸의 실제 기출 문항(n개)은 주장 51% · 요지 42% …」(10% 이상만 · 셋까지). 문항이 적으면 null */
export function cellMixSays(basis: Basis, cell: CellId): string | null {
  const mix = cellTypeMix(basis, cell)
  const total = mix.reduce((a, m) => a + m.n, 0)
  if (total < MIX_MIN_ITEMS) return null
  const top = mix.filter((m) => m.share >= 0.1).slice(0, 3)
  const rest = 1 - top.reduce((a, m) => a + m.share, 0)
  return `이 칸의 실제 기출 문항(${total}개)은 ${top.map((m) => `${kiceTypeLabel(m.type)} ${pct(m.share)}`).join(' · ')}${rest >= 0.005 ? ` · 그 밖 ${pct(rest)}` : ''}예요 — 앱 밖에서 연습할 때 이 유형의 기출을 골라요.`
}
/** 이웃 단 교재가 그 칸의 실제 기출에서 차지하는 몫 */
export interface CellMixFit { share: number; examItems: number; types: string[] }
export function cellMixFitOf(o: Pick<BankOffer, 'itemTypes'>, basis: Basis, cell: CellId): CellMixFit | null {
  const mix = cellTypeMix(basis, cell)
  const examItems = mix.reduce((a, m) => a + m.n, 0)
  if (examItems < MIX_MIN_ITEMS) return null
  const kice = new Set(o.itemTypes.map((t) => FACTORY_TYPE[t]).filter(Boolean))
  const share = mix.filter((m) => kice.has(m.type)).reduce((a, m) => a + m.n, 0) / examItems
  return { share, examItems, types: [...new Set(o.itemTypes)] }
}
/** 이웃 교재 곁에 덧붙는 말 — 그 칸의 실제 기출이 이 유형인지(유형 평균 단계와 다른 사실) */
export function mixFitSays(m: CellMixFit): string {
  if (m.share >= 0.5) return `다만 이 칸의 실제 기출 문항 ${m.examItems}개 가운데 ${pct(m.share)}가 이 교재와 같은 유형(${typeList(m.types)})이에요 — 같은 유형 가운데 이 칸 난도의 문항이에요.`
  if (m.share >= 0.2) return `이 칸의 실제 기출 문항 ${m.examItems}개 가운데 ${pct(m.share)}가 이 교재와 같은 유형(${typeList(m.types)})이에요.`
  return `이 칸의 실제 기출 문항에는 이 교재의 유형이 적어요(${m.examItems}개 가운데 ${pct(m.share)}).`
}
/** 이웃 단 교재에 칸 구성 몫을 붙인다(순수). 정확 단 · 말할 것이 없는 교재는 그대로(키도 붙이지 않는다) */
export function withCellMix(offers: Record<string, CellOffer[]>, basis: Basis): Record<string, CellOffer[]> {
  const out: Record<string, CellOffer[]> = {}
  for (const [cell, xs] of Object.entries(offers)) {
    out[cell] = xs.map((o) => {
      if (o.tier !== 'neighbor') return o
      const mix = cellMixFitOf(o, basis, cell as CellId)
      return mix ? { ...o, mix } : o
    })
  }
  return out
}
