// apps/web/src/lib/csat/map/v62/node-line.ts
//
// 관계도 노드 한 줄 — 상태 + 「내 기록 n문항 중 m 맞음」 + 근거 출처(순수). 새 판정을 하지 않는다 — As-Is 결과만 읽는다.
//   · 기출 풀이가 상태를 정했으면 「기출 풀이 기준」, 확인 과제가 정했으면 「확인 과제 기준」(둘이 함께 있으면 확인 과제가 우선 — as-is.ts).
//   · 기록을 만들 문항이 아직 없는 항목(유형 대응도 확인 과제도 없음)은 숨기지 않고 「자료 준비 중」으로 말한다(2026-11-14 승인 · B5 가).
//   · 통합 관찰 항목(S-O1 · R-O1 · E-O1)은 구성 항목의 기록을 모아 요약만 보인다(B5 나 — 새 판정 아님).
// 숫자는 본인 기록의 문항 수뿐이다. 응시자 정답률 · 점수 예측은 없다.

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

export function nodeLine(id: TaskId, asIs: AsIsMap, baseLabel: string): NodeLine {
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
  return { state, record, source, parts: null, text: bits.join(' · '), short: record ? `${record.items}문항 중 ${record.correct} 맞음` : state }
}
