// apps/web/src/components/course/CourseTodayClient.tsx
'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { DcpPlayer } from '@/components/practice/DcpPlayer'
import { useStoryAuthGuard } from '@/components/library/story/use-story-auth-guard'
import { gradeCourseItem, openCourseStep, registerCourse, saveCourseOutcome, type CourseSessionResult } from '@/lib/course/actions'
import { courseBudget, nextCoursePosition, type CourseBudget, type CourseSnapshot } from '@/lib/course/model'
import { COURSE_BLOCK_NAME, PRESCRIPTION_BLOCK_NAME } from '@/lib/learner/prescription-blocks'
import { track } from '@/lib/analytics/client'
import { TINT_CLASS } from '@/lib/design/tone'
import { CourseUnitCheck } from './CourseUnitCheck'
import { projectCourseProgress } from '@/lib/course/progress'

const BUTTON = 'inline-flex min-h-[44px] items-center justify-center rounded-[var(--r-md)] border border-[var(--bd)] px-4 py-2 text-[14px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] disabled:opacity-50'

export function CourseTodayClient({ snapshot, priority, clock = () => performance.now() }: {
  snapshot: CourseSnapshot
  priority: 'plan' | 'course' | 'unavailable'
  clock?: () => number
}) {
  const router = useRouter()
  const { guard, status } = useStoryAuthGuard(snapshot.viewerId)
  const [budget, setBudget] = useState<CourseBudget>(snapshot.enrollment?.budget_minutes ?? 20)
  const [selection, setSelection] = useState(snapshot.enrollment?.course_id ?? '')
  const [busy, setBusy] = useState(false)
  const inFlight = useRef(false)
  const [error, setError] = useState<string | null>(null)
  const [session, setSession] = useState<Extract<CourseSessionResult, { ok: true }> | null>(null)
  const [supportVersion, setSupportVersion] = useState(0)
  const startedAt = useRef(0)
  const course = snapshot.courses.find(c => c.id === snapshot.enrollment?.course_id)
  let progress = null
  try { progress = projectCourseProgress(snapshot).course } catch { /* Invalid receipts are never displayed as completion. */ }
  const position = course ? nextCoursePosition(course, snapshot.outcomes) : null
  const suggested = courseBudget(budget)
  const owner = snapshot.viewerId
  const viewedOwner = useRef<string | null>(null)
  const enrolled = !!snapshot.enrollment
  const sessionUnit = course?.units.find(unit => unit.id === session?.outcome.unit_id)
  const isUnitCheck = !!session && sessionUnit?.steps.at(-1)?.id === session.outcome.step_id
  const nextIsCheck = position?.unit.steps.at(-1)?.id === position?.step.id
  useEffect(() => {
    if (!owner || status !== 'same' || !snapshot.available || viewedOwner.current === owner) return
    viewedOwner.current = owner
    track({ name: 'course_viewed', props: { enrolled, priority } })
  }, [owner, status, snapshot.available, enrolled, priority])

  async function run(work: (token: number) => Promise<void>) {
    const token = guard.token()
    if (!guard.isCurrent(token) || inFlight.current) return
    inFlight.current = true
    setBusy(true)
    setError(null)
    try { await work(token) } catch { if (guard.isCurrent(token)) setError('저장 결과를 확인하지 못했어요. 같은 과정을 다시 열어 주세요.') }
    finally { inFlight.current = false; setBusy(false) }
  }

  async function open(target = position) {
    if (!owner || !course || !target) return
    await run(async token => {
      const result = await openCourseStep(owner, course.id, target.unit.id, target.step.id)
      if (!guard.isCurrent(token)) return
      if (!result.ok) { setError(result.error); return }
      if (result.outcome.status !== 'paused') { router.refresh(); return }
      startedAt.current = clock()
      setSession(result)
      track({ name: 'course_action', props: { action: 'open', budget } })
    })
  }

  async function checkpoint(action: 'next' | 'pause' | 'skip') {
    if (!owner || !session) return
    await run(async token => {
      const index = session.outcome.resume.index + (action === 'next' ? 1 : 0)
      const terminal = action === 'skip' ? 'skipped' : index === session.items.length ? 'completed' : 'paused'
      const elapsed = Math.min(86400000, session.outcome.elapsed_ms + Math.max(0, Math.round(clock() - startedAt.current)))
      const result = await saveCourseOutcome(owner, { ...session.outcome, status: terminal, elapsed_ms: elapsed,
        resume: { index, itemId: session.items[index]?.id ?? null } })
      if (!guard.isCurrent(token)) return
      if (!result.ok) { setError(result.error); return }
      track({ name: 'course_action', props: { action, budget } })
      startedAt.current = clock()
      if (action !== 'next' || terminal !== 'paused') { setSession(null); router.refresh() }
      else setSession({ ...session, outcome: result.outcome })
    })
  }

  if (!owner) return null
  if (status !== 'same') return <section aria-label="Course" className="break-keep p-5"><p role="status">{status === 'checking' ? '과정 기록을 확인하고 있어요.' : '로그인 계정이 바뀌었어요. 화면을 다시 열어 주세요.'}</p></section>
  if (!snapshot.available) return <section aria-label="Course" className="break-keep p-5"><p>과정 기록을 불러오지 못했어요. 기존 학습은 계속할 수 있어요.</p><button type="button" className={BUTTON} onClick={() => router.refresh()}>과정 다시 불러오기</button></section>

  return (
    <section aria-labelledby="course-today-title" data-course-id={course?.id ?? ''} className={`${TINT_CLASS.lavender} break-keep rounded-[20px] border border-transparent p-6 md:p-8`}>
      {/* Tines 옅은 면 구획 — 오늘 화면의 크림 바탕 사이에 「내 과정」 한 구획을 색으로 묶는다(2026-12-21) */}
      <h2 id="course-today-title" className="font-display text-[22px] font-[700] text-[var(--t1)] md:text-[24px]">{COURSE_BLOCK_NAME}</h2>
      {progress && <p data-testid="course-today-progress" data-course-id={progress.id} data-completed-steps={progress.completedSteps} data-total-steps={progress.totalSteps} data-completed-units={progress.completedUnits} className="mt-3 text-sm text-[var(--t2)]">마친 걸음 {progress.completedSteps}/{progress.totalSteps} · 마친 유닛 {progress.completedUnits}/{progress.totalUnits} · 건너뜀 {progress.skippedSteps}</p>}
      <p className="mt-2 text-sm text-[var(--t2)]">고른 교재를 한 걸음씩 이어가요. 쉰 날의 분량은 쌓이지 않아요.</p>
      {snapshot.courses.length === 0 && <p className="mt-4">발행된 자료로 과정을 준비하고 있어요. <Link href="/library/textbooks" className={BUTTON}>교재 둘러보기</Link></p>}
      {(snapshot.courses.length > 0 || snapshot.enrollment) && (
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-sm">과정 선택
            <select className={`${BUTTON} bg-[var(--bg)] text-[var(--t1)]`} value={snapshot.courses.some(c => c.id === selection) ? selection : ''} onChange={e => setSelection(e.target.value)} disabled={busy || !!session}>
              <option value="">자유 학습</option>
              {snapshot.courses.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
            </select>
          </label>
          <fieldset className="flex gap-1" disabled={busy || !!session}>
            <legend className="mb-1 text-sm">하루 시간 예산</legend>
            {([20, 40, 60] as const).map(minutes => <button key={minutes} type="button" className={BUTTON} aria-pressed={budget === minutes} onClick={() => setBudget(minutes)}>{minutes}분{budget === minutes ? ' ✓' : ''}</button>)}
          </fieldset>
          <button type="button" className={BUTTON} disabled={busy || !!session} onClick={() => void run(async token => {
            const result = await registerCourse(owner, snapshot.courses.some(c => c.id === selection) ? selection : null, budget)
            if (!guard.isCurrent(token)) return
            if (!result.ok) setError(result.error ?? '과정을 저장하지 못했어요.')
            else { track({ name: 'course_action', props: { action: 'register', budget } }); router.refresh() }
          })}>선택 저장</button>
        </div>
      )}
      {snapshot.enrollment && !course && <p role="status" className="mt-3">선택한 과정은 지금 열 수 없어요. 자유 학습이나 다른 과정을 선택해도 기존 기록은 남아요.</p>}
      {course && <p className="mt-3 text-sm text-[var(--t2)]">{suggested.maxActivities ? '기한 온 단어 복습 뒤, 읽기와 활동 두 개를 제안해요.' : suggested.suggestSyntaxSupport ? '한 걸음과 구문 보완 뒤, 읽던 책을 이어가요.' : '한 걸음 전체를 마치고 읽던 책을 이어가요.'}</p>}
      {priority === 'plan' && <p className="mt-4">오늘은 직접 정한 계획부터 이어가요. <Link href="/plan" className={BUTTON}>오늘 계획 보기</Link> 과정은 원할 때 이어갈 수 있어요.</p>}
      {priority === 'unavailable' && <p role="status" className="mt-4">요일별 계획을 확인하지 못했어요. <Link href="/plan" className={BUTTON}>계획 다시 확인</Link></p>}
      {course && !position && <p className="mt-4">이 과정의 걸음을 모두 지나왔어요. 다른 과정이나 자유 학습을 고를 수 있어요.</p>}
      {course && position && !session && <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--bd)] pt-4">
        <div><h3 className="font-display text-lg">{position.unit.goal}</h3><p className="mt-1 text-sm text-[var(--t2)]">{nextIsCheck ? 'Unit Check · ' : ''}{PRESCRIPTION_BLOCK_NAME[position.step.activity]} · 예상 {position.step.minutes}분{position.outcome ? ' · 중단한 문항에서 이어져요' : ''}</p></div>
        <button type="button" className={BUTTON} disabled={busy} onClick={() => void open()}>{position.outcome ? '걸음 이어하기' : '과정 걸음 시작'}</button>
      </div>}
      {course && !session && snapshot.outcomes.filter(o => o.course_id === course.id && o.status === 'skipped').map(o => {
        const unit = course.units.find(u => u.id === o.unit_id)
        const step = unit?.steps.find(s => s.id === o.step_id)
        return unit && step ? <button key={o.attempt_id} type="button" className={`${BUTTON} mt-3`} disabled={busy} onClick={() => void open({ unit, step, outcome: o })}>건너뛴 걸음 다시 보기 · {unit.goal} · {PRESCRIPTION_BLOCK_NAME[step.activity]}</button> : null
      })}
      {session && <div className="mt-5">
        <p className="mb-3 text-sm">{isUnitCheck ? 'Unit Check · ' : ''}문항 {session.outcome.resume.index + 1} / {session.items.length}</p>
        <DcpPlayer key={`${session.outcome.attempt_id}:${session.outcome.resume.index}`} items={[session.items[session.outcome.resume.index]]}
          regionLabel={isUnitCheck ? '유닛 점검' : '과정 걸음'} backHref="/hub" backCta="오늘로" feedbackFocus
          causeChips={!isUnitCheck} onGraded={() => setSupportVersion(version => version + 1)}
          grade={async (itemId, answer) => {
            const token = guard.token()
            if (!guard.isCurrent(token)) return { ok: false, error: '로그인 계정이 바뀌었어요.' }
            const result = await gradeCourseItem(owner, session.outcome.attempt_id, itemId, answer)
            return guard.isCurrent(token) ? result : { ok: false, error: '로그인 계정이 바뀌었어요.' }
          }}
          doneSlot={<button type="button" className={BUTTON} disabled={busy} onClick={() => void checkpoint('next')}>{session.outcome.resume.index + 1 === session.items.length ? '걸음 마치기' : '다음 문항으로'}</button>} />
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" className={BUTTON} disabled={busy} onClick={() => void checkpoint('pause')}>여기까지 저장하고 쉬기</button>
          <button type="button" className={BUTTON} disabled={busy} onClick={() => void checkpoint('skip')}>이 걸음 건너뛰기</button>
        </div>
      </div>}
      {!session && course?.units.map(unit => <CourseUnitCheck key={`${course.id}:${unit.id}`} owner={owner} courseId={course.id} unitId={unit.id} budget={budget} version={supportVersion} />)}
      {error && <p role="alert" className="mt-3 text-sm text-[var(--t1)]">{error}</p>}
    </section>
  )
}
