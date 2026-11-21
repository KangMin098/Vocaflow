// apps/web/src/lib/csat/map/v5/input-only.ts
//
// 「학습지도는 결과 입력만」(설계서 C1 v2 §0-보 · S7) — 순수 함수. 학습지도는 문항을 내지 않는다.
//   · 회차 추천: 아직 기록이 없는 수능 · 모의평가 · 학력평가 회차 가운데 무엇을 풀고 응답지를 넣으면 좋은지
//   · 2주 점검(v5-canon-1.13 · 두 층): 실행 점검은 compose 가 · 응답지 점검은 judgeCheckWindow — **입력된 응답지**로만 · 최근 3회 누적(새 것에 무게) · 3문항 미만이면 「모으는 중」
//   · 안내(4단계): 응답지에서 계산되는 사실만 근거로 든다. 근거가 없으면 「판단할 자료 부족」 + 기본 방법. 교재는 「준비 중」
//   · 분석할 문항: 응답지의 틀린 문항을 기출분석으로 넘기는 목록(문항 정보가 있는 것만 길을 낸다)

import { parseExamId } from '@/lib/csat/exam-id'

import type { CellStatus, LearnerRecord, RecordItem, Track } from './cells'
import type { CheckResult, Proposal } from './check'
import type { ItemExplanation } from './explain'
import { MIN_ITEMS, STABLE_MIN_ITEMS, STABLE_RATE, parseCell, taskOf, type CellId } from './definition'
import { levelBelow, methodsForCell, type MethodId } from './plan'

export type ExamKind = 'suneung' | 'mock' | 'hak_g3' | 'hak_g2' | 'hak_g1'
/** 회차 id → 종류. `2026` 수능 · `M2609` 모의평가 · `H2610G3` 고3 학력평가 */
export function examKind(examId: string): ExamKind {
  // 회차 id 는 한 곳(lib/csat/exam-id)에서만 푼다 — 문법에 맞지 않는 id 는 수능 기준으로 둔다(추측하지 않는다)
  const p = parseExamId(examId)
  if (p?.kind === 'mock') return 'mock'
  if (p?.kind === 'hakpyeong') return p.grade === 1 ? 'hak_g1' : p.grade === 2 ? 'hak_g2' : 'hak_g3'
  return 'suneung'
}
export const EXAM_KIND_LABEL: Record<ExamKind, string> = { suneung: '수능', mock: '모의평가', hak_g3: '고3 학력평가', hak_g2: '고2 학력평가', hak_g1: '고1 학력평가' }
/** 칸 상태에 넣는 종류인가 — 고1 · 고2 학력평가는 난도 단계의 척도가 달라 수능 기준 칸에 섞지 않는다(사용자 확정 · 학년별 독해 지도로 따로 보여 준다) */
export const countsTowardCells = (examId: string) => { const k = examKind(examId); return k !== 'hak_g1' && k !== 'hak_g2' }
/** 기준 키 — 고1 · 고2 학력평가는 그 학년의 독해 지도로 따로 간다(S9 §0-2) */
export const trackOfExam = (examId: string): Track => { const k = examKind(examId); return k === 'hak_g1' ? 'g1' : k === 'hak_g2' ? 'g2' : 'kice3' }
export const isHakExam = (examId: string) => examId.startsWith('H')
/**
 * 학력평가 듣기(1~17번)를 어디에 놓는가(S17 · 검토 `GRADE_TRACK_REVIEW.md` §10-4).
 *   고3 학력평가 → **고3 · 수능 지도의 듣기 과제 칸(L1~L3)** — 독해를 넣는 것과 같은 규칙이다(과제는 대응표 · 단계는 그 회차 응시자 통계).
 *   고1 · 고2 학력평가 → 과제를 나누지 않고 한 덩어리(그 기준의 필요 수준표가 듣기를 한 덩어리로 본다).
 *   평가원(수능 · 모의평가) → 해당 없음(null — 원래부터 과제 칸).
 */
export const hakListeningPlace = (examId: string): 'task_cell' | 'lump' | null => (!isHakExam(examId) ? null : trackOfExam(examId) === 'kice3' ? 'task_cell' : 'lump')
/**
 * 고3 학력평가 듣기 문항의 칸. **통계가 없어 단계를 모르는 회차는 세지 않는다**(예: 2020년 3월 고3) — 평가원 유형 평균으로 대신 붙이지 않는다.
 * cell = 대응표에서 읽은 그 문항(없으면 undefined). 돌려주는 level 이 null 이면 칸에 들어가지 않는다.
 */
export function g3ListeningCell<T extends string, L extends number>(cell: { task: T | null; level: L | null; levelFromTypeMean: boolean } | undefined): { task: T | null; level: L | null } {
  const isListeningTask = cell?.task === 'L1' || cell?.task === 'L2' || cell?.task === 'L3'
  return { task: isListeningTask ? cell!.task : null, level: isListeningTask && !cell!.levelFromTypeMean ? cell!.level : null }
}
/** 학년도(정렬용) — `2026` → 2026 · `M2609` → 2026 · `H2510G3` → 2025 */
export function examYear(examId: string): number {
  const m = /^[MH](\d{2})/.exec(examId)
  if (m) return 2000 + Number(m[1])
  const y = Number(examId.slice(0, 4))
  return Number.isFinite(y) ? y : 0
}

export interface ExamInfo { id: string; label: string; cells: Record<string, number> }
export interface Recommendation { examId: string; label: string; kind: ExamKind; year: number; gapItems: number; gapCells: CellId[]; why: string[] }
/**
 * 풀 회차 추천 — 아직 기록이 없는 회차 가운데 ① 수능 목표에 맞는 종류(수능 · 모의평가 · 고3 학력평가) ② 최근 학년도 ③ 채울 칸의 문항이 든 회차.
 * 고1 · 고2 학력평가는 추천하지 않는다(넣을 수는 있다 — 참고 기록). 정렬은 결정적이다.
 */
export function recommendExams(exams: ExamInfo[], takenExamIds: string[], gapCells: CellId[], limit = 5, basis: Track = 'kice3'): Recommendation[] {
  const taken = new Set(takenExamIds), want = new Set<string>(gapCells)
  const rank: Record<ExamKind, number> = { suneung: 0, mock: 0, hak_g3: 1, hak_g2: 0, hak_g1: 0 }
  // 그 기준의 시험만 추천한다 — 고1 기준이면 고1 학력평가 · 고2 기준이면 고2 학력평가 · 고3 · 수능 기준이면 수능 · 모의평가 · 고3 학력평가
  return exams.filter((e) => !taken.has(e.id) && trackOfExam(e.id) === basis).map((e): Recommendation => {
    const cells = Object.entries(e.cells).filter(([c, n]) => want.has(c) && n > 0)
    const gapItems = cells.reduce((s, [, n]) => s + n, 0), kind = examKind(e.id), year = examYear(e.id)
    const why = [basis === 'kice3' ? `${EXAM_KIND_LABEL[kind]} · ${year}학년도` : `${EXAM_KIND_LABEL[kind]} · ${year}년`]
    if (gapItems > 0) why.push(`채울 칸의 문항 ${gapItems}개(${cells.length}칸)`)
    return { examId: e.id, label: e.label, kind, year, gapItems, gapCells: cells.map(([c]) => c as CellId), why }
  }).sort((a, b) => rank[a.kind] - rank[b.kind] || b.year - a.year || b.gapItems - a.gapItems || (a.examId < b.examId ? 1 : -1)).slice(0, limit)
}

/** 칸 판정의 누적 창(v5-canon-1.13 · S39) — 최근 응답지 3회 · 한 회 앞마다 무게 × 0.5 */
export const CHECK_WINDOW = { sheets: 3, decay: 0.5 } as const

/**
 * 2주 점검의 칸 판정(v5-canon-1.13 · 두 층 점검 + 누적 창 · S39). 판정 = 입력한 시험(응답지)으로만.
 *   묶음 = 마지막 칸 판정 뒤에 넣은 응답지 ∪ 최근 응답지 3회(CHECK_WINDOW) · 새 것에 무게(한 회 앞마다 × 0.5)
 *   판정하려면 ① 이번 주기 시작(계획한 날 다음 날) · 마지막 판정 가운데 늦은 쪽 뒤에 넣은 응답지가 하나 이상 ② 묶음의 그 칸 문항이 3개 이상
 *   모자라면 「모으는 중」(collecting) — 막다른 「자료 부족」 이 아니다: 같은 방법으로 이어 가며 다음 응답지에서 이어 모은다
 *   3문항 이상 · 무게 둔 정답률 0.75 이상 → 채워짐 / 그 밖 → 안 채워짐 + 다른 방법 · 난도 낮추기 제안
 * 같은 방법을 두 번 이어 썼으면 그 방법은 제안 맨 뒤로 간다(없애지 않는다).
 */
export function judgeCheckWindow(input: { cell: CellId; since: string; lastJudgedAt: string | null; asOf: string; records: LearnerRecord[]; before: CellStatus; after: CellStatus; method: MethodId; methodHistory: MethodId[] }): CheckResult & { newItems: [number, number]; window: { sheets: number; fresh: number } } {
  const { cell, method, methodHistory } = input
  const until = Date.parse(input.asOf)
  const judged = input.lastJudgedAt ? Date.parse(input.lastJudgedAt) : null
  const start = Math.max(Date.parse(input.since), judged ?? -Infinity)
  const sheets = input.records.filter((r) => r.kind === 'exam' && Date.parse(r.takenAt) <= until).sort((a, b) => Date.parse(a.takenAt) - Date.parse(b.takenAt))
  const fresh = sheets.filter((r) => Date.parse(r.takenAt) >= start)
  const fromJudged = judged ?? Date.parse(input.since)
  const pool = sheets.filter((r, i) => Date.parse(r.takenAt) >= fromJudged || i >= sheets.length - CHECK_WINDOW.sheets)
  let n = 0, correct = 0, wN = 0, wC = 0
  pool.forEach((r, i) => {
    const w = Math.pow(CHECK_WINDOW.decay, pool.length - 1 - i)
    for (const it of r.items) if (it.task && it.level && !it.seenBefore && `${it.task}-D${it.level}` === cell) { n++; wN += w; if (it.correct && it.mark === 'none') { correct++; wC += w } }
  })
  const snap = (s: CellStatus) => ({ state: s.state, count: [s.correct, s.n] as [number, number] })
  const base = { cell, before: snap(input.before), after: snap(input.after), newItems: [correct, n] as [number, number], window: { sheets: pool.length, fresh: fresh.length } }
  const repeated = methodHistory.length >= 2 && methodHistory.slice(-2).every((m) => m === method)
  const others = methodsForCell(cell).filter((m) => m.id !== method && m.id !== 'lower_level')
  const lower = levelBelow(cell)
  const keep: Proposal = { kind: 'keep_basic', method, label: repeated ? '같은 방법으로 한 번 더(두 번 해 봤어요)' : '같은 방법 유지' }
  const change: Proposal[] = [...others.map((m): Proposal => ({ kind: 'other_method', method: m.id, label: `다른 방법: ${m.label}` })), ...(lower ? [{ kind: 'lower_level', cell: lower, method: 'lower_level', label: '난도를 한 단계 낮춰서' } as Proposal] : [])]
  if (fresh.length === 0 || n < MIN_ITEMS) {
    const goOn: Proposal = { ...keep, label: repeated ? '같은 방법으로 이어 가기(두 번 해 봤어요)' : '같은 방법으로 이어 가기' }
    const message = fresh.length === 0
      ? '이번 주기에 넣은 응답지가 아직 없어요 — 칸이 채워졌는지는 응답지로만 봐요. 다음 응답지를 넣으면 이어서 모아요(모으는 중)'
      : `최근 응답지 ${pool.length}회에서 이 칸 문항이 ${n}개 모였어요(${n}문항 중 ${correct}개 맞힘) — ${MIN_ITEMS}문항이 되면 채워졌는지 봐요. 지금은 모으는 중이에요`
    return { ...base, outcome: 'collecting', message, proposals: repeated ? [...change, goOn] : [goOn, ...change] }
  }
  const rate = wC / wN
  const said = `최근 응답지 ${pool.length}회에서 ${n}문항 중 ${correct}개 맞힘(최근 것에 무게를 더 두면 ${Math.round(rate * 100)}%)`
  // v5-canon-1.14 · S-7 — 채워짐은 칸 지도의 「안정」 과 같은 문턱(5문항 이상). 3~4문항에서 맞히고 있으면 모으는 중으로 둔다(못 미치면 바로 「아직 안정 아님」)
  if (rate >= STABLE_RATE && n < STABLE_MIN_ITEMS) {
    const goOn: Proposal = { ...keep, label: repeated ? '같은 방법으로 이어 가기(두 번 해 봤어요)' : '같은 방법으로 이어 가기' }
    return { ...base, outcome: 'collecting', message: `${said} — 맞히고 있지만 문항이 ${n}개뿐이에요. ${STABLE_MIN_ITEMS}문항이 되면 채워졌는지 봐요(모으는 중)`, proposals: repeated ? [...change, goOn] : [goOn, ...change] }
  }
  if (rate >= STABLE_RATE) return { ...base, outcome: 'filled', message: `${said} — 이 칸이 채워졌어요`, proposals: [] }
  return { ...base, outcome: 'not_filled', message: `${said} — 아직 안정이 아니에요. 같은 방법으로 더 할지, 바꿀지 아래에서 골라요`, proposals: [...change, keep] }
}

/**
 * (v5-canon-1.12 까지의 판정 — 가상 학습자 도구가 견주는 데만 남긴다. 화면 · 계획은 judgeCheckWindow)
 * 2주 점검의 판정 — 계획한 칸의 주기가 끝났을 때, **그 사이에 입력된 응답지**의 해당 칸 문항으로만 본다.
 *   3문항 미만 → 「아직 판단할 자료 부족」 + 같은 방법 유지 또는 변경 가운데 학습자가 고른다
 *   3문항 이상 · 정답률 0.75 이상 → 채워짐 / 그 밖 → 안 채워짐 + 다른 방법 · 난도 낮추기 제안
 * 같은 방법을 두 번 이어 썼으면 그 방법은 제안 맨 뒤로 간다(없애지 않는다).
 */
export function judgeCheckpoint(input: { cell: CellId; since: string; asOf: string; records: LearnerRecord[]; before: CellStatus; after: CellStatus; method: MethodId; methodHistory: MethodId[] }): CheckResult & { newItems: [number, number] } {
  const { cell, method, methodHistory } = input
  const from = Date.parse(input.since), until = Date.parse(input.asOf)
  let n = 0, correct = 0
  for (const r of input.records) {
    if (r.kind !== 'exam' || Date.parse(r.takenAt) < from || Date.parse(r.takenAt) > until) continue
    for (const it of r.items) if (it.task && it.level && !it.seenBefore && `${it.task}-D${it.level}` === cell) { n++; if (it.correct && it.mark === 'none') correct++ }
  }
  const snap = (s: CellStatus) => ({ state: s.state, count: [s.correct, s.n] as [number, number] })
  const base = { cell, before: snap(input.before), after: snap(input.after), newItems: [correct, n] as [number, number] }
  const repeated = methodHistory.length >= 2 && methodHistory.slice(-2).every((m) => m === method)
  const others = methodsForCell(cell).filter((m) => m.id !== method && m.id !== 'lower_level')
  const lower = levelBelow(cell)
  const keep: Proposal = { kind: 'keep_basic', method, label: repeated ? '같은 방법으로 한 번 더(두 번 해 봤어요)' : '같은 방법 유지' }
  const change: Proposal[] = [...others.map((m): Proposal => ({ kind: 'other_method', method: m.id, label: `다른 방법: ${m.label}` })), ...(lower ? [{ kind: 'lower_level', cell: lower, method: 'lower_level', label: '난도를 한 단계 낮춰서' } as Proposal] : [])]
  if (n < MIN_ITEMS) return { ...base, outcome: 'insufficient', message: n === 0 ? '이 칸의 문항이 든 응답지가 그 뒤로 들어오지 않았어요 — 아직 판단할 자료가 부족해요' : `그 뒤로 넣은 응답지에 이 칸 문항이 ${n}개뿐이에요(${n}문항 중 ${correct}개 맞힘) — 아직 판단할 자료가 부족해요`, proposals: repeated ? [...change, keep] : [keep, ...change] }
  if (correct / n >= STABLE_RATE) return { ...base, outcome: 'filled', message: `그 뒤로 넣은 응답지에서 ${n}문항 중 ${correct}개 맞힘 — 이 칸이 채워졌어요`, proposals: [] }
  return { ...base, outcome: 'not_filled', message: `그 뒤로 넣은 응답지에서 ${n}문항 중 ${correct}개 맞힘 — 아직 안정이 아니에요. 같은 방법으로 더 할지, 바꿀지 아래에서 골라요`, proposals: [...change, keep] }
}

// ── 안내(4단계) ──
export interface Guidance {
  cell: CellId
  /** 응답지에서 계산되는 사실(근거). 비어 있으면 「판단할 자료 부족」 */
  facts: string[]
  /** 근거가 없을 때의 말 */
  lacking: boolean
  /** 누적 안내 — 한 회에는 칸마다 1~3문항뿐이다 */
  accumulate: string
  /** 기본 방법(근거 없이도 할 수 있는 것) · 교재 자리 */
  basicMethod: string
  textbook: 'preparing'
  /** 기출분석의 오답 따라가기에서 돌아온 문항별 설명(이 칸의 문항 · 응답지 오답에 묶인 것만) — 화면 한 벌(compose)이 채운다 */
  itemExplanations: ItemExplanation[]
}
const lateFromOf = 36
/** 칸마다 응답지에서 계산되는 사실 — 찍음 · 못 풂 · 같은 유형의 반복 오답 · (시험 뒤쪽 문항이면) 뒤쪽 정답 수 */
export function guidanceFor(cell: CellId, status: CellStatus, records: LearnerRecord[], asOf: string): Guidance {
  const p = parseCell(cell)!
  const sheets = records.filter((r) => r.kind === 'exam' && Date.parse(r.takenAt) <= Date.parse(asOf))
  const mine = (it: RecordItem) => it.task === p.task && it.level === p.level && !it.seenBefore
  const facts: string[] = []
  if (status.guessed > 0) facts.push(`이 칸에서 찍었다고 표시한 문항이 ${status.guessed}개예요${status.guessedCorrect ? `(그 가운데 ${status.guessedCorrect}개는 맞혔지만 세지 않았어요)` : ''}`)
  if (status.timedOut > 0) facts.push(`시간이 없어 못 풀었다고 표시한 문항이 ${status.timedOut}개예요`)
  const wrongSheets = sheets.filter((r) => r.items.some((it) => mine(it) && !(it.correct && it.mark === 'none'))).length
  const anySheets = sheets.filter((r) => r.items.some(mine)).length
  if (wrongSheets >= 2) facts.push(`응답지 ${anySheets}회 가운데 ${wrongSheets}회에서 이 칸을 틀렸어요(같은 유형 · 난도에서 되풀이)`)
  // 뒤쪽 문항(36번부터)에 있는 유형이면: 뒤쪽 정답 수를 앞쪽 같은 유형과 견준 사실
  const early: [number, number] = [0, 0], late: [number, number] = [0, 0]
  for (const r of sheets) for (const it of r.items) {
    if (it.task !== p.task || it.seenBefore || !it.itemId) continue
    const no = Number(it.itemId.split('#')[1]); if (!Number.isFinite(no) || no <= 17) continue
    const t = no >= lateFromOf ? late : early
    t[1]++; if (it.correct && it.mark === 'none') t[0]++
  }
  if (late[1] >= 3 && early[1] >= 3 && late[0] / late[1] + 0.25 <= early[0] / early[1]) facts.push(`같은 유형에서 앞쪽은 ${early[1]}문항 중 ${early[0]}개, 36번부터는 ${late[1]}문항 중 ${late[0]}개를 맞혔어요`)
  if (status.n > 0 && status.marksUnknown === status.n) facts.push('찍음 표시를 받지 않은 기록이라 찍어서 맞힌 문항이 섞였을 수 있어요')
  const need = Math.max(0, MIN_ITEMS - status.n)
  const section = taskOf(p.task).section
  return {
    cell, facts, lacking: facts.length === 0,
    accumulate: status.n === 0 ? '아직 이 칸의 문항이 든 응답지가 없어요. 이 칸의 문항이 든 회차를 넣으면 개수가 보여요' : need > 0 ? `지금 ${status.n}문항 중 ${status.correct}개 맞힘 — 3문항이 되면 판단할 수 있어요` : status.state === 'stable_few' ? `지금 ${status.n}문항 중 ${status.correct}개 맞힘 — 맞히고 있지만 문항이 적어요. ${STABLE_MIN_ITEMS}문항이 되면 안정인지 확인돼요` : `지금 ${status.n}문항 중 ${status.correct}개 맞힘`,
    basicMethod: section === 'listening' ? '앱 밖에서 이 유형의 듣기를 연습하고, 확인은 응답지의 듣기 문항으로 해요' : '이 유형 · 이 난도의 기출을 앱 밖에서 풀고 틀린 문항을 기출분석에서 살펴봐요',
    textbook: 'preparing', itemExplanations: [],
  }
}

/** 링크를 낼 수 없는 까닭 — 듣기 문항 · 도표 문항(분석 준비 중) · 그 밖에 아직 분석이 없는 문항(작업 F · R-1) */
/** hak_closed = 「고3 · 수능 기준만」(S41)으로 열어 학력평가 문항 화면 링크를 내지 않음 */
export type NoItemPage = 'listening' | 'chart' | 'not_ready' | 'hak_closed'
export interface AnalyzeItem { itemId: string; no: number; cell: CellId | null; mark: 'none' | 'guess' | 'timeout'; hasItemPage: boolean; noPage?: NoItemPage }
/** 응답지의 틀린 문항 — 기출분석의 「분석할 문항」 으로 넘긴다. hasItemPage = 문항 화면이 실제로 열리는가 · noPageOf = 못 열 때의 까닭(주면 붙인다) */
export function wrongItemsOf(record: LearnerRecord, hasItemPage: (itemId: string) => boolean, noPageOf?: (itemId: string) => NoItemPage): AnalyzeItem[] {
  return record.items.filter((it) => it.itemId && !(it.correct && it.mark === 'none')).map((it): AnalyzeItem => { const page = hasItemPage(it.itemId!); return { itemId: it.itemId!, no: Number(it.itemId!.split('#')[1]), cell: it.task && it.level ? (`${it.task}-D${it.level}` as CellId) : null, mark: it.mark, hasItemPage: page, ...(!page && noPageOf ? { noPage: noPageOf(it.itemId!) } : {}) } }).sort((a, b) => a.no - b.no)
}
