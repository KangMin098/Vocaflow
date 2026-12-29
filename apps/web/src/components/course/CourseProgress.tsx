// apps/web/src/components/course/CourseProgress.tsx
'use client'

import { useId, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowRight, Check, Circle, CirclePause, CornerDownRight, GitBranch, Minus, RefreshCw } from 'lucide-react'
import type { CourseProgressSnapshot } from '@/lib/course/progress'
import { PRESCRIPTION_BLOCK_NAME } from '@/lib/learner/prescription-blocks'
import { useStoryAuthGuard } from '@/components/library/story/use-story-auth-guard'

type Progress = NonNullable<CourseProgressSnapshot['course']>
type Unit = Progress['units'][number]
type Step = Unit['steps'][number]
export type CourseProgressInteraction = 'unit' | 'evidence' | 'continue' | 'catalog'
export interface CourseProgressProps {
  snapshot: CourseProgressSnapshot
  variant: 'map' | 'growth'
  onReload?: () => void
  onInteraction?: (action: CourseProgressInteraction) => void
}

const CONTROL = 'inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-full border border-[var(--bd)] px-4 py-2 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--p)]'
const STEP_LABEL: Record<Step['status'], string> = { pending: '아직 시작 전', paused: '이어하기', completed: '완료', skipped: '건너뜀' }
const UNIT_LABEL: Record<Unit['status'], string> = { pending: '시작 전', in_progress: '진행 중', completed: '완료', skipped: '건너뛴 걸음 있음' }
const CAUSE_LABEL = { vocabulary: '낱말', structure: '구조' } as const

function StepMark({ status }: { status: Step['status'] }) {
  const Icon = status === 'completed' ? Check : status === 'skipped' ? Minus : status === 'paused' ? CirclePause : Circle
  return <span className={`relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border ${status === 'completed' ? 'border-[var(--p)] bg-[var(--p)] text-[var(--on-p)]' : status === 'skipped' ? 'border-dashed border-[var(--t3)] bg-[var(--bg)] text-[var(--t2)]' : 'border-[var(--bd)] bg-[var(--bg)] text-[var(--t2)]'}`}><Icon size={18} aria-hidden="true" /></span>
}

function CheckEvidence({ unit, onInteraction }: { unit: Unit; onInteraction?: CourseProgressProps['onInteraction'] }) {
  const check = unit.check
  return <section aria-label="선택한 유닛의 점검 근거" className="mt-6 border-t border-[var(--bd)] pt-5" data-testid="course-check-evidence">
    <h4 className="font-semibold text-[var(--t1)]">Unit Check</h4>
    {check.state === 'unavailable' ? <p role="status" className="mt-2 text-sm text-[var(--t2)]">점검 기록을 확인하지 못했어요. 정오를 추정하지 않아요.</p> : check.state === 'unanswered' ? <p className="mt-2 text-sm text-[var(--t2)]">아직 저장된 유닛 점검 응답이 없어요.</p> : <>
      <p className="mt-2 text-sm text-[var(--t2)]">도움 전 점검 <strong className="font-semibold text-[var(--t1)]">{check.total}문항 중 {check.correct}문항 정답</strong> · {check.receipts.length}개 응답 저장</p>
      <details className="mt-2" onToggle={event => { if (event.currentTarget.open) onInteraction?.('evidence') }}>
        <summary className="min-h-[44px] cursor-pointer py-3 text-sm underline decoration-[var(--bd)] underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]">문항별 기록 보기</summary>
        <ol className="space-y-2 pb-3 text-sm">{check.receipts.map((receipt, index) => <li key={receipt.recordId} className="flex justify-between gap-4 border-b border-[var(--bd)] py-2"><span>점검 문항 {index + 1}</span><span>{receipt.correct ? '정답' : '다시 확인할 응답'}</span></li>)}</ol>
      </details>
    </>}
    {check.support.state === 'unavailable' && <p role="status" className="mt-3 text-sm text-[var(--t2)]">학습 지원 기록을 확인하지 못했어요.</p>}
    {(check.support.state === 'in_progress' || check.support.state === 'complete') && <div className="mt-3 border-l-2 border-[var(--bd)] pl-4" data-testid="course-assisted-evidence">
      <h5 className="text-sm font-semibold">도움받은 학습과 재확인</h5>
      {check.support.causes.length > 0 && <p className="mt-1 text-sm text-[var(--t2)]">확인한 어려움 · {check.support.causes.map(cause => CAUSE_LABEL[cause]).join(' · ')}</p>}
      <p className="mt-2 text-sm">{check.support.transferCorrect === null ? check.support.state === 'complete' ? '새 글 재확인 결과를 확인할 수 없어요.' : '확인하던 학습 지원을 이어갈 수 있어요.' : check.support.transferCorrect ? '도움 뒤 새 글의 이번 문항을 맞혔어요.' : '도움 뒤 새 글의 이번 문항을 다시 살펴봐요.'}</p>
      <p className="mt-1 text-xs text-[var(--t2)]">도움받은 수행은 독립 점검과 구분해요.</p>
    </div>}
  </section>
}

/** Read-only view of the shared projection. Browsing never changes progress or evidence. */
export function CourseProgress({ snapshot, variant, onReload, onInteraction }: CourseProgressProps) {
  const router = useRouter()
  const { status } = useStoryAuthGuard(snapshot.viewerId)
  const headingId = useId(), detailId = useId()
  const [selected, setSelected] = useState<{ courseId: string; unitId: string } | null>(null)
  const course = snapshot.course
  const unit = course?.units.find(value => selected?.courseId === course.id && value.id === selected.unitId)
    ?? course?.units.find(value => value.id === course.next?.unitId) ?? course?.units[0]
  const reload = () => onReload ? onReload() : router.refresh()
  // 과정 지도(map)에서는 Tines 옅은 색 면 — 흰 상자만 이어지던 지도에 색 구획 리듬을 준다. 기록 화면은 기존 상자 유지.
  const shell = variant === 'map'
    ? 'tone-green min-w-0 break-keep rounded-[20px] border border-transparent p-6 text-[var(--t1)] md:p-8'
    : 'min-w-0 break-keep rounded-[var(--r-lg)] border border-[var(--bd)] bg-[var(--bg)] p-5 text-[var(--t1)] md:p-7'
  if (status === 'changed') return <section className={shell} aria-label="과정 기록"><p role="status">로그인 계정이 바뀌었어요. 과정 기록을 다시 열어 주세요.</p><button type="button" className={`${CONTROL} mt-4`} onClick={reload}><RefreshCw size={16} aria-hidden="true" />과정 기록 다시 불러오기</button></section>
  if (!snapshot.available) return <section className={shell} aria-label="과정 기록"><p role="status">과정 기록을 불러오지 못했어요.</p><button type="button" className={`${CONTROL} mt-4`} onClick={reload}><RefreshCw size={16} aria-hidden="true" />과정 기록 다시 불러오기</button></section>
  return <section className={shell} aria-labelledby={headingId} data-testid="course-progress" data-variant={variant}>
    <header className="flex flex-wrap items-start justify-between gap-5">
      <div className="min-w-0"><p className="font-mono text-[12px] font-[700] uppercase tracking-[.08em] text-[var(--t2)]">{variant === 'map' ? 'Course' : 'Growth'}</p><h2 id={headingId} className="mt-2 font-display text-2xl leading-snug md:text-3xl">{course?.title ?? '고를 수 있는 과정'}</h2></div>
      {!course && variant !== 'map' && <Image src="/illustrations/tines/spot-welcome.webp" alt="" width={112} height={112} className="hidden shrink-0 select-none lg:block" />}
      {course && <Link href="/hub" className={`${CONTROL} shrink-0 bg-[var(--p)] text-[var(--on-p)]`} onClick={() => onInteraction?.('continue')}>{course.next ? '오늘에서 이어하기' : '오늘에서 과정 고르기'}<ArrowRight size={17} aria-hidden="true" /></Link>}
    </header>
    {!course && variant === 'map' && snapshot.catalog.length > 0 ? (
      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <ul className="grid min-w-0 flex-1 gap-3 md:grid-cols-3">
          {snapshot.catalog.map(item => (
            <li key={item.id} className="border-l-2 border-[var(--bd)] pl-3 text-[15px] font-medium">
              {item.title}
            </li>
          ))}
        </ul>
        <Link
          className={`${CONTROL} bg-[var(--p)] text-[var(--on-p)]`}
          href={snapshot.viewerId ? '/hub' : '/login?next=%2Fhub'}
          onClick={() => onInteraction?.('catalog')}
        >
          오늘에서 과정 고르기 <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>
    ) : !course ? <div className="mt-5">
      <p className="text-sm text-[var(--t2)]">{snapshot.viewerId ? '아래 과정 하나를 고르면 지금 위치와 걸음 기록이 여기 쌓여요.' : '로그인하면 고른 과정의 위치와 기록을 함께 볼 수 있어요.'}</p>
      {snapshot.catalog.length > 0 ? <ul className="mt-5 divide-y divide-[var(--bd)]">{snapshot.catalog.map(item => <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><span className="font-medium">{item.title}</span><Link className={CONTROL} href={snapshot.viewerId ? '/hub' : '/login?next=%2Fhub'} onClick={() => onInteraction?.('catalog')}>오늘에서 선택<ArrowRight size={16} aria-hidden="true" /></Link></li>)}</ul> : <p className="mt-4 text-sm text-[var(--t2)]">발행된 자료로 과정을 준비하고 있어요.</p>}
    </div> : <>
      <dl className="mt-6 flex flex-wrap gap-x-8 gap-y-4 border-y border-[var(--bd)] py-4" data-testid="course-progress-totals">
        <div><dt className="text-xs text-[var(--t2)]">완료한 유닛</dt><dd className="mt-1 text-xl tabular-nums">{course.completedUnits}<span className="ml-1 text-sm text-[var(--t2)]">/ {course.totalUnits}</span></dd></div>
        <div><dt className="text-xs text-[var(--t2)]">완료한 걸음</dt><dd className="mt-1 text-xl tabular-nums">{course.completedSteps}<span className="ml-1 text-sm text-[var(--t2)]">/ {course.totalSteps}</span></dd></div>
        <div><dt className="text-xs text-[var(--t2)]">건너뛴 걸음</dt><dd className="mt-1 text-xl tabular-nums">{course.skippedSteps}</dd></div>
      </dl>
      {variant === 'growth' && <section className="mt-5" aria-label="원인 확인 기록">
        <h3 className="flex items-center gap-2 text-sm font-semibold"><GitBranch size={18} aria-hidden="true" />원인 확인에서 걸린 곳</h3>
        {!snapshot.evidenceAvailable ? <p role="status" className="mt-2 text-sm text-[var(--t2)]">점검 근거를 불러오지 못했어요. 걸음 기록은 아래에서 볼 수 있어요.</p> : course.causes.length ? <ul className="mt-2 flex flex-wrap gap-x-6 gap-y-2">{course.causes.map(cause => <li key={cause.cause} className="text-sm"><span className="font-semibold">{CAUSE_LABEL[cause.cause]}</span> · {cause.count}개 유닛에서 확인{cause.repeated ? ' · 여러 유닛에서 반복' : ''}</li>)}</ul> : <p className="mt-2 text-sm text-[var(--t2)]">아직 원인 확인에서 저장된 어려움이 없어요.</p>}
      </section>}
      <div className="mt-6 grid min-w-0 gap-6 lg:grid-cols-[minmax(220px,0.85fr)_minmax(0,1.6fr)]">
        <nav aria-label="유닛 경로"><ol className="space-y-1">{course.units.map((item, index) => <li key={item.id} className="relative pl-1">{index < course.units.length - 1 && <span aria-hidden="true" className="absolute bottom-[-4px] left-[25px] top-12 border-l border-[var(--bd)]" />}
          <button type="button" aria-pressed={unit?.id === item.id} aria-controls={detailId} data-testid="course-unit-node" data-unit-state={item.status} className={`relative flex min-h-[72px] w-full items-start gap-3 rounded-[var(--r-md)] border px-3 py-3 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] ${unit?.id === item.id ? 'border-[var(--p)] bg-[var(--bg2)]' : 'border-transparent'}`} onClick={() => { setSelected({ courseId: course.id, unitId: item.id }); onInteraction?.('unit') }}>
            <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-xs ${item.status === 'completed' ? 'border-[var(--p)] bg-[var(--p)] text-[var(--on-p)]' : item.status === 'skipped' ? 'border-dashed border-[var(--t3)] bg-[var(--bg)]' : 'border-[var(--bd)] bg-[var(--bg)]'}`} aria-hidden="true">{item.status === 'completed' ? <Check size={12} /> : index + 1}</span>
            <span className="min-w-0"><span className="block text-sm font-semibold leading-snug">{item.goal}</span><span className="mt-1 block text-xs text-[var(--t2)]">{UNIT_LABEL[item.status]}{item.skippedSteps > 0 ? ` · 건너뜀 ${item.skippedSteps}` : ''}{course.next?.unitId === item.id ? ' · 다음 걸음' : ''}</span></span>
          </button>
        </li>)}</ol></nav>
        {unit && <div id={detailId} className="min-w-0 rounded-[var(--r-md)] bg-[var(--bg2)] p-4 md:p-5" data-testid="course-unit-detail">
          <h3 className="font-display text-xl leading-snug">{unit.goal}</h3>
          <ol className="mt-5 space-y-1" aria-label="유닛의 걸음">{unit.steps.map((step, index) => <li key={step.id} data-step-state={step.status} aria-current={step.isNext ? 'step' : undefined} className="relative flex min-h-[68px] gap-3 py-2">
            {index < unit.steps.length - 1 && <span aria-hidden="true" className="absolute bottom-[-9px] left-5 top-12 border-l border-[var(--bd)]" />}
            <StepMark status={step.status} /><div className="min-w-0 pt-0.5"><p className="text-sm font-semibold">{PRESCRIPTION_BLOCK_NAME[step.activity]}</p><p className="mt-1 text-xs text-[var(--t2)]">{STEP_LABEL[step.status]}{step.isNext && step.status !== 'paused' ? ' · 다음 걸음' : ''} · 예상 {step.minutes}분</p></div>
          </li>)}</ol>
          {unit.steps.some(step => step.status === 'skipped') && <Link href="/hub" className={`${CONTROL} mt-3`} onClick={() => onInteraction?.('continue')}><CornerDownRight size={16} aria-hidden="true" />오늘에서 건너뛴 걸음 다시 보기</Link>}
          <CheckEvidence unit={unit} onInteraction={onInteraction} />
          {(unit.wordTags.length > 0 || unit.structureTags.length > 0) && <details className="mt-4 border-t border-[var(--bd)] pt-1"><summary className="min-h-[44px] cursor-pointer py-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]">이 유닛에서 만나는 낱말과 구조</summary><div className="space-y-2 pb-2 text-sm text-[var(--t2)]">{unit.wordTags.length > 0 && <p>낱말 · {unit.wordTags.join(' · ')}</p>}{unit.structureTags.length > 0 && <p>구조 · {unit.structureTags.join(' · ')}</p>}</div></details>}
        </div>}
      </div>
      <p className="mt-5 text-xs leading-relaxed text-[var(--t2)]">완료와 건너뜀은 걸음을 지나온 기록이에요. 점검은 해당 문항의 응답 근거이며 전체 숙달이나 점수 상승을 뜻하지 않아요.</p>
    </>}
  </section>
}
