// apps/web/src/lib/csat/map/v5/check.ts
//
// 점검 · 도달 전망 · 조정(설계서 §2⑦ · §2⑧ · 정본 §2-6) — 순수 함수.
//   2주 점검: 계획에 넣은 칸의 **아직 안 푼 수능 · 모의평가 · 학평 기출**로 칸 상태를 다시 본다. 모자라면 「확인할 새 문항 부족」.
//   안 채워진 칸: 다른 방법 · 난도 낮추기를 제안한다 — 고르는 것은 학습자다. 같은 방법을 두 번 이어 써도 안 채워지면 그 방법을 제안 맨 뒤로.
//   도달 전망은 규칙 기반이다(순조 / 주의 / 위험 + 이유 + 바꿀 수 있는 것). 점수 예측이 아니다.

import { parseExamId, type ExamIdParts } from '@/lib/csat/exam-id'

import type { CellState, CellStatus } from './cells'
import { BASIS_LABEL, MIN_ITEMS, type Basis, type CellId } from './definition'
import { BASELINE, levelBelow, methodsForCell, type Allocation, type MethodId } from './plan'

export interface PoolItem { itemId: string; cell: CellId; examId: string; no: number }
/** 점검 문항 고르기 — 안 푼 기출만 · 최근 회차부터(결정적). 3개가 안 되면 「확인할 새 문항 부족」 */
export function pickCheckItems(cell: CellId, pool: PoolItem[], solved: Set<string>, n: number = BASELINE.checkItems): { items: PoolItem[]; shortOfItems: boolean } {
  const fresh = pool.filter((p) => p.cell === cell && !solved.has(p.itemId)).sort((a, b) => (a.examId < b.examId ? 1 : a.examId > b.examId ? -1 : a.no - b.no))
  const items = fresh.slice(0, n)
  return { items, shortOfItems: items.length < MIN_ITEMS }
}

/** insufficient = v5-canon-1.12 까지의 「자료 부족」(저장된 옛 점검에 남아 있다) · collecting = 1.13 의 「모으는 중」(두 층 점검 — 막다른 말이 아니다) */
export type CheckOutcome = 'filled' | 'not_filled' | 'short_of_items' | 'pending' | 'insufficient' | 'collecting'
export interface Proposal { kind: 'other_method' | 'lower_level' | 'keep_basic' | 'more_items'; method?: MethodId; cell?: CellId; label: string }
export interface CheckResult {
  cell: CellId
  outcome: CheckOutcome
  before: { state: CellState; count: [number, number] }
  after: { state: CellState; count: [number, number] }
  /** 학습자에게 건네는 말 — 판정이 아니라 결과의 사실 */
  message: string
  proposals: Proposal[]
}

/**
 * 점검 결과 — 점검 문항의 정오(checkAnswers)를 다 풀었을 때만 낸다.
 * methodHistory = 이 칸에서 지금까지 쓴 방법(오래된 것부터). 같은 방법이 두 번 이어졌으면 그 방법은 제안 맨 뒤로 간다.
 */
export function resolveCheck(input: { cell: CellId; before: CellStatus; after: CellStatus; planned: number; answered: number; shortOfItems: boolean; method: MethodId; methodHistory: MethodId[] }): CheckResult {
  const { cell, before, after, method, methodHistory } = input
  const snap = (s: CellStatus) => ({ state: s.state, count: [s.correct, s.n] as [number, number] })
  const base = { cell, before: snap(before), after: snap(after) }
  if (input.shortOfItems) return { ...base, outcome: 'short_of_items', message: '확인할 새 문항이 부족해요. 다음 실제 시험 기록으로 확인할게요', proposals: [] }
  if (input.answered < input.planned) return { ...base, outcome: 'pending', message: `점검 문항 ${input.planned}개 중 ${input.answered}개를 풀었어요`, proposals: [] }
  if (after.state === 'stable') return { ...base, outcome: 'filled', message: `${after.n}문항 중 ${after.correct}개 맞힘 — 이 칸이 채워졌어요`, proposals: [] }
  const repeated = methodHistory.length >= 2 && methodHistory.slice(-2).every((m) => m === method)
  const others = methodsForCell(cell).filter((m) => m.id !== method && m.id !== 'lower_level')
  const lower = levelBelow(cell)
  const proposals: Proposal[] = [
    ...others.map((m): Proposal => ({ kind: 'other_method', method: m.id, label: `다른 방법: ${m.label}` })),
    ...(lower ? [{ kind: 'lower_level', cell: lower, method: 'lower_level', label: '난도를 한 단계 낮춰서' } as Proposal] : []),
    // 같은 방법을 두 번 이어 썼으면 맨 뒤 — 없애지는 않는다(학습자는 다시 고를 수 있다)
    { kind: 'keep_basic', method, label: repeated ? '같은 방법으로 한 번 더(두 번 해 봤어요)' : '같은 방법으로 한 번 더' },
  ]
  if (after.state === 'insufficient' || after.state === 'stable_few') proposals.unshift({ kind: 'more_items', label: '문항을 더 풀어 확인하기' })
  return { ...base, outcome: 'not_filled', message: `${after.n}문항 중 ${after.correct}개 맞힘 — 아직 안정이 아니에요. 같은 방법으로 더 할지, 바꿀지 아래에서 골라요`, proposals }
}

export type OutlookLevel = 'on_track' | 'caution' | 'risk'
export interface Outlook { level: OutlookLevel; reasons: string[]; levers: string[] }
/**
 * 도달 전망(규칙 기반 · 점수 예측 아님). 입력은 셋: 주간 진행률 · 남은 칸이 남은 시간에 배분되는가 · 최근 점검에서 칸이 채워지는가.
 *   위험: 배분 비율 0.6 미만 또는 남은 주가 없는데 채울 칸이 남음 또는 최근 2주 진행률 0.3 미만
 *   주의: 배분 비율 1 미만 또는 진행률 0.7 미만 또는 최근 점검에서 채워진 칸이 절반 미만
 *   순조: 그 밖
 */
export function outlook(input: { alloc: Allocation; remainingCells: number; recentProgressRate: number | null; recentChecks: { filled: number; resolved: number } }): Outlook {
  const { alloc, remainingCells, recentProgressRate: rate, recentChecks } = input
  const reasons: string[] = [], levers: string[] = []
  let level: OutlookLevel = 'on_track'
  const raise = (to: OutlookLevel) => { if (to === 'risk' || (to === 'caution' && level === 'on_track')) level = to }
  if (remainingCells === 0) return { level: 'on_track', reasons: ['채울 칸이 남아 있지 않아요 — 실제 시험 점수로 확인해요'], levers: [] }
  if (alloc.weeksAvailable === 0) { raise('risk'); reasons.push('목표일까지 남은 주가 없어요'); levers.push('목표일 늦추기', '목표 등급 바꾸기') }
  if (alloc.coverage < 1) {
    raise(alloc.coverage < 0.6 ? 'risk' : 'caution')
    reasons.push(`지금 시간으로는 계획한 칸의 ${Math.round(alloc.coverage * 100)}%까지 배분돼요`)
    levers.push('주간 시간 늘리기', '목표일 늦추기', '계획에 넣은 칸 줄이기')
    if (alloc.options.canLowerTarget) levers.push('목표 등급 바꾸기')
  }
  if (rate !== null) {
    if (rate < 0.3) { raise('risk'); reasons.push(`지난주 계획한 칸의 ${Math.round(rate * 100)}%를 마쳤어요`); levers.push('분량 줄이기', '순서 다시 잡기') }
    else if (rate < 0.7) { raise('caution'); reasons.push(`지난주 계획한 칸의 ${Math.round(rate * 100)}%를 마쳤어요`); levers.push('분량 줄이기') }
  }
  if (recentChecks.resolved > 0 && recentChecks.filled / recentChecks.resolved < 0.5) {
    raise('caution'); reasons.push(`최근 점검 ${recentChecks.resolved}칸 중 ${recentChecks.filled}칸이 채워졌어요`); levers.push('방법 바꾸기', '난도 낮추기')
  }
  if (level === 'on_track') reasons.push('계획한 칸이 남은 기간의 주마다 나뉘어 들어가고(배분), 진행이 계획을 따라가고 있어요')
  return { level, reasons, levers: [...new Set(levers)] }
}

/** 뒤처졌을 때의 재조정 제안 — 진행률이 낮으면 분량을, 배분이 모자라면 순서 · 칸을 */
export function replanProposals(alloc: Allocation, recentProgressRate: number | null): Proposal[] {
  const out: Proposal[] = []
  if (recentProgressRate !== null && recentProgressRate < 0.7) out.push({ kind: 'more_items', label: `주당 문항 수를 줄여 다시 배분하기(지금 ${BASELINE.itemsPerWeek}문항 기준)` })
  if (alloc.unplaced.length) out.push({ kind: 'keep_basic', label: `배분하지 못한 ${alloc.unplaced.length}칸을 다음으로 미루기` })
  return out
}

/** 실제 시험 일정 — 점검 기준점(달 단위). 정확한 시행일은 해마다 다르므로 날짜를 지어내지 않고 달만 놓는다 */
export const EXAM_ANCHORS: readonly { month: number; label: string }[] = [
  { month: 3, label: '3월 학력평가' }, { month: 6, label: '6월 모의평가' }, { month: 9, label: '9월 모의평가' }, { month: 10, label: '10월 학력평가' }, { month: 11, label: '수능' },
]
/**
 * 학력평가 기준의 시험 기준점 — 그 학년 학력평가가 **실제로 있었던 달**(입력할 수 있는 회차 목록의 최근 두 해)에서 읽는다. 달을 지어내지 않는다.
 * 회차 id 는 공용 파서(lib/csat/exam-id)로 푼다.
 */
export function hakAnchorMonths(basis: Basis, examIds: readonly string[]): number[] {
  if (basis === 'kice3') return []
  const grade = basis === 'g1' ? 1 : 2
  const mine = examIds.map(parseExamId).filter((p): p is ExamIdParts => p !== null && p.kind === 'hakpyeong' && p.grade === grade)
  if (mine.length === 0) return []
  const latest = Math.max(...mine.map((p) => p.examYear))
  return [...new Set(mine.filter((p) => p.examYear >= latest - 1).map((p) => p.month))].sort((x, y) => x - y)
}
export function examAnchors(asOf: string, targetDate: string, basis: Basis = 'kice3', exams: readonly { id: string }[] = []): { month: string; label: string }[] {
  const list: readonly { month: number; label: string }[] = basis === 'kice3' ? EXAM_ANCHORS : hakAnchorMonths(basis, exams.map((e) => e.id)).map((month) => ({ month, label: BASIS_LABEL[basis] }))
  const out: { month: string; label: string }[] = []
  let y = Number(asOf.slice(0, 4)), m = Number(asOf.slice(5, 7))
  const end = targetDate.slice(0, 7)
  for (let i = 0; i < 24; i++) {
    const key = `${y}-${String(m).padStart(2, '0')}`
    if (key > end) break
    const a = list.find((x) => x.month === m)
    if (a) out.push({ month: key, label: a.label })
    m++; if (m > 12) { m = 1; y++ }
  }
  return out
}
