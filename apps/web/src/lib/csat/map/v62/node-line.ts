// apps/web/src/lib/csat/map/v62/node-line.ts
//
// 관계도 노드 한 줄 — 상태 + 「내 기록 n문항 중 m 맞음」 + 근거 출처(순수). 새 판정을 하지 않는다 — As-Is 결과만 읽는다.
//   · 기출 풀이가 상태를 정했으면 「기출 풀이 기준」, 확인 과제가 정했으면 「확인 과제 기준」(둘이 함께 있으면 확인 과제가 우선 — as-is.ts).
//   · 기록을 만들 문항이 아직 없는 항목(유형 대응도 확인 과제도 없음)은 숨기지 않고 「자료 준비 중」으로 말한다(2026-11-14 승인 · B5 가).
//   · 재평가(이전 시험 → 이번 시험) · 다시 확인 · 적용 결과가 있으면 전체 글 끝에 문항 수로 덧붙인다(B8 — 세기만 한다).
//   · 통합 관찰 항목(S-O1 · R-O1 · E-O1)은 구성 항목의 기록을 모아 요약만 보인다(B5 나 — 새 판정 아님).
// 숫자는 본인 기록의 문항 수뿐이다. 응시자 정답률 · 점수 예측은 없다.

import { changeBits, type TaskChange } from '../changes'
import type { AsIsMap, AsIsTask } from '../v4/as-is'
import { evidenceTypesOfTask, partsOf, taskOf, type TaskId } from '../v4/definition'

export type NodeSource = 'past_item' | 'direct_check' | null

export interface NodeLine {
  /** 상태 말(호출자가 준 기본 라벨 또는 「자료 준비 중」) */
  state: string
  /** 내 기록(기출 풀이) — 없으면 null */
  record: { items: number; correct: number } | null
  source: NodeSource
  /** 통합 관찰 요약 — 구성 항목 수와 그중 내 기록이 있는 수 */
  parts: { total: number; withRecord: number } | null
  /** 화면에 그대로 쓰는 한 줄(상세 · 도크 · 읽어 주기용 전체 글) */
  text: string
  /** 노드 카드 안의 짧은 줄 — 카드 높이가 고정이라 내 기록이 있으면 기록 수만, 없으면 상태만 */
  short: string
}

export const MATERIAL_PENDING = '자료 준비 중'
const SOURCE_LABEL: Record<Exclude<NodeSource, null>, string> = { past_item: '기출 풀이 기준', direct_check: '확인 과제 기준' }

const hasRecord = (t: AsIsTask | undefined) => !!t && ((t.pastItems?.items ?? 0) > 0 || t.basis === 'direct_check')

/** 그 항목에 기록을 만들 길이 있는가 — 유형 대응(기출 풀이) 또는 확인 과제 */
export function hasMaterial(id: TaskId, t: AsIsTask): boolean {
  return evidenceTypesOfTask(id).length > 0 || t.check !== null
}

/** 다른 모듈의 수행량(판정 근거 아님) — 어휘 항목에는 단어 복습 횟수, 문장 사이 관계에는 구문 연습 기록 수 */
export interface NodeEffort { vocabReviews: number; syntax: { items: number; correct: number } }
const VOCAB_EFFORT_TASKS = new Set(['v.core_meaning', 'v.contextual_sense'])
const SYNTAX_EFFORT_TASK = 'r.relation'

function effortBit(id: TaskId, effort: NodeEffort | null | undefined): string | null {
  if (!effort) return null
  if (VOCAB_EFFORT_TASKS.has(id) && effort.vocabReviews > 0) return `단어 복습 ${effort.vocabReviews}회(수행량)`
  if (id === SYNTAX_EFFORT_TASK && effort.syntax.items > 0) return `구문 연습 ${effort.syntax.items}문항 중 ${effort.syntax.correct} 맞음`
  return null
}

export function nodeLine(id: TaskId, asIs: AsIsMap, baseLabel: string, effort?: NodeEffort | null, change?: TaskChange | null): NodeLine {
  const t = asIs.tasks[id]
  const def = taskOf(id)
  if (!t || def.status === 'hold') return { state: baseLabel, record: null, source: null, parts: null, text: baseLabel, short: baseLabel }
  const record = t.pastItems ? { items: t.pastItems.items, correct: t.pastItems.correct } : null
  const source: NodeSource = t.basis === 'past_item' || t.basis === 'direct_check' ? t.basis : null
  if (def.kind === 'integrated') {
    const ids = partsOf(id)
    const parts = { total: ids.length, withRecord: ids.filter((p) => hasRecord(asIs.tasks[p])).length }
    const state = source ? baseLabel : parts.total > 0 ? `구성 항목 ${parts.total}개 중 ${parts.withRecord}개에 내 기록` : MATERIAL_PENDING
    return { state, record, source, parts: parts.total > 0 ? parts : null, text: source ? `${state} · ${SOURCE_LABEL[source]}` : state, short: source || parts.total === 0 ? state : `구성 ${parts.total}개 중 ${parts.withRecord}개 기록` }
  }
  const state = !record && !source && t.basis === 'none' && !hasMaterial(id, t) ? MATERIAL_PENDING : baseLabel
  const bits = [state]
  if (record) bits.push(`내 기록 ${record.items}문항 중 ${record.correct} 맞음`)
  if (source) bits.push(SOURCE_LABEL[source])
  const extra = effortBit(id, effort)
  if (extra) bits.push(extra)
  // 재평가 · 다시 확인 · 적용 결과(전체 글에만 — 카드의 짧은 줄과 상태는 그대로)
  bits.push(...changeBits(change))
  // 카드의 짧은 줄 — 내 기록이 먼저. 기록이 없고 수행량만 있으면 그 수행량(상태를 바꾸지 않는다)
  const short = record ? `${record.items}문항 중 ${record.correct} 맞음` : extra && state === MATERIAL_PENDING ? extra.replace('(수행량)', '') : state
  return { state, record, source, parts: null, text: bits.join(' · '), short }
}
