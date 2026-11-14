// apps/web/src/lib/csat/map/v4/plan-auto.ts
//
// 계획 자동 확정(순수 함수 · 2026-11-14 지시 #7). 학습자가 순서 · 양을 바꾸지 않았으면 제안 계획을 서버가 확정한다 —
// 학습자가 「학습계획 확정하기」를 누르지 않아도 자료 · 수행 기록이 계획 버전에 묶인다. 화면에는 「계획 바꾸기」만 남는다.
// 규칙
//   ① 제안이 마지막 확정본과 다를 때만 요청을 만든다(같은 내용으로 버전이 늘지 않는다 · 멱등).
//   ② 마지막 확정본이 학습자가 직접 확정한 것이면 만들지 않는다(자동 확정이 학습자의 계획을 덮지 않는다).
//   ③ 계획 규칙(plan.ts)은 건드리지 않는다 — 지금 계산된 계획 보기를 그대로 옮긴다.
// 자동 확정본의 표시는 메모 칸의 예약 값(AUTO_PLAN_NOTE)이다 — 저장 사유(reason)의 허용 목록 · 저장 함수는 그대로 둔다.
// 사유는 상황으로 정한다: 처음 = initial · 학습 기준 변경 = definition_change · 목표 변경 = goal_change · 단계 변경 = check_result · 그 밖 = content_change.

import { CANON_VERSION, templateOf } from './definition'
import type { WorkspacePlanView } from './plan'
import { AUTO_NOTE, type PlanCommitRequest, type PlanReason, type SavedPlanVersion } from './plan-commit'

/** 자동 확정본의 메모 값(학습자 메모 칸에 같은 글자를 적으면 저장할 때 거절한다 — isAutoNote) */
export const AUTO_PLAN_NOTE = AUTO_NOTE

export const isAutoNote = (note: string | null | undefined): boolean => (note ?? '').trim() === AUTO_PLAN_NOTE

/** 그 저장본이 자동 확정본인가 — 학습자가 직접 확정 · 조정 · 복원한 버전은 false */
export const isAutoPlan = (v: Pick<SavedPlanVersion, 'note' | 'reason'> | null | undefined): boolean => !!v && v.reason !== 'restore' && isAutoNote(v.note)

export type AutoPlanSkip = 'template' | 'learner_plan' | 'same'

export type AutoPlanDecision =
  | { commit: true; request: Omit<PlanCommitRequest, 'clientKey'> }
  | { commit: false; why: AutoPlanSkip }

/** 제안 계획(지금 계산된 보기)의 순서 · 계획량 — 보조 항목의 적용 단계 수량은 중심 묶음의 것이라 싣지 않는다(PlanSection.submit 과 같은 규칙) */
function proposalOf(view: WorkspacePlanView): { order: string[]; planned: Record<string, number | null> } {
  return {
    order: view.tasks.map((p) => p.task),
    planned: Object.fromEntries(view.tasks.map((p) => [p.task, p.stage === 'transfer' && !view.core.includes(p.task) ? null : p.quantity.planned])),
  }
}

/** 제안이 마지막 확정본과 같은 내용인가 — 순서 · 항목별 단계 · 계획량 · 가용량 */
function sameAsLatest(view: WorkspacePlanView, proposal: ReturnType<typeof proposalOf>, latest: SavedPlanVersion): boolean {
  const order = latest.plan.order ?? []
  if (order.length !== proposal.order.length || order.some((t, i) => t !== proposal.order[i])) return false
  const tasks = latest.plan.tasks ?? []
  if (tasks.length !== view.tasks.length) return false
  return view.tasks.every((p) => {
    const s = tasks.find((t) => t.task === p.task)
    return !!s && (s.stage ?? null) === (p.stage ?? null) && (s.planned ?? null) === (proposal.planned[p.task] ?? null) && (s.available ?? null) === (p.quantity.available ?? null)
  })
}

/**
 * 이 학습 묶음을 자동 확정할지. latest = 그 묶음의 마지막 확정본(없으면 null), goalVersionId = 지금 목표 이력 id.
 * 요청은 학습자 요청과 같은 모양이라 같은 검사(buildCommitPayload · 저장 함수)를 그대로 지난다.
 */
export function autoPlanDecision(view: WorkspacePlanView, latest: SavedPlanVersion | null, goalVersionId: number | null): AutoPlanDecision {
  const tpl = templateOf(view.workspace)
  if (!tpl || tpl.hold) return { commit: false, why: 'template' }
  if (latest && !isAutoPlan(latest)) return { commit: false, why: 'learner_plan' }
  const proposal = proposalOf(view)
  const canonChanged = !!latest && latest.canon !== CANON_VERSION
  const goalChanged = !!latest && (latest.goalVersionId ?? null) !== goalVersionId
  if (latest && !canonChanged && !goalChanged && sameAsLatest(view, proposal, latest)) return { commit: false, why: 'same' }
  const stageChanged = !!latest && view.tasks.some((p) => (latest.plan.tasks ?? []).find((t) => t.task === p.task)?.stage !== (p.stage ?? null))
  const reason: PlanReason = !latest ? 'initial' : canonChanged ? 'definition_change' : goalChanged ? 'goal_change' : stageChanged ? 'check_result' : 'content_change'
  return {
    commit: true,
    request: { template: view.workspace, order: proposal.order, planned: proposal.planned, reason, note: AUTO_PLAN_NOTE, expectedVersion: latest?.version ?? 0, expectedGoalVersion: goalVersionId },
  }
}
