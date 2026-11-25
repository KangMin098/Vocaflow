// apps/web/src/components/csat/diagnosis/map/StepSheet.tsx
//
// 학습 단계 시트 — 학습 지도에서 단계를 누르면 열린다. 학생이 읽는 순서(2026-10-07 사용자 지시):
//   ① 이 힘이 무엇인가 ② 내 기출 기록 ③ 지금 확인할 것(확인하기 과제)
//   ④ 원인이 확인되면 이어지는 학습 ⑤ 수능/목표/미확인 설명(접힘) ⑥ 상세 근거(접힘)
// 라인 코드 · 내부 분류명 · 표시 기준은 ⑥ 「상세 근거」 안에만 둔다. 원인 확인 전에는 처방처럼 보이지 않게 — 확인하기만 지금 할 일.

'use client'

import { BookOpen, ChevronDown, ClipboardCheck, Eye, Lightbulb, Search, X, Target, HelpCircle } from 'lucide-react'
import { useEffect, useState } from 'react'

import { CORE_STATUS_LABEL, LEGACY_PROXY_LABEL, THRESHOLD_NOTE } from '@/lib/csat/map/core'
import { EVIDENCE_LABEL, STAGE_WORD, type StepView } from '@/lib/csat/map/learner-path'
import type { MapPageData } from '@/lib/csat/map/load'
import { FIND_STATE_LABEL, findOutcome } from '@/lib/knowledge/find-outcome'
import { decideStep } from '@/lib/knowledge/learning-decision'
import { PRACTICE_SLUG } from '@/lib/knowledge/practice'
import { skillDiagnosis } from '@/lib/csat/map/skill-diagnosis'
import { NO_EVIDENCE, lifecycleEvidence, passageIdentity, transferTarget } from '@/lib/csat/map/lifecycle-evidence'
import { savedTransferOf } from '@/lib/csat/map/v4/compose'
import { checkedTaskOfKey } from '@/lib/csat/map/v4/definition'
import { transferDoneOf } from '@/lib/csat/map/v4/plan'
import { TRANSFER_PASSAGES } from '@/lib/csat/map/v4/workspace'
import type { PracticeResult } from '@/lib/csat/map/practice-results'
import { STAGE_ORDER, stageOf } from '@/lib/csat/map/prescription'

import { useModalFocus } from '../useModalFocus'
import { useCloseOnBack } from '@/lib/ui/use-close-on-back'

import { STEP_ICON } from './icons'
import { LifecycleStrip, PRACTICE_HREF, SkillPrescription, SkillStatusLine, StepReadiness } from './SkillPrescription'
import p from './popup.module.css'
import { stepGoalLink } from '@/lib/csat/map/goal-view'
import { withMapReturn } from '@/lib/csat/map-return'
import l from './learner.module.css'
import type { useTaskDone } from './useTaskDone'

export function StepSheet({ data, step, tasks, onClose, startAt, embedded = false }: { data: MapPageData; step: StepView; tasks: ReturnType<typeof useTaskDone>; onClose: () => void; startAt?: 'check'; embedded?: boolean }) {
  const ref = useModalFocus<HTMLDivElement>()
  useCloseOnBack(!embedded, onClose)
  const [more, setMore] = useState(false)
  useEffect(() => {
    if (embedded) return
    const before = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = before }
  }, [onClose, embedded])
  useEffect(() => {
    if (startAt === 'check') document.getElementById('step-check')?.scrollIntoView({ block: 'start' })
  }, [startAt])
  const lineTasks = data.tasks.filter((t) => step.lines.includes(t.line_code))
  const find = lineTasks.filter((t) => stageOf(t.id) === 'FIND')
  // 확인 문항 결과 → 확인된 학습 요구(서로 다른 확인 문항 2개 이상 · 독립 첫 시도). 연결된 확인 문항이 있을 때만
  const findTargets = find.map((t) => data.practiceLinks?.[t.id]).filter((x): x is NonNullable<typeof x> => !!x).flatMap((x) => (x.confirm ?? [x]).map((c) => ({ itemRef: c.target, taskKey: c.taskKey })))
  // 확인 기록을 못 읽었으면(undefined) 판정하지 않는다 — 「아직 확인 안 함」으로 잘못 보이지 않게
  const outcome = findTargets.length && data.findAttempts ? findOutcome(findTargets, data.findAttempts) : null
  // 기능 단위 직접 확인(verified_diagnosis · 이 원리만) — 확인 문항 묶음의 독립 첫 시도로 확정 · CHECK · 재진단. 서버 시각이 없으면 판정하지 않는다
  const skill = findTargets.length && data.findAttempts && data.now ? skillDiagnosis(findTargets, data.findAttempts, new Date(data.now)) : null
  // 다시 확인하기 — 확정에 쓰지 않았고 아직 풀지 않은 확인 문항
  const confirmLinks = find.flatMap((t) => data.practiceLinks?.[t.id]?.confirm ?? [])
  const checkLinks = skill ? confirmLinks.filter((c) => skill.check.remaining.includes(c.target)) : []
  // 바로잡기 · 적용 수행 근거 — 본인 시도 전부(첫 시도만이 아니다). 기록을 못 읽었으면 근거 없음으로(완료로 보이지 않게)
  // 바로잡을 문항 — 다시 확인에서 막혔으면 그 문항, 아니면 확정에 쓴 문항(Codex P2)
  const toRepair = skill?.status === 'still_needed' && skill.check.wrongItems?.length ? skill.check.wrongItems : skill?.verifiedItems ?? []
  const repairLinks = confirmLinks.filter((c) => toRepair.includes(c.target))
  // 다른 글에 적용(Practice) — 이 단계 확인 문항의 원리에 Practice 가 있을 때만(다른 원리 · 다른 단계 링크를 섞지 않는다)
  const stepKeys = [...new Set(findTargets.map((t) => t.taskKey))]
  const transferHref = stepKeys.length === 1 ? PRACTICE_HREF[stepKeys[0]] ?? null : null
  // LM-G1.2 — 적용 「마침」은 계획(PLAN)과 같은 진행 · 계획량으로(1회 경험 ≠ 2지문 완료). 이 단계 키가 하나의 v4 TASK 를 직접 확인할 때만
  const v4Task = stepKeys.length === 1 ? checkedTaskOfKey(stepKeys[0]) : null
  const transferCandidates = data.v4?.transferTargets?.[stepKeys[0]]
  const transferAvailable = transferCandidates ? new Set(transferCandidates.map(l => passageIdentity(l.target, l.passageKey)).filter(Boolean)).size : data.v4?.transferItems?.[stepKeys[0]] ?? 0
  const transferPlan = v4Task && skill?.verifiedAt && data.lifecycleActivity
    ? { transferDone: transferDoneOf(v4Task, skill.verifiedAt, data.lifecycleActivity), transferPlanned: transferTarget(Math.min(transferAvailable, TRANSFER_PASSAGES), savedTransferOf(data)[v4Task], TRANSFER_PASSAGES) }
    : {}
  const ev = { ...(skill && data.lifecycleActivity ? lifecycleEvidence(skill, findTargets, data.lifecycleActivity) : NO_EVIDENCE), transferReady: !!transferHref && transferAvailable > 0, ...transferPlan }
  // 원리 기반 학습 결정 — 확인된 요구 → 다음 할 일(정책 버전 · 원리 · 방법 id 를 함께 남긴다)
  const decisionTask = find.find((t) => data.practiceLinks?.[t.id]?.chain)
  const decisionLink = decisionTask ? data.practiceLinks?.[decisionTask.id] : undefined
  const decision = decisionTask && decisionLink?.chain && data.findAttempts
    ? decideStep({
        stepKey: step.key,
        findTaskId: decisionTask.id,
        outcome,
        chain: decisionLink.chain,
        confirm: decisionLink.confirm.map((c) => ({ itemRef: c.target, href: c.href, label: c.label })),
        triedItems: [...new Set(data.findAttempts.filter((f) => f.phase === 'practice' && f.activity !== 'practice' && decisionLink.confirm.some((c) => c.target === f.itemRef && c.taskKey === f.taskKey)).map((f) => f.itemRef))],
        practiceHref: decisionLink.taskKey === PRACTICE_SLUG ? `/csat/practice/${PRACTICE_SLUG}` : null,
      })
    : null
  const later = STAGE_ORDER.filter((s) => s !== 'FIND').map((s) => ({ stage: s, tasks: lineTasks.filter((t) => stageOf(t.id) === s) }))
  const nameOf = (code: string) => data.nodes.find((n) => n.code === code)?.name ?? code
  const Icon = STEP_ICON[step.key]
  const link = stepGoalLink(step, data.model)
  // 직접 확인 전에는 원인을 모른다 — 관찰은 결과의 모습일 뿐이다(verified_diagnosis 게이트)
  const unknown =
    step.evidence === 'verified'
      ? '혼자 풀어 본 원인이 있어요. 새 시험이나 다시 확인에서 같은 모습이 이어지는지는 아직 몰라요.'
      : step.evidence === 'none' || step.evidence === 'pending' || step.evidence === 'more'
        ? '이 단계가 지금 어떤지 판단할 기록이 아직 부족해요.'
        : '틀린 이유가 정말 이 단계 때문인지는 아직 몰라요. 확인 활동을 해 봐야 알 수 있어요.'
  const a = step.axisView
  const observed =
    step.evidence === 'none'
      ? '아직 이 단계를 볼 기출 기록이 없어요. 시험을 기록하면 보여요.'
      : step.evidence === 'pending'
        ? '기록은 받았지만, 기록한 시험의 단계별 분석이 아직 준비 중이에요.'
      : step.evidence === 'more'
        ? '기록이 조금 있지만 판단하기엔 모자라요. 시험을 더 기록하면 보여요.'
        : step.evidence === 'focus'
          ? '최근 기출 기록에서 이 단계를 먼저 확인할 필요가 보였어요. 아직 약점으로 확정된 것은 아니에요.'
          : step.evidence === 'verified'
            ? '혼자 풀어 본 결과가 있어요.'
            : '기출 기록에서 이 단계가 관찰됐어요. 원인을 확인하기 전이라 실력으로 판정하지 않아요.'

  return (
    <div className={embedded ? undefined : p.overlay} onMouseDown={(e) => !embedded && e.target === e.currentTarget && onClose()}>
      <div ref={embedded ? undefined : ref} className={embedded ? p.embeddedSheet : `${p.modal} ${l.sheet}`} role={embedded ? 'region' : 'dialog'} aria-modal={embedded ? undefined : true} aria-labelledby="step-title" data-step-sheet={step.key}>
        <div className={p.head}>
          <span className={l.sheetIcon} aria-hidden="true">
            <Icon size={16} strokeWidth={1.9} aria-hidden={true} />
          </span>
          <h2 id="step-title" className={l.sheetTitle}>{step.name}</h2>
          <span className={l.badge} data-e={step.evidence}>{EVIDENCE_LABEL[step.evidence]}</span>
          <button type="button" className={l.close} onClick={onClose} aria-label={embedded ? '기출 근거 접기' : '닫기'}>
            <X size={16} aria-hidden="true" />
          </button>
        </div>
        <div className={`${p.body} ${l.sheetBody}`}>
          <section className={l.block}>
            <h3 className={l.blockH}><BookOpen size={14} strokeWidth={1.9} aria-hidden="true" />이 힘은</h3>
            <p className={l.lead}>{step.what}</p>
          </section>

          <section className={l.block}>
            <h3 className={l.blockH}><Eye size={14} strokeWidth={1.9} aria-hidden="true" />내 기출 기록에서</h3>
            <p className={l.text}>{observed}</p>
          </section>

          <section className={`${l.block} ${l.now}`} id="step-check">
            <h3 className={l.blockH}><Search size={14} strokeWidth={1.9} aria-hidden="true" />지금 확인할 것 — {STAGE_WORD.FIND}</h3>
            <LifecycleStrip skill={skill} hasTargets={findTargets.length > 0} ev={ev} />
            {findTargets.length === 0 && <StepReadiness step={step.key} />}
            {outcome && (!skill || skill.status === 'unverified') && (
              <p className={l.text} data-testid="find-outcome" data-state={outcome.state}>
                <strong>혼자 풀어 본 결과 · {FIND_STATE_LABEL[outcome.state]}</strong> — {outcome.message}
              </p>
            )}
            <SkillStatusLine skill={skill} />
            {/* 원리 기반 결정 — 직접 확인 줄(SkillStatusLine)이 상태를 말하면 겹치지 않게 숨긴 추적 정보로만 남기고,
                그 줄이 비어 있을 때(미확인 · 엇갈림 · 확인 문항 소진 등)는 다음 할 일을 보인다 — 연습 · 다시 확인 링크가 끊기지 않게(Codex P1) */}
            {decision && decision.action !== 'no_principle' && (
              <p
                className={l.text}
                data-testid="learning-decision"
                data-action={decision.action}
                data-policy={decision.trace.policyVersion}
                data-principle={decision.trace.principleId ?? ''}
                data-method={decision.trace.methodId ?? ''}
                data-task-item={decision.trace.taskId ?? ''}
                data-versions={JSON.stringify(decision.trace.versions)}
                data-observation={JSON.stringify(decision.trace.observation)}
                data-reason={decision.reason}
              >
                {/* 직접 확인 줄이 상태를 이미 말하면 같은 설명은 빼고 행동(초점 연습 · 새 지문 재확인 링크)만 — 링크까지 숨기면 실제 학습자에게 초점별 연습이 끊긴다(Codex P1) */}
                <strong>다음 할 일</strong>{!(skill && skill.status !== 'unverified') && <> — {decision.message}</>}
                {decision.href && (
                  <>
                    {' '}
                    <a href={withMapReturn(decision.href, { task: decision.trace.taskId ?? null, step: step.key })} className={l.taskMeta} style={{ minHeight: 44, display: 'inline-flex', alignItems: 'center', textDecoration: 'underline' }} data-testid="learning-decision-link">
                      {decision.hrefLabel} →
                    </a>
                  </>
                )}
              </p>
            )}
            {find.length === 0 ? (
              <p className={l.text}>이 단계의 확인 활동은 아직 없어요.</p>
            ) : (
              <ul className={l.tasks}>
                {find.map((t) => {
                  const on = tasks.done.has(t.id)
                  return (
                    <li key={t.id} className={`${l.task} ${on ? l.taskDone : ''}`}>
                      <label className={l.taskCheck}>
                        <input type="checkbox" checked={on} onChange={(e) => tasks.toggle(t.id, e.target.checked)} aria-label={`${t.title} 완료`} />
                      </label>
                      <span className={l.taskMain}>
                        <strong>{t.title}</strong>
                        <span>{t.how}</span>
                        <span className={l.taskMeta}>
                          <ClipboardCheck size={12} strokeWidth={1.9} aria-hidden="true" />
                          {t.done_when} · {t.cadence}
                        </span>
                        {(data.practiceLinks?.[t.id]?.confirm ?? (data.practiceLinks?.[t.id] ? [data.practiceLinks[t.id]] : [])).map((c) => (
                          <a key={c.target} href={withMapReturn(c.href, { task: t.id, step: step.key })} className={l.taskMeta} style={{ minHeight: 44, display: 'inline-flex', alignItems: 'center', textDecoration: 'underline' }} data-testid="find-practice-link" data-task={t.id} data-item={c.target}>
                            {c.label} →
                          </a>
                        ))}
                        {data.practiceResults?.[t.id] && data.practiceResults[t.id].attempts > 0 && <PracticeResultLine r={data.practiceResults[t.id]} practiceHref={data.practiceNext?.[t.id] ?? null} />}
                        {/* 수행 요약 읽기 실패(practiceResults undefined) — 확인 링크가 있는 과제에만. 「수행 0건」(요약은 읽었고 attempts 0)과 다르게 말한다 */}
                        {data.practiceResults === undefined && data.practiceLinks?.[t.id] && (
                          <span className={l.taskMeta} role="status" data-testid="find-practice-unavailable" data-task={t.id}>
                            수행 요약을 지금 읽지 못했어요. 확인을 안 했다는 뜻은 아니에요 — 다시 열면 다시 읽어요.
                          </span>
                        )}
                      </span>
                    </li>
                  )
                })}
              </ul>
            )}
            {tasks.err && <p className={l.err} role="alert">{tasks.err}</p>}
          </section>
          <SkillPrescription skill={skill} groups={later.map((g) => ({ stage: g.stage, titles: g.tasks.map((t) => t.title) }))} transferHref={transferHref} checkLinks={checkLinks} step={step.key} repairLinks={repairLinks} ev={ev} />
          <details className={l.block}>
            <summary className={l.moreBtn}><Lightbulb size={14} strokeWidth={1.9} aria-hidden="true" />수능에서 왜 중요한가</summary>
            <p className={l.text}>{step.why}</p>
          </details>
          <details className={l.block} data-testid="step-goal-link">
            <summary className={l.moreBtn}><Target size={14} strokeWidth={1.9} aria-hidden="true" />목표와의 관계</summary>
            <p className={l.text}>
              {link
                ? <>목표 점수를 계산하는 평가원 최근 {link.exams}회에서 이 단계가 쓰이는 문항은 한 회에 평균 <strong>{link.itemsPerExam}문항 · {link.pointsPerExam}점</strong>이에요{data.model.goalSet ? ` · 목표 ${data.model.goal}점은 한 회 100점 중 ${100 - data.model.goal}점까지 놓쳐도 되는 점수예요` : ''}. 이 단계를 연습하면 몇 점이 오른다는 뜻은 아니에요.</>
                : '목표 계산 기준 시험에서 이 단계에 바로 이어진 문항을 아직 정하지 못했어요. 다른 단계의 문항을 풀 때 함께 쓰이는 힘이에요.'}
            </p>
          </details>
          <details className={l.block} data-testid="step-unknown">
            <summary className={l.moreBtn}><HelpCircle size={14} strokeWidth={1.9} aria-hidden="true" />아직 모르는 것</summary>
            <p className={l.text}>{unknown}</p>
          </details>
          <section className={l.block}>
            <button type="button" className={l.moreBtn} aria-expanded={more} onClick={() => setMore((v) => !v)}>
              <ChevronDown size={14} className={more ? l.rot : ''} aria-hidden="true" />
              상세 근거 보기
            </button>
            {more && (
              <dl className={l.detail}>
                <dt>관찰 상태(규칙 기반)</dt>
                <dd>{CORE_STATUS_LABEL[a.status]}</dd>
                <dt>{LEGACY_PROXY_LABEL}</dt>
                <dd>{a.lines.join('+')} · 라인별 기여 건수 {a.contributions}(중복 포함)</dd>
                <dt>이 단계 과제를 꺼내 오는 기출 상세 분석 항목</dt>
                <dd>{step.lines.map((c) => `${c} ${nameOf(c)}`).join(' · ')}</dd>
                <dt>표시 기준</dt>
                <dd>{THRESHOLD_NOTE}</dd>
                {a.legacyNote && (
                  <>
                    <dt>계산 메모</dt>
                    <dd>{a.legacyNote}</dd>
                  </>
                )}
              </dl>
            )}
          </section>
        </div>
        {!embedded && <div className={p.foot}><button type="button" className={p.pillBtn} onClick={onClose}>닫기</button></div>}
      </div>
    </div>
  )
}

/** 결과 환류 — 연결된 실행 과제를 내가 어떻게 했는지. 실력 판정이 아니라 「이번 확인의 결과」로만 말한다 */
const NEXT_LINK = { minHeight: 44, display: 'inline-flex', alignItems: 'center', textDecoration: 'underline' } as const

function PracticeResultLine({ r, practiceHref }: { r: PracticeResult; practiceHref: string | null }) {
  const word = (v: boolean | null) => (v === null ? '판정 없음' : v ? '맞았어요' : '다시 볼 곳이 있었어요')
  return (
    <span className={l.taskMeta} style={{ display: 'grid', gap: 2 }} data-testid="find-practice-result" data-next={r.next} data-attempts={r.attempts}>
      <span>
        내가 한 확인 {r.attempts}번 · 처음 {word(r.firstCorrect)}
        {r.firstIndependent === false ? '(해설이나 힌트를 본 뒤였어요)' : ''}
        {r.attempts > 1 ? ` · 최근(${kstDay(r.latestAt)}) ${word(r.latestCorrect)}` : ` (${kstDay(r.latestAt)})`}
      </span>
      {r.transfer && <span data-testid="find-practice-transfer">다른 지문에 적용 {r.transfer.attempts}번 · 최근 {word(r.transfer.latestCorrect)}</span>}
      {r.reviewAt && r.next !== 'review' && <span data-testid="find-practice-review">다시 보기 예약 {kstDay(r.reviewAt)}</span>}
      <span>
        {r.next === 'ungraded'
          ? '다음: 이번 판단을 확인할 수 없어요. 위에 있는 같은 과제의 확인 링크에서 다시 확인해 보세요.'
          : r.next === 'retry'
            ? '다음: 결과 안내에서 짚어 준 문장을 다시 읽고, 같은 과제를 한 번 더 해 보세요.'
            : r.next === 'review'
              ? `다음: 다시 보기로 잡아 둔 때(${kstDay(r.reviewAt)})가 됐어요. 같은 과제를 다시 확인해 보세요.`
              : '다음: 이 확인은 마쳤어요. 위 체크를 표시하고 다음 확인으로 넘어가요.'}
        {' '}이번 확인의 결과일 뿐, 이 힘이 생겼다는 판정은 아니에요.
      </span>
      {/* 학습 순환의 다음 칸 — 이 문항을 마쳤으면 다른 지문에 적용(Practice), 적용도 했으면 새 기출 기록으로 목표 대비 변화를 본다 */}
      {r.next === 'move_on' && practiceHref && !r.transfer && (
        <a href={practiceHref} style={NEXT_LINK} data-testid="find-next-practice">다른 지문으로 한 번 더 확인하기 →</a>
      )}
      {r.next === 'move_on' && r.transfer && (
        <a href="/csat/diagnosis?tab=records&modal=new" style={NEXT_LINK} data-testid="find-next-reassess">새 기출을 풀고 기록해 목표 대비 변화 보기 →</a>
      )}
    </span>
  )
}

/** 서버 · 브라우저 시간대와 무관하게 한국 날짜(10월 8일) */
function kstDay(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(new Date(iso).getTime() + 9 * 3600 * 1000)
  return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일`
}
