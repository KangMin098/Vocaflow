// apps/web/src/lib/csat/map/v4/plan-commit.ts
//
// 학습계획 저장 요청 → RPC 페이로드(순수 함수 · 4차). 신뢰 경계(LEARNING_MAP_V4_PLAN_SCHEMA §0):
//   학습자가 보내는 것 = template · order · planned(TASK 별) · reason · note · expectedVersion · expectedGoalVersion(본 화면의 목표 버전) · clientKey(+ restoreOf)
//   서버가 채우는 것 = 템플릿 TASK 목록(정의) · TASK 별 단계 · **가용 문항 수**(서버가 지금 계산한 계획 보기) · 규칙 · 정의 버전 · 기준 시점
// 클라이언트가 보낸 가용량은 받지 않는다(요청 모양에 칸이 없다). 계획량이 가용량을 넘으면 조용히 자르지 않고 거절한다.

import { CANON_VERSION, templateOf, type TaskId } from './definition'
import type { WorkspacePlanView } from './plan'

/** 자동 확정본의 메모 값(plan-auto.ts 의 AUTO_PLAN_NOTE 와 같은 값 — 그 파일이 이 파일을 읽으므로 여기 둔다) */
export const AUTO_NOTE = 'auto'

export const PLAN_REASONS = ['initial', 'learner_adjust', 'new_exam', 'check_result', 'goal_change', 'definition_change', 'content_change', 'restore'] as const
export type PlanReason = (typeof PLAN_REASONS)[number]
/** 학습자가 고를 수 있는 사유 — 나머지는 서버 · 화면이 상황으로 정한다 */
export const LEARNER_REASONS: readonly PlanReason[] = ['initial', 'learner_adjust', 'new_exam', 'check_result', 'goal_change', 'content_change', 'definition_change', 'restore']

export const REASON_LABEL: Record<PlanReason, string> = {
  initial: '처음 확정',
  learner_adjust: '내가 조정',
  new_exam: '새 시험 기록',
  check_result: '확인 결과 반영',
  goal_change: '목표 변경',
  content_change: '쓸 수 있는 문항이 바뀜',
  definition_change: '학습 기준이 바뀜',
  restore: '이전 계획으로 되돌림',
}

export interface PlanCommitRequest {
  template: string
  order: TaskId[]
  planned: Record<TaskId, number | null>
  reason: PlanReason
  note?: string | null
  expectedVersion: number
  /** Goal snapshot observed by this editor. Omitted only by legacy API clients. */
  expectedGoalVersion?: number | null
  clientKey: string
  restoreOf?: number | null
}

export interface PlanPayloadTask {
  task: TaskId
  stage: string | null
  planned: number | null
  /** 서버가 계산한 지금 가용 문항 수 */
  available: number | null
  rule: string | null
}
export interface PlanPayload {
  order: TaskId[]
  tasks: PlanPayloadTask[]
}

export type CommitBuild =
  | { ok: true; templateTasks: TaskId[]; plan: PlanPayload; canon: string; asOf: string }
  | { ok: false; status: 400 | 422; code: string; detail?: string }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

/** 요청 모양 검사(인증 · DB 전) — 알 수 없는 칸(available 등)은 무시하지 않고 거절한다 */
export function parseCommitRequest(body: unknown): { ok: true; req: PlanCommitRequest } | { ok: false; code: string } {
  if (!body || typeof body !== 'object') return { ok: false, code: 'body' }
  const b = body as Record<string, unknown>
  const allowed = new Set(['template', 'order', 'planned', 'reason', 'note', 'expectedVersion', 'expectedGoalVersion', 'clientKey', 'restoreOf'])
  for (const k of Object.keys(b)) if (!allowed.has(k)) return { ok: false, code: `unknown_field:${k}` }
  if (typeof b.template !== 'string' || !/^ws\.[a-z0-9-]{1,40}$/.test(b.template)) return { ok: false, code: 'template' }
  if (!Array.isArray(b.order) || b.order.length > 50 || !b.order.every((t) => typeof t === 'string' && t.length <= 64)) return { ok: false, code: 'order' }
  if (!b.planned || typeof b.planned !== 'object' || Array.isArray(b.planned)) return { ok: false, code: 'planned' }
  for (const v of Object.values(b.planned as Record<string, unknown>)) if (!(v === null || (Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 999))) return { ok: false, code: 'planned_value' }
  if (typeof b.reason !== 'string' || !(LEARNER_REASONS as readonly string[]).includes(b.reason)) return { ok: false, code: 'reason' }
  if (b.note !== undefined && b.note !== null && (typeof b.note !== 'string' || b.note.length > 500)) return { ok: false, code: 'note' }
  // 자동 확정본의 예약 메모 — 학습자 요청이 같은 글자를 쓰면 그 계획이 자동 확정본으로 읽혀 다음 자동 확정에 덮인다
  if (typeof b.note === 'string' && b.note.trim() === AUTO_NOTE) return { ok: false, code: 'note_reserved' }
  if (!Number.isInteger(b.expectedVersion) || (b.expectedVersion as number) < 0) return { ok: false, code: 'expectedVersion' }
  if (b.expectedGoalVersion !== undefined && b.expectedGoalVersion !== null && !(Number.isSafeInteger(b.expectedGoalVersion) && (b.expectedGoalVersion as number) > 0)) return { ok: false, code: 'expectedGoalVersion' }
  if (typeof b.clientKey !== 'string' || !UUID.test(b.clientKey)) return { ok: false, code: 'clientKey' }
  if (b.reason === 'restore' ? !(Number.isInteger(b.restoreOf) && (b.restoreOf as number) >= 1) : b.restoreOf !== undefined && b.restoreOf !== null) return { ok: false, code: 'restoreOf' }
  return { ok: true, req: b as unknown as PlanCommitRequest }
}

/**
 * 서버가 지금 계산한 계획 보기(view)로 페이로드를 만든다. 순서 = 템플릿 TASK 의 순열 · 모르는 TASK 거절 ·
 * 계획량은 가용량 이하(가용량이 없으면 계획량 없음). 이 검사는 RPC 가 한 번 더 한다(이중).
 */
export function buildCommitPayload(req: PlanCommitRequest, view: WorkspacePlanView | null, asOf: string): CommitBuild {
  const tpl = templateOf(req.template)
  if (!tpl || tpl.hold) return { ok: false, status: 422, code: 'template_unknown' }
  if (!view || view.workspace !== req.template) return { ok: false, status: 422, code: 'template_not_available' }
  const templateTasks = [...tpl.core, ...tpl.support]
  const set = new Set(templateTasks)
  if (req.order.length !== templateTasks.length || new Set(req.order).size !== req.order.length || req.order.some((t) => !set.has(t))) {
    return { ok: false, status: 422, code: 'order', detail: '순서는 이 묶음의 항목을 한 번씩 모두 담아야 해요' }
  }
  for (const t of Object.keys(req.planned)) if (!set.has(t)) return { ok: false, status: 422, code: 'planned_task', detail: t }
  const restoreIssue = req.reason === 'restore' && req.restoreOf != null ? transferRestoreShortage(view, req.restoreOf) : null
  if (restoreIssue) return { ok: false, status: 422, code: 'transfer_restore_shortage', detail: restoreIssue }
  const tasks: PlanPayloadTask[] = []
  for (const id of templateTasks) {
    const p = view.tasks.find((x) => x.task === id)
    const available = p?.quantity.available ?? null
    const want = req.planned[id] ?? null
    const restored = req.reason === 'restore' && req.restoreOf != null ? view.restoreTransfer?.[req.restoreOf]?.[id] : undefined
    if (p?.stage === 'transfer' && tpl.core.includes(id) && restored !== undefined && want !== restored) return { ok: false, status: 422, code: 'restore_transfer_policy', detail: id }
    if (p?.stage === 'transfer' && !tpl.core.includes(id) && want !== null) return { ok: false, status: 422, code: 'planned_not_owned', detail: id }
    if (p?.stage === 'transfer' && want !== null && want < 1) return { ok: false, status: 422, code: 'planned_min', detail: id }
    if (want !== null && (available === null || want > available)) return { ok: false, status: 422, code: 'planned_over_available', detail: `${id}: ${want} > ${available ?? '없음'}` }
    tasks.push({ task: id, stage: p?.stage ?? null, planned: want, available, rule: p?.quantity.rule ?? null })
  }
  return { ok: true, templateTasks, plan: { order: [...req.order], tasks }, canon: CANON_VERSION, asOf }
}

export interface SavedPlanVersion {
  version: number
  plan: PlanPayload
  reason: PlanReason
  note: string | null
  restoredFrom: number | null
  canon: string
  asOf: string
  createdAt: string
  /** LM-G1.3a — 이 계획을 저장할 때의 목표 이력 id(learner_workspace_plan.goal_version_id 그대로 · 없으면 null). 목표가 바뀌어도 소급하지 않는다 */
  goalVersionId?: number | null
}

/** 저장된 계획과 지금 계획 보기의 차이 — 재계획 제안(콘텐츠 · 정의가 바뀌었을 때). 근거 · 판정은 보지 않는다 */
export function planDrift(saved: SavedPlanVersion | null, view: WorkspacePlanView): { content: { task: TaskId; saved: number | null; now: number | null }[]; definition: boolean; overAvailable: TaskId[]; stages: TaskId[] } | null {
  if (!saved) return null
  const content: { task: TaskId; saved: number | null; now: number | null }[] = []
  const overAvailable: TaskId[] = []
  const stages: TaskId[] = []
  for (const t of saved.plan.tasks) {
    const current = view.tasks.find(x => x.task === t.task)
    if (current && current.stage !== t.stage) stages.push(t.task)
    const now = view.tasks.find((x) => x.task === t.task)?.quantity.available ?? null
    const sameStage = !current || current.stage === t.stage
    if (sameStage && now !== t.available) content.push({ task: t.task, saved: t.available, now })
    if (sameStage && t.planned !== null && (now === null || t.planned > now)) overAvailable.push(t.task)
  }
  return { content, definition: saved.canon !== CANON_VERSION, overAvailable, stages }
}

/** 저장된 계획을 화면 보기에 덮는다 — 순서 · 계획량만(가용량이 줄었으면 가용량으로 자르고 표시는 drift 가 한다). 근거 · 수행은 지금 값 */
export function applySaved(view: WorkspacePlanView, saved: SavedPlanVersion | null): WorkspacePlanView {
  if (!saved) return view
  const rank = (id: TaskId) => { const i = saved.plan.order.indexOf(id); return i < 0 ? 999 + view.tasks.findIndex((p) => p.task === id) : i }
  const tasks = view.tasks.map((p) => {
    const s = saved.plan.tasks.find((t) => t.task === p.task)
    // TRANSFER quantity was already replayed from the complete core-workspace history.
    // A restore payload rebuilt at another stage is not a new transfer-policy decision.
    if (!s || s.stage !== p.stage || p.quantity.available === null || p.stage === 'transfer') return p
    const planned = s.planned === null ? null : Math.min(s.planned, p.quantity.available)
    return { ...p, quantity: { ...p.quantity, planned, remaining: planned === null ? null : Math.max(0, planned - p.quantity.done) } }
  }).sort((a, b) => rank(a.task) - rank(b.task))
  const core = tasks.filter((p) => view.core.includes(p.task) && p.quantity.planned !== null)
  return { ...view, tasks, progress: core.length ? { planned: core.reduce((s, p) => s + (p.quantity.planned ?? 0), 0), done: core.reduce((s, p) => s + Math.min(p.quantity.done, p.quantity.planned ?? 0), 0) } : null }
}

/** 같은 논리적 요청인지 가리는 서명(요청 키 제외) — 내용 · 사유 · 메모 · 기대 버전 · 되돌릴 버전 중 하나라도 다르면 다른 요청이다.
 *  네트워크 실패 뒤 다시 보낼 때는 서명이 같을 때만 이전 요청 키를 쓴다(바뀐 내용을 옛 키로 보내면 서버가 옛 결과를 돌려줘 변경이 사라진다). */
export function requestSignature(req: Omit<PlanCommitRequest, 'clientKey'>): string {
  const planned = Object.keys(req.planned).sort().map((k) => `${k}=${req.planned[k] ?? '-'}`).join(',')
  return [req.template, req.order.join('>'), planned, req.reason, req.note ?? '', req.expectedVersion, req.restoreOf ?? '', req.expectedGoalVersion === undefined ? 'legacy' : req.expectedGoalVersion ?? 'none'].join('|')
}

/** 같은 clientKey 로 이미 저장된 행(서버가 만든 계획) — 재시도 판단용 */
export interface PriorCommit {
  goalVersionId?: number | null
  template: string
  version: number
  workspaceId: string
  plan: PlanPayload
  reason: PlanReason
  note: string | null
  restoredFrom: number | null
}

const normNote = (n: string | null | undefined) => (n && n.trim() ? n.trim() : null)

/**
 * v6.2 P-M2b — 같은 clientKey 의 재전송이 「처음 성공한 바로 그 요청」인지. 같으면 처음 결과를 그대로 돌려주고(멱등 재시도),
 * 다르면 충돌로 막는다(같은 키 · 다른 본문을 조용히 처음 결과로 바꿔 치우지 않는다). 서버가 지금 다시 계산한 가용량 · 단계는 비교하지 않는다 —
 * 첫 성공 뒤 콘텐츠 · 목표가 바뀌어도 그 재시도는 성공 결과를 받아야 한다(정본 §10.3).
 */
export function sameCommitRequest(prior: PriorCommit, req: PlanCommitRequest): boolean {
  if (req.expectedGoalVersion !== undefined && (prior.goalVersionId ?? null) !== req.expectedGoalVersion) return false
  if (prior.template !== req.template || prior.reason !== req.reason) return false
  if (normNote(prior.note) !== normNote(req.note)) return false
  if (prior.version !== req.expectedVersion + 1) return false
  if ((req.reason === 'restore' ? req.restoreOf ?? null : null) !== (prior.reason === 'restore' ? prior.restoredFrom : null)) return false
  if (prior.plan.order.length !== req.order.length || prior.plan.order.some((t, i) => t !== req.order[i])) return false
  const tasks = new Set(prior.plan.tasks.map((t) => t.task))
  if (Object.keys(req.planned).some((k) => !tasks.has(k))) return false
  return prior.plan.tasks.every((t) => (req.planned[t.task] ?? null) === t.planned)
}

/** 이전 시도의 키를 다시 쓸지 — 서명이 같을 때만 */
export function keyFor(pending: { key: string; sig: string } | null, sig: string, fresh: () => string): { key: string; sig: string } {
  return pending && pending.sig === sig ? pending : { key: fresh(), sig }
}

/** Saved operating quantity is independent of the currently allocated stage.
 * Replay only this template's core TASK policies; restoration restores the prior policy snapshot.
 */
export function transferPolicySnapshots(template: string, history: readonly SavedPlanVersion[]): Record<number, Partial<Record<string, number>>> {
  const core = new Set(templateOf(template)?.core ?? [])
  let policy: Partial<Record<string, number>> = {}
  const snapshots = new Map<number, Partial<Record<string, number>>>()
  for (const version of [...history].sort((a, b) => a.version - b.version)) {
    if (version.reason === 'restore' && version.restoredFrom != null && snapshots.has(version.restoredFrom)) {
      policy = { ...snapshots.get(version.restoredFrom) }
      snapshots.set(version.version, { ...policy })
      continue // current stage quantities in a rebuilt restore payload are not a new transfer decision
    }
    for (const task of version.plan.tasks ?? []) {
      if (core.has(task.task) && task.stage === 'transfer' && task.planned !== null && Number.isInteger(task.planned) && task.planned >= 1) policy[task.task] = task.planned
    }
    snapshots.set(version.version, { ...policy })
  }
  return Object.fromEntries(snapshots)
}

export function transferPolicy(template: string, history: readonly SavedPlanVersion[]): Partial<Record<string, number>> {
  const snapshots = transferPolicySnapshots(template, history)
  const latest = history.reduce((n, v) => Math.max(n, v.version), 0)
  return snapshots[latest] ?? {}
}

/** A restored CHECK allocation can inherit a TRANSFER policy from an older version. */
export function transferRestoreShortage(view: WorkspacePlanView, version: number): string | null {
  for (const [id, amount] of Object.entries(view.restoreTransfer?.[version] ?? {})) {
    const p = view.tasks.find(t => t.task === id)
    if (!p || !view.core.includes(id) || p.achievement === 'resolved' || p.transferAvailable === undefined) continue
    if (amount !== undefined && amount > p.transferAvailable) return id
  }
  return null
}
