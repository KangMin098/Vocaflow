// apps/web/src/components/csat/diagnosis/map/TaskInspector.tsx
//
// 학습지도 v6.2 §9.2 ③ TASK Inspector — 위에 「TASK 이름 + 다음 한 가지 행동」을 고정하고, 아래에
//   현재와 목표 / 기출과 출제 논리 / 교재 · 학습 · 계획 / 결과와 개선(지원 공백 — 접힘).
// 값은 taskInspector(DTO) · composeV4 결과 그대로 — 여기서 판정하지 않는다. 같은 정보를 다른 탭 · 아래 대시보드에 반복하지 않는다.
// 관리 진단(공급·자격·연구·코드북)은 렌더하지 않는다. 기출은 노출 보호를 통과한 항목만 연결한다.

'use client'

import { ArrowRight, ChevronDown, PlayCircle, Target, ClipboardCheck, Route, FileText } from 'lucide-react'
import Link from 'next/link'

import { track } from '@/lib/analytics/client'
import type { MapPageData } from '@/lib/csat/map/load'
import { learnerLabel } from '@/lib/csat/map/v62/wording'
import { nodeLine } from '@/lib/csat/map/v62/node-line'
import { withMapReturn } from '@/lib/csat/map-return'
import { studyHref, studyVersionsOf } from './study-av'
import { outgoingCtx } from '@/lib/csat/map/v62/return-ctx'
import { ranksOf } from '@/lib/csat/map/v62/rank'
import { entriesFor, researchTypeOf } from '@/lib/csat/bridge/entry'
import { confirmLinksOf } from '@/lib/csat/map/v4/compose'
import { savedTransferOf } from '@/lib/csat/map/v4/compose'
import { checkKeysOfTask, evidenceKeysOfTask, type TaskId } from '@/lib/csat/map/v4/definition'
import { transferDoneOf } from '@/lib/csat/map/v4/plan'
import { TRANSFER_PASSAGES } from '@/lib/csat/map/v4/workspace'
import { transferTarget } from '@/lib/csat/map/lifecycle-evidence'
import { toItemSlug } from '@/lib/csat/item-slug'
import { returnRecap } from '@/lib/csat/map/v62/return-recap'
import { replanNeeded } from '@/lib/csat/map/v62/next-action'
import { returnSummary } from '@/lib/csat/map/v62/learner-guide'
import type { ReturnNote } from '@/lib/csat/map/v62/return-ctx'

import type { V4View } from '@/lib/csat/map/v4/compose'
import { DOMAIN_NAME, taskOf, templateOf } from '@/lib/csat/map/v4/definition'
import { NEED_LABEL } from '@/lib/csat/map/v4/to-be'
import { STAGE_BLOCKED_LABEL, STAGE_LABEL, type StageKey } from '@/lib/csat/map/v4/workspace'
import { DOMAIN_QUESTION, type InspectorEvidence, type TaskInspectorDTO } from '@/lib/csat/map/v62/graph'
import type { NotActionableReason } from '@/lib/csat/map/v62/rank'
import { MAINTAIN_PASSED_LABEL } from '@/lib/csat/map/v62/maintenance-state'

import { integratedObservation, OBSERVATION_LABEL, OBSERVATION_NOTE } from '@/lib/csat/map/v4/observation'

import { LearnerEvidenceSummary } from './EvidenceClaims'
import { PopupSection } from './PopupContent'
import { taskLabel } from './WorkspaceList'
import u from './unified.module.css'
import d from './detail.module.css'

export const EVIDENCE_V62_LABEL: Record<InspectorEvidence, string> = {
  unmeasurable: '확인 활동 준비 중',
  not_measured: '아직 푼 문항이 없어요',
  analysis_pending: '아직 푼 문항이 없어요',
  insufficient: '관찰 근거 부족',
  axis_observation: '기출 기록에서 관찰 · 확정 아님',
  checking: '혼자 풀어 보는 중',
  need_confirmed: '이 조건에서 보완 필요',
  passed_current_policy: '다시 확인 통과',
  recheck_due: '다시 확인할 때',
}

export const NEED_V62_LABEL = { ...NEED_LABEL, CONFIRM: '혼자 풀어 보기 필요', RELEVANCE_UNKNOWN: '목표 시험과의 연결 확인 전' } as const

export const BLOCKED_LABEL: Record<NotActionableReason, string> = {
  content_gap: '확인 콘텐츠를 준비하고 있어요',
  stage_locked: '앞 단계를 마치면 열려요',
  repair_material_needed: '바로잡기 자료가 필요해요 — 학습 묶음에서 「자료 받기」로 설명 · 안내 연습을 받아요(틀린 평가 문항은 다시 풀지 않아요)',
  material_needed: '새 자료가 필요해요 — 학습 묶음에서 「자료 받기」를 눌러 주세요',
  canon_hold: '측정 방법을 정하는 중이에요(보류)',
  relevance_unknown: '목표 시험 문항과의 연결을 아직 검토하지 않았어요',
  no_next_activity: '지금 바로 할 활동은 없어요',
  // T-0082 — 지금 확인 통과 · 유지 확인 기준 미정(앞 단계 미완료 · 숙달 아님)
  maintain_pending: MAINTAIN_PASSED_LABEL,
}

/** 이 TASK 의 학습 묶음 — 복귀한 묶음이 이 TASK 를 담으면 그것, 아니면 이 TASK 를 중심으로 하는 묶음, 아니면 처음 담은 묶음 */
export function homeWsOf(task: string, view: V4View, restoreWs: string | null): string | null {
  const planIds = Object.keys(view.plans)
  return (restoreWs && view.plans[restoreWs]?.tasks.some((x) => x.task === task) ? restoreWs : null)
    ?? planIds.find((id) => view.plans[id].core.includes(task))
    ?? planIds.find((id) => view.plans[id].tasks.some((x) => x.task === task))
    ?? null
}

/** T-0062 — 돌아온 뒤 정리의 재료(서버 기록만 · 판정 없음). TASK 서랍과 복원되는 Workspace 팝업이 같은 값을 쓴다 */
export type ReturnRef = { item: string | null; attempt: string | null } | null
export function recapFor(task: TaskId, view: V4View, data: MapPageData, home: string | null, ret: ReturnRef = null) {
  const savedWs = home && data.v4?.saved?.status === 'installed' ? data.v4.saved.byTemplate[home] ?? null : null
  return returnRecap({
    keys: evidenceKeysOfTask(task),
    activityRef: ret?.item ? `authored:${ret.item}` : null,
    activityAttempt: ret?.attempt ?? null,
    attempts: data.findAttempts,
    activity: data.lifecycleActivity,
    // 근거 묶음(evidence-claims)이 없는 TASK(보조 · 창작 전용)는 같은 수행 원장에서 기존 transferDoneOf 로 센다 — 원장을 못 읽었으면 확인 불가
    transfer: view.evidence?.[task]?.instructionPath ?? (data.lifecycleActivity ? fallbackTransfer(task, view, data) : undefined),
    ledger: view.evidence?.[task]?.ledger ?? (data.lifecycleActivity ? 'complete' : 'unknown'),
    history: savedWs?.history ?? [],
    proposalDiffers: !!home && replanNeeded(task, home, view, data.v4?.saved),
  })
}

/** 저장 운영량(옛 · 부분 저장 입력이면 없음으로 — 정본 기본 2지문) */
function savedTransferSafe(data: MapPageData, task: TaskId): number | undefined {
  try { return savedTransferOf(data)[task] } catch { return undefined }
}

function fallbackTransfer(task: TaskId, view: V4View, data: MapPageData) {
  const plan = view.taskPlans?.find((p) => p.task === task) ?? null
  return {
    transferDone: transferDoneOf(task, view.asIs?.tasks?.[task]?.check?.verifiedAt ?? null, data.lifecycleActivity ?? []),
    // 계획량은 StepSheet · PLAN 과 같은 transferTarget(저장 운영량 > 정본 2지문 · 자료 부족으로 줄이지 않음)
    transferPlanned: plan?.stage === 'transfer' ? transferTarget(plan.transferAvailable ?? plan.quantity.available, savedTransferSafe(data, task), TRANSFER_PASSAGES) : null,
  }
}

/** 복원되는 Workspace 팝업에 보일 「돌아온 뒤」 문장 — TaskInspector 의 summary 와 같은 계산(같은 TASK · 같은 묶음) */
export function returnLinesFor(task: TaskId, view: V4View, data: MapPageData, home: string | null, notes: readonly ReturnNote[], ret: ReturnRef = null): string[] {
  const need = view.toBe?.needs.find((n) => n.task === task)?.type ?? null
  const savedWs = home && data.v4?.saved?.status === 'installed' ? data.v4.saved.byTemplate[home] ?? null : null
  const plan = view.taskPlans.find((p) => p.task === task) ?? null
  return returnSummary({
    check: view.asIs.tasks[task]?.check ?? null,
    taskDisplay: taskOf(task).name,
    recap: recapFor(task, view, data, home, ret),
    remaining: need ? NEED_V62_LABEL[need] : view.toBe ? '이 목표에서 지금 요구 없음' : '목표를 정하면 보여요',
    nextLabel: plan?.next?.label ?? null,
    notes,
    planVersion: savedWs?.latest.version ?? null,
    goalVersion: data.v4?.saved?.goalVersionId ?? null,
  })
}

/** 학습계획 편집(PlanSection)은 Workspace 상세 모달의 계획 탭에서 연다(LM-W1) — 여기서는 열기 요청만 */
export function TaskInspector({ ins, view, data, past, restoreWs, planOpen, onTogglePlan, returned = null, returnRef = null, embedded = false }: { ins: TaskInspectorDTO; view: V4View; data: MapPageData; past: boolean; restoreWs: string | null; planOpen: boolean; onTogglePlan: (ws: string) => void; returned?: readonly ReturnNote[] | null; returnRef?: ReturnRef; embedded?: boolean }) {
  const t = ins.task
  const def = taskOf(t.id)
  const need = view.toBe?.needs.find((n) => n.task === t.id) ?? null
  const home = homeWsOf(t.id, view, restoreWs)
  // 기출 해부로 열어도 되는 문항(노출 규칙) — 이 TASK 를 직접 확인하는 과제 키의 확인 · 전이 문항을 대조한다
  const keys = checkKeysOfTask(t.id)
  const confirmAll = confirmLinksOf(data)
  const confirmMine = keys.flatMap((k) => confirmAll[k] ?? [])
  const transferMine = keys.flatMap((k) => data.v4?.transferTargets?.[k] ?? [])
  const check = view.asIs.tasks[t.id]?.check ?? null
  // FINAL §3 — 통합 관찰 TASK 는 하위 TASK 의 직접 확인 근거만으로 상태를 보인다(점수 없음)
  const obs = t.kind === 'integrated' ? integratedObservation(t.id, view.asIs) : null
  // 대량작업 H — 학습자에게 보이는 기출 목록은 같은 지문 보호(노출 원장)까지 거친 entriesFor 로. 공급 · 계획 계산은 위 study 그대로(엔진 입력 불변)
  // 보호 입력은 실행 가능 여부로 거르기 전의 전이 예약 전체(T-0159 Codex P1) — 없으면 원장 오류로 보고 연구 사례를 보류한다
  const reserved = data.v4?.transferReserved
  const transferProtect = reserved ? keys.flatMap((k) => reserved[k] ?? []).map((target) => ({ target, href: '', label: '' })) : transferMine
  // T-0186 — 기출 해부 링크에 실을 결속 분석 판본(지도 자료가 실어 줄 때만 · 모르면 싣지 않는다)
  const studyAv = studyVersionsOf(data.v4)
  const entry = entriesFor({
    task: t.id,
    need: ranksOf(view).needRank.find((r) => r.task === t.id) ?? null,
    goalNeed: need,
    goalSet: !!view.toBe,
    check,
    confirm: confirmMine,
    transfer: transferProtect,
    // 기출 목록 보호 전용 원장(연구 사례 지문 키 포함) — 평가 원장(assessmentExposure)은 공급 계산용으로 따로 둔다(T-0159 Codex r2 P1)
    ledger: reserved ? data.v4?.studyExposure ?? { status: 'error', failed: [] } : { status: 'error', failed: [] },
    typeOf: researchTypeOf,
    ctx: past ? {} : outgoingCtx(data.v4?.saved, t.id, home),
  })
  const savedWs = home && data.v4?.saved?.status === 'installed' ? data.v4.saved.byTemplate[home] ?? null : null
  const ws = home ? [view.plan.primary, ...view.plan.others].find((w) => w?.id === home) ?? null : null
  const remaining = ins.now.need ? NEED_V62_LABEL[ins.now.need] : view.toBe ? '이 목표에서 지금 요구 없음' : '목표를 정하면 보여요'
  // 「마쳤어요」 는 계획한 지문 수를 채웠을 때만(1지문 경험 ≠ 단계 완료)
  // T-0062 — 0편 · 일부(n/m) · 계획만큼 · 확인 불가를 섞지 않는다(1/2편을 「기록 없음」 · 「마쳤어요」로 말하지 않는다)
  const recap = recapFor(t.id as TaskId, view, data, home, returned ? returnRef : null)
  const summary = returned ? returnSummary({ check, taskDisplay: t.name, recap, remaining, nextLabel: ins.next?.label ?? null, notes: returned, planVersion: savedWs?.latest.version ?? null, goalVersion: data.v4?.saved?.goalVersionId ?? null }) : null

  return (
    <aside className={u.inspector} aria-labelledby={embedded?undefined:'ins-h'} aria-label={embedded?'내 기록과 학습 경로':undefined} data-testid="task-inspector" data-task={t.id}>
      {!embedded && <header className={u.insHead}>
        <p className={u.insEyebrow}>
          {DOMAIN_NAME[t.domain]}
          {t.kind === 'integrated' && <span className={u.chip}>통합 관찰</span>}
          {t.hold && <span className={u.chip}>보류</span>}
        </p>
        <h2 id="ins-h" className={u.insTitle}>{def.name}</h2>
        <p className={u.fine}>{DOMAIN_QUESTION[t.domain]}</p>
        {past ? (
          <p className={u.insBlocked}>과거 기준 보기에서는 학습 활동을 시작하지 않아요.</p>
        ) : ins.next ? (
          <Link
            href={withMapReturn(ins.next.href, outgoingCtx(data.v4?.saved, t.id, home))}
            className={u.cta}
            data-testid="inspector-next"
            onClick={() => {
              const slug = home?.replace(/^ws\./, '')
              if (slug === 'central-meaning' || slug === 'option-match' || slug === 'evidence-locate' || slug === 'cohesion') track({ name: 'csat_workspace_suggestion_applied', props: { workspace: slug, stage: ins.plan?.stage === 'recheck' ? 'recheck' : 'check' } })
            }}
          >
            <PlayCircle size={16} strokeWidth={1.9} aria-hidden="true" />
            {learnerLabel(ins.next.label)}
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        ) : (
          <p className={u.insBlocked} data-testid="inspector-blocked" data-reason={ins.blocked ?? 'none'}>{BLOCKED_LABEL[ins.blocked ?? 'no_next_activity']}</p>
        )}
      </header>}

      <div className={u.insBody}>
        {obs && (
          <section className={u.insSec} aria-labelledby="ins-obs" data-testid="inspector-observation" data-state={obs.state}>
            <h3 id="ins-obs" className={u.insH}>통합 관찰 — {OBSERVATION_LABEL[obs.state]}</h3>
            <p className="break-keep">{OBSERVATION_NOTE[obs.state]}</p>
            <ul className={u.ledger}>
              {obs.parts.map((p) => (
                <li key={p.task} className="break-keep" data-part={p.task} data-evidence={p.evidence}>
                  {taskLabel(p.task).name} — {p.evidence === 'direct' ? '혼자 풀어 봄' : p.evidence === 'no_direct' ? '아직 혼자 풀어 보기 전' : '확인 자료 준비 중'}
                </li>
              ))}
            </ul>
          </section>
        )}
        {summary && (
          <section className={u.insSec} aria-labelledby="ins-return" data-testid="inspector-return-summary" role="status">
            <h3 id="ins-return" className={u.insH}>돌아온 뒤 — 무엇이 기록됐나</h3>
            <ul className={u.ledger}>{summary.map((x) => <li key={x} className="break-keep">{x}</li>)}</ul>
          </section>
        )}
        <PopupSection id="ins-now" title="현재와 목표" icon={Target}>
          <dl className={d.evidenceTable}>
            <dt>지금 근거</dt>
            <dd data-testid="inspector-evidence" data-evidence={ins.now.evidence}>{nodeLine(t.id, view.asIs, EVIDENCE_V62_LABEL[ins.now.evidence], data.v4?.otherEffort, data.v4?.changes?.byTask[t.id]).text}</dd>
            {ins.now.observed && ins.now.observed.independent > 0 && (
              <>
                <dt>확인에 쓴 문항</dt>
                <dd>서로 다른 문항 {ins.now.observed.independent}개(혼자 처음 푼 것만)</dd>
              </>
            )}
            <dt>목표까지</dt>
            <dd data-testid="inspector-need">
              {ins.now.need ? `${NEED_V62_LABEL[ins.now.need]}${ins.now.needRank ? ` · 순서 ${ins.now.needRank}` : ''}` : view.toBe ? '이 목표에서 지금 요구 없음' : '목표를 정하면 보여요'}
            </dd>
            <dt>다 했다고 보는 기준</dt>
            <dd>{def.learner_criterion}</dd>
          </dl>
          {ins.now.timingHeld > 0 && <p className={u.fine} data-testid="inspector-timing-held" data-n={ins.now.timingHeld}>확인 문항 {ins.now.timingHeld}개는 해설 열람 시각과 제출 순서를 확인할 수 없어 이번 독립 확인에 반영하지 않았어요 — 틀렸다는 뜻이 아니에요.</p>}
          <p className={u.fine}>근거 상태는 실력 점수가 아니에요. 확인 전 · 보류는 부족하다는 뜻이 아니에요.</p>
        </PopupSection>

        {view.evidence?.[t.id] && (
          <PopupSection id="ins-claims" title="기록으로 말할 수 있는 것" icon={ClipboardCheck}>
            <LearnerEvidenceSummary e={view.evidence[t.id]!} />
          </PopupSection>
        )}

        <PopupSection id="ins-plan" title="학습 경로 · 필요한 자료" icon={Route}>
          {ws && home ? (
            <>
              <p className={u.p}><strong>{templateOf(home)?.name ?? ws.name}</strong> — {ws.goal}</p>
              <ol className={u.stages} aria-label="학습 단계">
                {(['check', 'repair', 'transfer', 'recheck'] as StageKey[]).map((k) => {
                  const s = ws.stages[k]
                  const done = !s.ready && s.blocked === null
                  return (
                    <li key={k} className={u.stage} data-stage={k} data-ready={s.ready} data-blocked={s.blocked ?? ''} data-current={ins.plan?.stage === k}>
                      <span className={u.stageName}>{STAGE_LABEL[k]}</span>
                      <span className={u.stageNote}>{s.ready ? (s.count !== null ? `할 수 있어요 · ${s.count}문항` : '할 수 있어요') : done ? '마쳤어요' : STAGE_BLOCKED_LABEL[s.blocked!]}</span>
                    </li>
                  )
                })}
              </ol>
              {ins.plan && <p className={u.fine}>이번 계획 수행 {ins.plan.done}{ins.plan.planned !== null ? ` / ${ins.plan.planned}` : ''} — 수행량은 실력 점수가 아니에요.</p>}
              {view.plans[home] && (
                <button type="button" className={u.ghost} aria-haspopup={embedded ? undefined : 'dialog'} aria-expanded={planOpen} onClick={() => onTogglePlan(home)} data-testid="inspector-plan-toggle">
                  <ChevronDown size={14} aria-hidden="true" className={u.chev} data-open={planOpen} />
                  학습계획 열기 · 조정
                </button>
              )}
            </>
          ) : (
            <p className={u.p} data-testid="inspector-no-ws">{t.hold ? '측정 방법이 정해지면 학습 묶음이 생겨요.' : '이 학습 항목을 다루는 학습 묶음의 확인 콘텐츠를 준비하고 있어요. 준비 전이라도 부족하다는 뜻은 아니에요.'}</p>
          )}
          {(entry.entries.length > 0 || entry.withheld > 0) && (
            <div className={u.sub} data-testid="inspector-study">
              <p className={u.subH}>기출에서는 어떻게 쓰이나요?</p>
              {entry.entries[0] && (
                <p className={u.fine} data-testid="inspector-study-goal" data-goal={entry.entries[0].rationale.goalRole.status}>
                  {(() => {
                    const g = entry.entries[0].rationale.goalRole
                    return g.status === 'linked' ? `목표 시험에서 이 능력이 걸린 문항 ${g.items}개 · 회당 ${g.pointsPerExam}점이에요. 점수 상승을 약속하지는 않아요.` : g.status === 'goal_not_set' ? '목표를 정하지 않아 목표와의 관계는 계산하지 않았어요.' : '목표와의 관계를 확인하지 못했어요.'
                  })()}
                </p>
              )}
              {entry.entries.length > 0 ? (
                <ul className={`${u.studyList} ${d.examRows}`}>
                  {entry.entries.map((e) => {
                    const r = e.rationale
                    return (
                      <li key={e.item} data-basis={r.why.basis} data-fit={r.fit}>
                        <Link
                          href={past ? `/csat/item/${toItemSlug(e.item)}` : studyHref(e.href, e.item, studyAv)}
                          className={u.studyLink}
                          data-testid="inspector-study-link"
                        >
                          <FileText size={17} aria-hidden="true" />{e.item.replace('#', ' · ')}번
                          <span className={u.bStatus}>{r.why.basis === 'attempted_check_item' ? '이미 풀어 본 확인 문항' : 'AI 분석 학습 예시'}</span>
                        </Link>
                        <details className={u.fine}><summary>이 기출을 보는 이유</summary><p className={u.studyWhy} data-testid="inspector-study-why">
                          왜: {r.why.need}{r.why.confirmed ? '' : ' — 근거가 아직 부족해 약점으로 확정하지 않았어요'}
                          {r.skills.length > 0 && <> · 판단 능력: {r.skills.map((s) => s.label).join(' / ')}</>}
                          {r.fit === 'other' && ' · 다른 유형에서 같은 판단이 쓰인 사례'}
                        </p></details>
                      </li>
                    )
                  })}
                </ul>
              ) : (
                <p className={u.fine}>확인 문항을 하나 풀면 그 문항의 출제 의도와 정답 · 오답 설계를 여기서 볼 수 있어요.</p>
              )}
              {entry.entries.length > 0 && (
                <p className={u.fine} data-testid="inspector-study-meaning">해설과 정답을 보는 것은 이해를 돕는 학습이에요. 혼자 판단한 기록으로는 세지 않아요 — 혼자 판단했는지는 아직 안 본 확인 문항으로 확인해요.</p>
              )}
              {entry.withheld > 0 && (
                <p className={u.fine} data-testid="inspector-study-withheld" data-ledger={entry.ledger}>
                  아직 안 푼 확인 · 다른 글 적용 문항과 그와 같은 지문의 문항 {entry.withheld}개는 해설을 먼저 보면 혼자 푼 기록으로 쓸 수 없어서, 풀기 전에는 여기서 열지 않아요.
                  {entry.ledger !== 'ok' && ' 지금은 본 기록을 읽지 못해 연구 사례도 잠시 닫았어요.'}
                </p>
              )}
            </div>
          )}
        </PopupSection>

      </div>

    </aside>
  )
}
