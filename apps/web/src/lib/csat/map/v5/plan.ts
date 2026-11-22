// apps/web/src/lib/csat/map/v5/plan.ts
//
// 계획(설계서 §2⑤ · 정본 §2-5) — 순수 함수. 계획 한 줄 = 채울 칸 · 방법 · 자료 · 분량 · 확인 방법.
//   분량은 **운영 기준량**에서 시작한다(예측이 아니라 계획 기준 — 화면에도 그렇게 적는다). 학습자가 바꾼 값이 기준이 된다.
//   목표일에서 거꾸로 주차를 배분하고, 시간이 모자라면 숨기지 않는다: 배분된 비율과 선택지(시간 · 목표일 · 목표 등급 · 우선 칸).
//   안내(왜 틀렸을 가능성)는 4단계에서 붙는다 — 여기 방법 목록은 근거 없이도 고를 수 있는 기본 선택지다.

import type { GapCell } from './gap'
import { parseCell, taskOf, type CellId, type Level, type Section } from './definition'
import { FITS, type Fit } from './bank'
import { bookTitle } from './plain-words'

export type MethodId = 'basic' | 'evidence_first' | 'lower_level' | 'timed_set'
export interface MethodDef { id: MethodId; label: string; how: string; sections: Section[] }
/** 근거 없이도 학습자가 고를 수 있는 방법(운영 기준 — 효과 수치는 없다 · 정본 §3) */
export const METHODS: readonly MethodDef[] = [
  { id: 'basic', label: '기본 연습', how: '이 유형 · 이 난도의 기출을 풀고 틀린 문항의 해설을 읽어요', sections: ['reading', 'listening'] },
  { id: 'evidence_first', label: '근거 문장 먼저 짚기', how: '답을 고르기 전에 근거가 되는 문장을 먼저 짚고 풀어요', sections: ['reading'] },
  { id: 'lower_level', label: '난도 한 단계 아래부터', how: '같은 유형의 난도가 한 단계 낮은 문항부터 풀고 올라와요', sections: ['reading', 'listening'] },
  { id: 'timed_set', label: '시간 재고 묶어 풀기', how: '같은 유형 여러 문항을 시간을 재고 이어서 풀어요', sections: ['reading', 'listening'] },
]
export const methodOf = (id: MethodId) => METHODS.find((m) => m.id === id) ?? METHODS[0]
export const methodsForCell = (cell: CellId): MethodDef[] => {
  const p = parseCell(cell)!
  const section = taskOf(p.task).section
  return METHODS.filter((m) => m.sections.includes(section) && !(m.id === 'lower_level' && p.level === 1))
}

/** 운영 기준량(전부 「다시 맞출 것」 — 정본 §4) */
export const BASELINE = {
  /** 한 칸에 주당 푸는 문항 수 */
  itemsPerWeek: 8,
  /** 한 칸을 한 주기(2주) 한 뒤 점검한다 */
  weeksPerCell: 2,
  /** 문항당 분(풀이 + 해설) */
  minutesPerItem: { reading: 4, listening: 2 } as Record<Section, number>,
  /** 2주 점검 문항 수 */
  checkItems: 4,
  /** 「기초를 매일 조금씩」 하루 분량(분) */
  dailyBasicsMinutes: 10,
} as const

/** 은행 품목을 놓은 줄의 품목(S25 · F1 §3 K4) — 학습지도는 품목의 id · 제목 · 주당 꼭지 수만 적는다 */
/** 계획 줄의 교재 — fit 은 저장할 때 서버가 낸 붙는 꼴(S37 규칙 B · 굳은 계획이 「그때 무엇이라고 말했는지」 를 남긴다 · 옛 줄에는 없다) */
export interface ProductPick { id: string; title: string; lessonsPerWeek: number; fit?: Fit }
/** 꼭지 하나의 문항 수(F1 §3 K2) · 주당 꼭지 수의 범위와 기본값 */
export const LESSON_ITEMS = 2
export const LESSONS_PER_WEEK = { min: 1, max: 4, base: 4 } as const
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
/** 저장 · 입력에서 온 품목 값을 읽는다 — 형식이 맞지 않으면 null(그 줄은 기출 그대로) */
export function productPickOf(v: unknown): ProductPick | null {
  if (!v || typeof v !== 'object') return null
  const p = v as Record<string, unknown>
  const n = p.lessonsPerWeek
  if (typeof p.id !== 'string' || !UUID_RE.test(p.id) || typeof p.title !== 'string' || !p.title.trim() || p.title.length > 200) return null
  if (typeof n !== 'number' || !Number.isInteger(n) || n < LESSONS_PER_WEEK.min || n > LESSONS_PER_WEEK.max) return null
  const fit = typeof p.fit === 'string' && (FITS as readonly string[]).includes(p.fit) ? (p.fit as Fit) : undefined
  return { id: p.id, title: bookTitle(p.title), lessonsPerWeek: n, ...(fit ? { fit } : {}) }
}

export interface PlanLine {
  cell: CellId
  method: MethodId
  /** 자료 — 기출(앱 밖) 또는 은행 품목(꼭지를 앱에서 푼다) */
  material: 'past_items' | 'bank_product'
  /** material = bank_product 일 때만 — 주당 문항 = 주당 꼭지 × 2(LESSON_ITEMS) */
  product?: ProductPick
  itemsPerWeek: number
  weeks: number
  /** 확인 방법 */
  check: 'biweekly'
  /** 이 줄의 값이 운영 기준량 그대로인가, 학습자가 바꿨는가 */
  source: 'baseline' | 'learner'
  /** 학습자가 뺀 칸은 계획에 넣지 않는다(목록에는 남는다) */
  included: boolean
  /** 주기가 끝나 더 배분하지 않는 줄 — 지난 주의 기록으로만 남는다(굳은 계획) */
  closed?: boolean
}
export interface PlanChoice {
  cell: CellId
  method?: MethodId
  itemsPerWeek?: number
  included?: boolean
  /** 순서를 앞으로 당긴다(작을수록 먼저) */
  priority?: number
  /** 은행 품목을 놓는다(없으면 기출) */
  product?: ProductPick
}
export interface PlanGoal { targetDate: string; weeklyMinutes: number; dailyBasics: boolean }

/** 채울 칸 → 운영 기준량 계획 줄, 그 위에 학습자가 고른 것을 덮는다. 잘못된 방법 · 분량은 무시한다 */
export function planLines(order: Pick<GapCell, 'cell'>[], choices: PlanChoice[] = []): PlanLine[] {
  const byCell = new Map(choices.map((c) => [c.cell, c]))
  const lines = order.map((g, i): { line: PlanLine; rank: number } => {
    const ch = byCell.get(g.cell)
    const method = ch?.method && methodsForCell(g.cell).some((m) => m.id === ch.method) ? ch.method : 'basic'
    const amount = ch?.itemsPerWeek !== undefined && Number.isInteger(ch.itemsPerWeek) && ch.itemsPerWeek >= 1 && ch.itemsPerWeek <= 40 ? ch.itemsPerWeek : BASELINE.itemsPerWeek
    const included = ch?.included ?? true
    const product = ch?.product ? productPickOf(ch.product) : null
    const changed = method !== 'basic' || amount !== BASELINE.itemsPerWeek || !included || ch?.priority !== undefined || product !== null
    // 품목을 놓은 줄 — 주당 문항은 주당 꼭지 × 꼭지 문항 수로 정한다(학습자가 문항 수 대신 꼭지 수를 고른다)
    if (product) return { line: { cell: g.cell, method, material: 'bank_product', product, itemsPerWeek: product.lessonsPerWeek * LESSON_ITEMS, weeks: BASELINE.weeksPerCell, check: 'biweekly', source: 'learner', included }, rank: ch?.priority ?? 1000 + i }
    return { line: { cell: g.cell, method, material: 'past_items', itemsPerWeek: amount, weeks: BASELINE.weeksPerCell, check: 'biweekly', source: changed ? 'learner' : 'baseline', included }, rank: ch?.priority ?? 1000 + i }
  })
  return lines.sort((a, b) => a.rank - b.rank).map((x) => x.line)
}

export const minutesPerWeekOf = (line: PlanLine): number => line.itemsPerWeek * BASELINE.minutesPerItem[taskOf(parseCell(line.cell)!.task).section]

export interface WeekSlot { week: number; startsOn: string; cells: CellId[]; minutes: number; checkDue: CellId[] }
export interface Allocation {
  weeksAvailable: number
  weeklyMinutes: number
  /** 「기초를 매일 조금씩」 에 빠지는 주당 분 */
  basicsMinutes: number
  weeks: WeekSlot[]
  /** 배분된 칸 · 배분하지 못한 칸 */
  placed: CellId[]
  unplaced: CellId[]
  /** 배분된 비율(계획에 넣은 칸 기준) — 1 이면 모두 들어간다 */
  coverage: number
  /** 모자랄 때의 선택지 — 숨기지 않고 그대로 보여 준다 */
  options: { needWeeklyMinutes: number | null; needWeeks: number | null; canLowerTarget: boolean; dropCells: CellId[] }
}

const DAY = 86_400_000
const dateOnly = (iso: string) => iso.slice(0, 10)
/** asOf(실제 시점)에서 목표일까지의 온전한 주 수 */
export const weeksBetween = (asOf: string, targetDate: string): number => Math.max(0, Math.floor((Date.parse(`${dateOnly(targetDate)}T00:00:00Z`) - Date.parse(`${dateOnly(asOf)}T00:00:00Z`)) / (7 * DAY)))

/**
 * 주차 배분 — 순서대로, 주마다 시간이 남는 만큼 칸을 동시에 진행한다. 한 칸은 weeks 주 동안 이어지고 끝난 주에 점검이 걸린다.
 * 한 칸의 주당 분이 주간 시간 전체보다 크면 그 칸은 배분하지 못한다(분량을 줄이는 선택지가 뜬다).
 * opts(굳은 계획을 이번 주부터 다시 배분할 때): startWeek = asOf 가 속한 주의 번호(주차 번호를 이어 간다) ·
 *   weeksOverride = 이미 진행 중인 칸의 남은 주 수(주기를 처음부터 다시 시작하지 않는다). closed 줄은 배분하지 않는다.
 */
export function allocate(lines: PlanLine[], goal: PlanGoal, asOf: string, canLowerTarget: boolean, opts: { startWeek?: number; weeksOverride?: Record<string, number> } = {}): Allocation {
  const weeksAvailable = weeksBetween(asOf, goal.targetDate)
  const basicsMinutes = goal.dailyBasics ? BASELINE.dailyBasicsMinutes * 7 : 0
  const capacity = Math.max(0, goal.weeklyMinutes - basicsMinutes)
  const start = Date.parse(`${dateOnly(asOf)}T00:00:00Z`)
  const weeks: WeekSlot[] = Array.from({ length: weeksAvailable }, (_, i) => ({ week: i + (opts.startWeek ?? 1), startsOn: new Date(start + i * 7 * DAY).toISOString().slice(0, 10), cells: [], minutes: 0, checkDue: [] }))
  const todo = lines.filter((l) => l.included && !l.closed)
  const span = (l: PlanLine) => Math.max(1, opts.weeksOverride?.[l.cell] ?? l.weeks)
  const placed: CellId[] = [], unplaced: CellId[] = []
  for (const line of todo) {
    const need = minutesPerWeekOf(line), len = span(line)
    let at = -1
    for (let w = 0; w + len <= weeks.length; w++) {
      if (weeks.slice(w, w + len).every((s) => s.minutes + need <= capacity)) { at = w; break }
    }
    if (at < 0) { unplaced.push(line.cell); continue }
    for (let w = at; w < at + len; w++) { weeks[w].cells.push(line.cell); weeks[w].minutes += need }
    weeks[at + len - 1].checkDue.push(line.cell)
    placed.push(line.cell)
  }
  const totalNeed = todo.reduce((s, l) => s + minutesPerWeekOf(l) * span(l), 0)
  const maxLine = todo.reduce((m, l) => Math.max(m, minutesPerWeekOf(l)), 0)
  const short = unplaced.length > 0
  return {
    weeksAvailable, weeklyMinutes: goal.weeklyMinutes, basicsMinutes, weeks, placed, unplaced,
    coverage: todo.length ? placed.length / todo.length : 1,
    options: {
      // 지금 기간에 모두 넣으려면 필요한 주간 분(어림 — 총량을 주 수로 나눈 값과 가장 큰 한 칸 가운데 큰 쪽)
      needWeeklyMinutes: short && weeksAvailable > 0 ? Math.ceil(Math.max(totalNeed / weeksAvailable, maxLine) + basicsMinutes) : null,
      // 지금 시간으로 모두 넣으려면 필요한 주 수(어림)
      needWeeks: short && capacity >= maxLine && capacity > 0 ? Math.ceil(totalNeed / capacity) : null,
      canLowerTarget: short && canLowerTarget,
      dropCells: unplaced,
    },
  }
}

/** 주간 진행 — 계획한 문항 수 대비 실제로 푼 문항 수(그 주에 진행 중인 칸만) */
export function weeklyProgress(lines: PlanLine[], alloc: Allocation, week: number, solvedByCell: Record<string, number>, countable: (cell: CellId) => boolean = () => true): { planned: number; done: number; rate: number | null; byCell: { cell: CellId; planned: number; done: number }[] } {
  const slot = alloc.weeks.find((w) => w.week === week)
  // countable = 앱에서 풀 문항이 있는 칸만 진행률에 넣는다(듣기는 음원이 없어 앱에서 풀 수 없다 — 못 한 것으로 세지 않는다)
  const byCell = (slot?.cells ?? []).filter(countable).map((cell) => { const planned = lines.find((l) => l.cell === cell)?.itemsPerWeek ?? BASELINE.itemsPerWeek; return { cell, planned, done: Math.min(solvedByCell[cell] ?? 0, planned) } })
  const planned = byCell.reduce((s, c) => s + c.planned, 0), done = byCell.reduce((s, c) => s + c.done, 0)
  return { planned, done, rate: planned ? done / planned : null, byCell }
}

export const levelBelow = (cell: CellId): CellId | null => { const p = parseCell(cell)!; return p.level > 1 ? (`${p.task}-D${(p.level - 1) as Level}` as CellId) : null }
