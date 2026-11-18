// apps/web/src/lib/csat/map/v5/cells.ts
//
// 칸 상태 계산(정본 §1-4 · §1-5) — 순수 함수. 시각은 주입한다(시계를 읽지 않는다).
//   1. 실제 시점(takenAt) 순으로 본다. 입력 시각(enteredAt)은 계산에 쓰지 않는다 — 지난 시험을 나중에 넣어도 그 시점 자리에 들어간다.
//   2. 창: 실제 시점 기준 최근 시험 3회 또는 최근 8주 가운데 **센 문항이 더 많은 쪽**. 그 이전은 이력.
//   3. 「찍음」 표시 문항은 맞혔어도 정답으로 세지 않는다. 「못 풂」 · 답을 안 쓴 문항은 틀린 것으로 센다.
//   4. 찍음 표시를 받지 않은 기록은 「찍음 여부 모름」 으로 따로 센다(정오는 그대로).
//   5. 「전에 풀어 본 문항」 은 칸 상태에 넣지 않는다.
//   5-보. **칸 상태의 재료는 입력한 응답지(kind exam)뿐이다**(설계서 §0-보). 앱 풀이 · 기출분석 기록 · 교재 기록 · 참고 기록은 칸 상태를 바꾸지 않는다.
//   6. 센 문항이 3개 미만이면 「자료 부족」.

import { cellId, MIN_ITEMS, parseCell, SHAKY_RATE, STABLE_MIN_ITEMS, STABLE_RATE, WINDOW_DAYS, WINDOW_EXAMS, type CellId, type Level, type TaskId } from './definition'

export type Mark = 'none' | 'guess' | 'timeout'
/**
 * exam = 학습자가 입력한 응답지(수능 · 모의평가 · 고3 학력평가) — **칸 상태에 들어가는 유일한 종류**
 * reference = 참고 기록(고1 · 고2 학력평가 — 난도 단계의 척도가 달라 칸 상태에 넣지 않는다) · app / check = 앱 풀이(지금은 쓰지 않는다) · textbook = 교재 연습
 */
export type RecordKind = 'exam' | 'reference' | 'check' | 'app' | 'textbook'
/** 칸 상태에 들어가는 기록인가 */
export const countsForCells = (r: { kind: RecordKind }) => r.kind === 'exam'

/** 기준 키 — 어느 지도에 들어가는 기록인가. kice3 = 수능 · 모의평가 · 고3 학력평가(수능 기준 지도) · g2 / g1 = 그 학년 학력평가(학년별 독해 지도) */
export type Track = 'kice3' | 'g2' | 'g1'
export const TRACK_ORDER: readonly Track[] = ['g1', 'g2', 'kice3']
export interface RecordItem {
  /** 과제 구분 없이 한 덩어리로 세는 문항 — 학력평가 듣기(과제 대응이 없다). 고3 · 수능 기준에서는 과제 × 난도 칸에 들어가지 않는다 */
  lump?: 'hak_listening'
  /** 그 덩어리 문항의 단계(그 회차 · 그 학년 응답 통계 오답률의 대역) — 통계가 없으면 null. 학력평가 기준의 지도에서만 쓴다 */
  lumpLevel?: Level | null
  itemId: string | null
  task: TaskId | null
  level: Level | null
  correct: boolean
  mark: Mark
  seenBefore: boolean
}
export interface LearnerRecord {
  id: string
  /** 기준 키 — 없으면 kice3 */
  track?: Track
  kind: RecordKind
  /** 실제로 본/푼 시각(ISO) */
  takenAt: string
  /** 입력한 시각(ISO) — 저장 · 표시용. 계산에는 쓰지 않는다 */
  enteredAt: string
  /** 찍음/못 풂 표시를 받은 기록인가 — false 면 「찍음 여부 모름」 */
  marksAsked: boolean
  items: RecordItem[]
}

/** stable_few = 「안정(문항 적음)」(v5-canon-1.14 · S-7) — 0.75 이상인데 문항이 3~4개뿐. 안정으로 세지 않는다(채울 칸에 남고 「확인할 칸」 이다) */
export type CellState = 'stable' | 'stable_few' | 'shaky' | 'empty' | 'insufficient'
export interface CellStatus {
  cell: CellId
  task: TaskId
  level: Level
  /** 센 문항 수 · 정답으로 센 수 — 화면은 상태와 함께 항상 이 둘을 보여 준다 */
  n: number
  correct: number
  rate: number | null
  state: CellState
  /** 찍었다고 표시한 문항 수(그 가운데 맞힌 것은 정답에서 빠졌다) */
  guessed: number
  guessedCorrect: number
  /** 못 풀었다고 표시한 문항 수 */
  timedOut: number
  /** 찍음 표시를 받지 않은 기록에서 온 문항 수 — 「찍음 여부 모름」 */
  marksUnknown: number
  /** 이 칸에 문항을 보탠 기록 수 */
  records: number
}
export interface CellMap {
  asOf: string
  window: { rule: 'exams' | 'days' | 'none'; from: string | null; records: number; history: number }
  cells: Record<string, CellStatus>
}

const ms = (iso: string) => Date.parse(iso)
/** 실제 시점 순(같으면 id) — 결정적 */
export const byTakenAt = (a: LearnerRecord, b: LearnerRecord) => ms(a.takenAt) - ms(b.takenAt) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)

const countable = (it: RecordItem) => it.task !== null && it.level !== null && !it.seenBefore
export const stateOf = (n: number, correct: number): CellState =>
  n < MIN_ITEMS ? 'insufficient' : correct / n >= STABLE_RATE ? (n >= STABLE_MIN_ITEMS ? 'stable' : 'stable_few') : correct / n >= SHAKY_RATE ? 'shaky' : 'empty'

/** 창 고르기 — asOf 까지의 기출 기록 가운데 「최근 시험 3회부터」 와 「최근 8주」 중 센 문항이 더 많은 쪽 */
export function windowOf(records: LearnerRecord[], asOf: string, windowExams: number = WINDOW_EXAMS): { rule: 'exams' | 'days' | 'none'; from: string | null; inWindow: LearnerRecord[]; history: LearnerRecord[] } {
  const until = ms(asOf)
  const usable = records.filter((r) => countsForCells(r) && ms(r.takenAt) <= until).sort(byTakenAt)
  if (usable.length === 0) return { rule: 'none', from: null, inWindow: [], history: [] }
  const exams = usable
  const examFrom = exams.length ? ms(exams[Math.max(0, exams.length - windowExams)].takenAt) : null
  const dayFrom = until - WINDOW_DAYS * 86_400_000
  const size = (from: number | null) => (from === null ? -1 : usable.filter((r) => ms(r.takenAt) >= from).reduce((s, r) => s + r.items.filter(countable).length, 0))
  const byExams = size(examFrom), byDays = size(dayFrom)
  const rule: 'exams' | 'days' = byExams >= byDays ? 'exams' : 'days'
  const from = rule === 'exams' ? examFrom! : dayFrom
  return { rule, from: new Date(from).toISOString(), inWindow: usable.filter((r) => ms(r.takenAt) >= from), history: usable.filter((r) => ms(r.takenAt) < from) }
}

/** asOf 시점의 칸 상태 — 기록이 한 문항도 없는 칸은 결과에 없다(화면은 「자료 부족 · 0문항」 으로 그린다) */
export function cellMap(records: LearnerRecord[], asOf: string, windowExams: number = WINDOW_EXAMS): CellMap {
  const w = windowOf(records, asOf, windowExams)
  const cells: Record<string, CellStatus> = {}
  for (const r of w.inWindow) {
    const touched = new Set<string>()
    for (const it of r.items) {
      if (!countable(it)) continue
      const id = cellId(it.task!, it.level!)
      const c = (cells[id] ??= { cell: id, task: it.task!, level: it.level!, n: 0, correct: 0, rate: null, state: 'insufficient', guessed: 0, guessedCorrect: 0, timedOut: 0, marksUnknown: 0, records: 0 })
      c.n++
      if (it.mark === 'guess') { c.guessed++; if (it.correct) c.guessedCorrect++ }
      if (it.mark === 'timeout') c.timedOut++
      if (!r.marksAsked) c.marksUnknown++
      // 찍은 문항은 맞혔어도 정답으로 세지 않는다 · 못 푼 문항은 틀린 것
      if (it.correct && it.mark === 'none') c.correct++
      touched.add(id)
    }
    for (const id of touched) cells[id].records++
  }
  for (const c of Object.values(cells)) { c.rate = c.n ? c.correct / c.n : null; c.state = stateOf(c.n, c.correct) }
  return { asOf, window: { rule: w.rule, from: w.from, records: w.inWindow.length, history: w.history.length }, cells }
}

/** 한 덩어리 칸 — 과제를 가르지 못하는 문항 묶음(학력평가 듣기). 칸 상태와 같은 창 · 같은 세는 규칙. 평가원 듣기 3과제 칸과 섞지 않는다 */
export interface LumpStatus { n: number; correct: number; rate: number | null; state: CellState; guessed: number; guessedCorrect: number; timedOut: number; marksUnknown: number; records: number }
export function lumpStatus(records: LearnerRecord[], asOf: string, lump: NonNullable<RecordItem['lump']>): LumpStatus | null {
  const out: LumpStatus = { n: 0, correct: 0, rate: null, state: 'insufficient', guessed: 0, guessedCorrect: 0, timedOut: 0, marksUnknown: 0, records: 0 }
  for (const r of windowOf(records, asOf).inWindow) {
    const mine = r.items.filter((it) => it.lump === lump && !it.seenBefore)
    if (mine.length === 0) continue
    out.records++
    for (const it of mine) {
      out.n++
      if (it.mark === 'guess') { out.guessed++; if (it.correct) out.guessedCorrect++ }
      if (it.mark === 'timeout') out.timedOut++
      if (!r.marksAsked) out.marksUnknown++
      if (it.correct && it.mark === 'none') out.correct++
    }
  }
  if (out.n === 0) return null
  out.rate = out.correct / out.n; out.state = stateOf(out.n, out.correct)
  return out
}

/**
 * 그 기준의 지도에 들어가는 기록으로 다시 가른다(S12) — **한 학습자가 여러 기준의 응답지를 넣어도 각 기준의 지도에만 들어간다.**
 *   그 기준의 응답지 → exam · 다른 기준의 응답지 → reference(이 기준의 칸 상태 · 채울 칸 · 전망에 들어가지 않는다)
 *   학력평가 기준(g1 · g2)에서는 듣기 덩어리 문항을 L0 칸(단계 = 그 회차 응답 통계의 대역)으로 놓는다 — 단계를 모르는 문항은 세지 않는다.
 *   고3 · 수능 기준에서는 아무것도 바꾸지 않는다(고1 · 고2 응답지는 이미 reference 다).
 */
export function recordsForBasis(records: LearnerRecord[], basis: Track): LearnerRecord[] {
  if (basis === 'kice3') return records
  return records.map((r) => {
    if (r.kind !== 'exam' && r.kind !== 'reference') return r
    if ((r.track ?? 'kice3') !== basis) return { ...r, kind: 'reference' as const }
    return { ...r, kind: 'exam' as const, items: r.items.map((it) => (it.lump === 'hak_listening' ? { ...it, lump: undefined, task: 'L0' as TaskId, level: it.lumpLevel ?? null } : it)) }
  })
}

/** 학년별 지도에 넣을 기록 — 그 기준 키의 기록만 골라 응답지로 본다(수능 기준 지도와 섞지 않는다) */
export const trackRecords = (records: LearnerRecord[], track: Track): LearnerRecord[] =>
  records.filter((r) => (r.track ?? 'kice3') === track && (r.kind === 'exam' || r.kind === 'reference')).map((r) => ({ ...r, kind: 'exam' as const }))

/** 기록이 없는 칸까지 채운 상태(화면 · 격차 계산용) */
export function statusOf(map: CellMap, cell: CellId): CellStatus {
  const got = map.cells[cell]
  if (got) return got
  const p = parseCell(cell)!
  return { cell, task: p.task, level: p.level, n: 0, correct: 0, rate: null, state: 'insufficient', guessed: 0, guessedCorrect: 0, timedOut: 0, marksUnknown: 0, records: 0 }
}

export interface CellChange { cell: CellId; before: CellState; after: CellState; beforeCount: [number, number]; afterCount: [number, number] }
/** 「달라진 것」 — 두 시점의 칸 상태 차이(상태가 바뀐 칸만) */
export function cellChanges(before: CellMap, after: CellMap): CellChange[] {
  const ids = new Set([...Object.keys(before.cells), ...Object.keys(after.cells)]) as Set<CellId>
  const out: CellChange[] = []
  for (const id of [...ids].sort()) {
    const b = statusOf(before, id), a = statusOf(after, id)
    if (b.state !== a.state) out.push({ cell: id, before: b.state, after: a.state, beforeCount: [b.correct, b.n], afterCount: [a.correct, a.n] })
  }
  return out
}

/** 기록마다(실제 시점 순) 그 시점의 지도를 다시 계산한 이력 — 지난 기록을 나중에 넣으면 그 뒤가 전부 달라진다 */
export function timeline(records: LearnerRecord[]): { recordId: string; takenAt: string; map: CellMap }[] {
  return records.filter(countsForCells).sort(byTakenAt).map((r) => ({ recordId: r.id, takenAt: r.takenAt, map: cellMap(records, r.takenAt) }))
}

/** 시간 관리의 사실 근거(정본 §2-2 풀이 행동) — 응답지만으로: 못 풂 표시 · 뒤쪽 문항 정답률이 앞쪽 같은 과제보다 떨어지는가 */
export function lateDrop(items: (RecordItem & { no: number })[], lateFrom = 36): { timedOut: number; firstTimedOutNo: number | null; early: [number, number]; late: [number, number]; tasksCompared: TaskId[] } {
  const timed = items.filter((i) => i.mark === 'timeout')
  const lateTasks = new Set(items.filter((i) => i.no >= lateFrom && i.task).map((i) => i.task!))
  const cmp = items.filter((i) => i.task && lateTasks.has(i.task))
  const tally = (xs: typeof cmp): [number, number] => [xs.filter((i) => i.correct && i.mark === 'none').length, xs.length]
  return { timedOut: timed.length, firstTimedOutNo: timed.length ? Math.min(...timed.map((i) => i.no)) : null, early: tally(cmp.filter((i) => i.no < lateFrom)), late: tally(cmp.filter((i) => i.no >= lateFrom)), tasksCompared: [...lateTasks].sort() }
}
