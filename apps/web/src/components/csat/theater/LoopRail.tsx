// apps/web/src/components/csat/theater/LoopRail.tsx
//
// 공통 7단계의 표시 모델. 채점 자격은 노출 조건이 아니며, 방문과 수행 완료를 구분한다.
import styles from './theater.module.css'

export type LoopStage = 'judge' | 'miss' | 'contrast' | 'criterion' | 'apply' | 'recheck' | 'summary'

export const LOOP_STAGES: ReadonlyArray<{ id: LoopStage; label: string }> = [
  { id: 'judge', label: '먼저 풀기' },
  { id: 'miss', label: '놓친 곳' },
  { id: 'contrast', label: '오답 대조' },
  { id: 'criterion', label: '풀이 기준' },
  { id: 'apply', label: '새 문항 적용' },
  { id: 'recheck', label: '재확인' },
  // 한 바퀴의 마지막 화면(3차 ⑩) — 단계 띠 끝 뒤에 선다
  { id: 'summary', label: '얻은 것' },
]

export interface LoopStageInput {
  /** 판단 단계에 들어올 문항의 갈래 — practice(처음) · transfer(적용 문항) · delayed(재확인 문항) */
  phase: 'practice' | 'transfer' | 'delayed'
  judging: boolean
  probing: boolean
  contrastOn: boolean
  criterionKept: boolean
  /** 대조 뒤에 실제 열린 본문. 저장 여부로 본문 단계를 추측하지 않는다. */
  step?: 'contrast' | 'criterion' | 'apply' | 'summary'
  /** 한눈에 분석·강의·보류 중에는 배경 단계가 현재 단계가 아니다. */
  visible?: boolean
  hasCriterion?: boolean
  /** 독립 분석 장면 안에 실제 기준 본문이 열린 경우. */
  contentStage?: LoopStage | null
}

/** 실제 열린 본문만 활성화한다. 아직 열지 않은 기준으로 떨어지는 기본값은 없다. */
export function loopStage(i: LoopStageInput): LoopStage | null {
  if (i.visible === false) return null
  if (i.judging) return i.phase === 'delayed' ? 'recheck' : i.phase === 'transfer' ? 'apply' : 'judge'
  if (i.probing) return 'miss'
  if (i.contrastOn) return i.step === 'criterion' && i.hasCriterion === false ? null : i.step ?? 'contrast'
  return i.contentStage ?? null
}

export type LoopStepState = 'todo' | 'now' | 'done' | 'skipped' | 'unavailable' | 'seen'
export interface LoopStepProgress { state: LoopStepState; label: string; reason: string }
export type LoopProgress = Record<LoopStage, LoopStepProgress>
export interface LoopProgressInput {
  active: LoopStage | null
  judgeAvailable: boolean
  judgeReason?: string
  recordedAnswer: boolean
  practicedAnswer: boolean
  viewedFirst: boolean
  revealed: boolean
  withheld: boolean
  criterionAvailable: boolean
  criterionSaved: boolean
  phase: 'practice' | 'transfer' | 'delayed'
  probeResult: 'done' | 'skipped' | null
  visited: readonly LoopStage[]
}

/** 이 모델은 화면 표시만 만든다. 탐색·방문을 채점·숙달·저장 기록으로 쓰지 않는다. */
export function loopProgress(i: LoopProgressInput): LoopProgress {
  const p: LoopProgress = {
    judge: { state:'todo', label:'판단 전', reason:'답과 근거를 직접 고른 뒤 서버에 판단을 남겨요.' },
    miss: { state:'todo', label:'답안에 따라', reason:'오답을 남겼을 때 준비된 후속 확인 물음이 있으면 열려요. 모든 답안에 필요한 단계는 아니에요.' },
    contrast: { state:'todo', label:'대조 전', reason:'정답·해설을 직접 연 뒤 내 선택과 정답의 근거를 대조할 수 있어요.' },
    criterion: { state:'todo', label:'아직 안 담음', reason:'기준 본문을 열어 통하는 조건과 한계를 확인하고 내 기준에 담아요.' },
    apply: { state:'todo', label:'적용 전', reason:'준비된 다른 문항에서 기준을 적용해요. 안내를 본 것만으로 적용 완료가 되지 않아요.' },
    recheck: { state:'todo', label:'예정일에', reason:'처음 판단과 적용 기록을 남긴 뒤 복습 예정일에 이어서 · 복습에서 다시 확인해요.' },
    summary: { state:'todo', label:'정리 전', reason:'이번 문항에서 남긴 판단·근거·기준·다음 행동을 모아 봐요.' },
  }
  if (!i.judgeAvailable) p.judge = { state:'unavailable', label:'별도 안내', reason:i.judgeReason ?? '이 문항은 이 화면의 먼저 풀기 채점 대상이 아니에요. 준비된 원문과 분석을 살펴볼 수 있어요.' }
  else if (i.phase !== 'practice') p.judge = { state:'unavailable', label:'출발 문항에서', reason:`현재 문항은 ${i.phase === 'transfer' ? '새 문항 적용' : '재확인'}으로 열렸어요. 처음 풀기는 출발 문항의 기록에서 확인하고, 이 문항의 판단은 현재 단계에 남겨요.` }
  else if (i.recordedAnswer) p.judge = { state:'done', label:'답안 있음', reason:'이 문항에 저장된 내 판단이 있어요. 정답 자료를 다시 열어 그 판단과 대조할 수 있어요.' }
  else if (i.practicedAnswer) p.judge = { state:'done', label:'연습 판단', reason:'해설을 본 뒤의 판단이라 독립 수행 기록에는 넣지 않았어요.' }
  else if (i.viewedFirst) p.judge = { state:'skipped', label:'해설 선열람', reason:'먼저 풀기를 건너뛰고 해설을 본 문항이에요. 독립 수행으로 세지 않고 정답 근거부터 대조해요.' }
  if (i.probeResult) p.miss = i.probeResult === 'done'
    ? { state:'done', label:'후속 확인함', reason:'이번 화면에서 준비된 후속 물음이나 단서로 다시 확인했어요.' }
    : { state:'skipped', label:'건너뜀', reason:'후속 확인을 건너뛰고 대조를 열었어요.' }
  else if (i.revealed) p.miss = { state:'unavailable', label:'현재 대상 아님', reason:'현재 열린 후속 확인 물음이 없어요. 정답 근거 대조로 이어가세요.' }
  for (const s of ['contrast','criterion','apply','summary'] as const) {
    if (i.visited.includes(s)) p[s] = { ...p[s], state:'seen', label:s === 'criterion' ? '본문 살펴봄' : s === 'apply' ? '안내 살펴봄' : s === 'summary' ? '정리 살펴봄' : '대조 살펴봄' }
  }
  if (!i.criterionAvailable) p.criterion = { state:'unavailable', label:'자료 없음', reason:'이 문항의 풀이 기준 자료가 아직 준비되지 않았어요. 대조를 이어 보거나 다른 문항을 찾아보세요.' }
  else if (i.criterionSaved) p.criterion = { state:'done', label:'기준 담음', reason:'이 문항에서 담은 기준이 있어요. 본문에서 조건과 한계를 다시 확인할 수 있어요.' }
  if (i.recordedAnswer && i.phase === 'transfer') p.apply = { state:'done', label:'적용 답안 있음', reason:'다른 문항에 적용한 판단 기록이 있어요. 대조에서 근거가 맞는지 확인해요.' }
  if (i.recordedAnswer && i.phase === 'delayed') p.recheck = { state:'done', label:'재확인 답안 있음', reason:'이 문항에 저장된 재확인 판단이 있어요.' }
  if (!i.recordedAnswer && i.phase !== 'practice') {
    const target = i.phase === 'transfer' ? 'apply' : 'recheck'
    if (i.practicedAnswer) p[target] = { state:'done', label:'연습 판단', reason:'해설을 본 뒤의 판단이라 독립 수행 기록에는 넣지 않았어요.' }
    else if (i.viewedFirst) p[target] = { state:'skipped', label:'해설 선열람', reason:'이 문항의 해설을 먼저 보았어요. 현재 단계의 독립 수행으로 세지 않고 정답 근거부터 대조해요.' }
  }
  if (i.withheld) {
    for (const s of ['contrast','criterion','apply','summary'] as const) p[s] = { state:'unavailable', label:'정답 비공개', reason:'정답을 감춘 채 살펴보는 중이에요. 정답·해설이 필요한 본문은 직접 열기를 선택한 뒤 볼 수 있어요.' }
    return p
  }
  if (i.active) p[i.active] = { ...p[i.active], state:'now', label:'지금 본문' }
  return p
}

export function LoopRail({ stage, progress, selected, onSelect }: { stage: LoopStage | null; progress?: LoopProgress; selected?: LoopStage | null; onSelect?: (stage: LoopStage) => void }) {
  return (
    <ol className={styles.loopRail} aria-label="이 문항 한 바퀴" data-testid="loop-rail" data-stage={stage ?? 'none'}>
      {LOOP_STAGES.map((s, i) => (
        <li key={s.id} data-step={s.id} data-state={progress?.[s.id].state ?? (stage === s.id ? 'now' : 'todo')} aria-current={stage === s.id ? 'step' : undefined}>
          {onSelect ? <button type="button" className={styles.loopStageButton} aria-pressed={selected === s.id} aria-controls="loop-stage-notice" onClick={() => onSelect(s.id)}><span className={styles.loopDot} aria-hidden>{i+1}</span><span>{s.label}</span><small>{progress?.[s.id].label ?? (stage === s.id ? '지금 본문' : '미확인')}</small></button> : <><span className={styles.loopDot} aria-hidden>{i + 1}</span><span className="break-keep">{s.label}</span>{stage === s.id ? <span className="sr-only">(지금 단계)</span> : null}</>}
        </li>
      ))}
    </ol>
  )
}
