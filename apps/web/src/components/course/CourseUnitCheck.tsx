// apps/web/src/components/course/CourseUnitCheck.tsx
'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Check, RefreshCw } from 'lucide-react'
import { DcpPlayer } from '@/components/practice/DcpPlayer'
import { useStoryAuthGuard } from '@/components/library/story/use-story-auth-guard'
import { getCourseSupport, submitCourseSupport } from '@/lib/course/support-actions'
import type { CourseBudget } from '@/lib/course/model'
import type { GrammarMini, SupportAnswer, SupportReady, SupportStage, SupportSubmitResult, UnitSupportState } from '@/lib/course/support-model'
import type { DcpGradeResult } from '@/lib/learner/dcp'
import { track } from '@/lib/analytics/client'

const BUTTON = 'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[var(--r-md)] border border-[var(--bd)] px-4 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] disabled:opacity-50'
const TITLES: Record<SupportStage, string> = { vocabulary: '낱말 확인', structure: '구조 확인', 'practice-vocabulary': '낱말을 문장에서 다시 보기', 'practice-structure': '문장 구조 다시 보기', transfer: '새 글에서 재확인' }
type Props = { owner: string; courseId: string; unitId: string; budget: CourseBudget; version?: number }
type Pending = Extract<SupportSubmitResult, { ok: true }>

function GrammarMiniView({ mini }: { mini: GrammarMini }) {
  const [selected, setSelected] = useState<number | null>(null)
  const part = selected === null ? null : mini.parts[selected]
  return <section aria-label="문법 미니 학습" className="my-4 rounded-[var(--r-md)] bg-[var(--bg2)] p-4">
    <h4 className="font-medium text-[var(--t1)]">{mini.title}</h4>
    <p className="mt-1 text-sm text-[var(--t2)]">구절을 눌러 문장 안에서 하는 일을 살펴보세요.</p>
    <div className="mt-3 flex flex-wrap gap-2" aria-label="문장 구절">
      {mini.parts.map((item, index) => <button key={index} data-testid={`support-mini-part-${index}`} type="button" aria-pressed={selected === index} aria-label={`${item.text} — ${item.label}`} className={`${BUTTON} text-base ${selected === index ? 'border-[var(--p)] bg-[var(--p)] text-[var(--on-p)]' : 'bg-[var(--bg)] text-[var(--t1)]'}`} onClick={() => setSelected(index)}>{item.text}</button>)}
    </div>
    {part && <div className="mt-3 border-l-2 border-[var(--p)] pl-3" role="status"><p className="text-sm font-medium text-[var(--p)]">{part.label}</p><p className="mt-1 text-sm leading-relaxed text-[var(--t1)]">{part.explanation}</p></div>}
    <p className="mt-3 text-xs text-[var(--t2)]">구절 살펴보기는 채점하지 않아요.</p>
  </section>
}

function FocusSentence({ sentence, focus }: { sentence: string; focus: string }) {
  const at = focus ? sentence.indexOf(focus) : -1
  return <p className="text-lg leading-relaxed text-[var(--t1)]" lang="en">{at < 0 ? sentence : <>{sentence.slice(0, at)}<mark className="rounded-sm bg-[var(--bg2)] px-1 font-semibold text-[var(--p)] underline decoration-2 underline-offset-4">{focus}</mark>{sentence.slice(at + focus.length)}</>}</p>
}

function transferAnswer(answer: Record<string, unknown>): SupportAnswer | null {
  if (typeof answer.choice === 'number' && Number.isInteger(answer.choice)) return { choice: answer.choice }
  if (typeof answer.position === 'number' && Number.isInteger(answer.position)) return { position: answer.position }
  if (Array.isArray(answer.order) && answer.order.every(value => typeof value === 'number' && Number.isInteger(value))) return { order: answer.order }
  return null
}

/** A new owner/unit/version creates a fresh boundary; late promises cannot enter another learner's view. */
export function CourseUnitCheck(props: Props) {
  return <UnitCheckSession key={`${props.owner}:${props.courseId}:${props.unitId}:${props.version ?? 0}`} {...props} />
}

function UnitCheckSession({ owner, courseId, unitId, budget }: Props) {
  const { guard, status } = useStoryAuthGuard(owner)
  const [support, setSupport] = useState<UnitSupportState | null>(null)
  const [opened, setOpened] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [choice, setChoice] = useState<number | null>(null)
  const [pending, setPending] = useState<Pending | null>(null)
  const active = useRef(true)
  const inFlight = useRef(false)
  const generation = useRef(0)
  const heading = useRef<HTMLHeadingElement>(null)
  const focusNext = useRef(false)
  useEffect(() => { active.current = true; return () => { active.current = false; generation.current += 1; inFlight.current = false } }, [])

  const load = useCallback(async () => {
    const token = guard.token()
    if (!guard.isCurrent(token) || inFlight.current) return
    const request = ++generation.current
    inFlight.current = true; setBusy(true); setError(null)
    try {
      const result = await getCourseSupport(owner, courseId, unitId)
      if (!active.current || request !== generation.current || !guard.isCurrent(token)) return
      if (!result.ok) { setError(result.error); return }
      setSupport(result.support); setPending(null); setChoice(null)
    } catch {
      if (active.current && request === generation.current && guard.isCurrent(token)) setError('점검 기록을 확인하지 못했어요. 정오를 판단하지 않고 원래 평가를 다시 확인할게요.')
    } finally {
      if (active.current && request === generation.current) { inFlight.current = false; setBusy(false) }
    }
  }, [guard, owner, courseId, unitId])

  useEffect(() => {
    if (status === 'same') void load()
    else { generation.current += 1; inFlight.current = false; setBusy(false) }
  }, [status, load])
  useEffect(() => {
    if (focusNext.current && opened && support?.state === 'ready') { focusNext.current = false; heading.current?.focus() }
  }, [opened, support])

  async function submit(stage: SupportStage, answer: SupportAnswer): Promise<SupportSubmitResult> {
    const token = guard.token()
    const current = support
    if (!guard.isCurrent(token) || !active.current || current?.state !== 'ready' || current.stage !== stage || inFlight.current || pending || error) return { ok: false, error: '현재 점검 기록을 다시 확인해 주세요.' }
    const request = generation.current
    inFlight.current = true; setBusy(true)
    try {
      const result = await submitCourseSupport(owner, courseId, unitId, current.parentRecordId, current.contentHash, stage, answer)
      if (!active.current || request !== generation.current || !guard.isCurrent(token)) return { ok: false, error: '로그인 계정이나 점검 화면이 바뀌었어요.' }
      if (!result.ok) { setError(result.error); return result }
      // Keep the current exercise mounted until the learner has read its feedback.
      setPending(result)
      return result
    } catch {
      const result = { ok: false as const, error: '응답 결과를 확인하지 못했어요. 원래 평가를 다시 확인해 주세요.', outcomeUnknown: true as const }
      if (active.current && guard.isCurrent(token)) setError(result.error)
      return result
    } finally {
      if (active.current && request === generation.current) { inFlight.current = false; setBusy(false) }
    }
  }

  function next() {
    if (!pending || busy || !guard.isCurrent(guard.token())) return
    setSupport(pending.support); setPending(null); setChoice(null); focusNext.current = true
    track({ name: 'course_action', props: { action: 'next', budget } })
  }

  if (status !== 'same') return <p role="status" className="break-keep py-3 text-sm text-[var(--t2)]">{status === 'checking' ? '점검 기록의 계정을 확인하고 있어요.' : '로그인 계정이 바뀌었어요. 화면을 다시 열어 주세요.'}</p>
  if (!support && !error) return busy ? <p role="status" className="py-3 text-sm text-[var(--t2)]">점검 기록을 불러오고 있어요.</p> : null
  if (support?.state === 'waiting' && !error) return null
  const ready: SupportReady | null = support?.state === 'ready' ? support : null
  const probe = ready?.stage === 'vocabulary' || ready?.stage === 'structure'
  const flowPossible = ready?.stage === 'transfer' && ready.causes.length === 0 && ['vocabulary', 'structure'].every(stage => ready.receipts.some(receipt => receipt.stage === stage && receipt.correct))
  const transferReceipt = ready?.receipts.find(receipt => receipt.stage === 'transfer')

  return <section data-testid="course-unit-check" aria-label="유닛 점검과 학습 지원" className="mt-5 break-keep rounded-[var(--r-lg)] border border-[var(--bd)] bg-[var(--bg)] p-5 text-[var(--t1)]">
    <h3 data-testid="support-stage" data-stage={ready?.stage ?? support?.state ?? 'unknown'} ref={heading} tabIndex={-1} className="font-display text-lg focus:outline-none">{ready && opened && ready.stage !== 'complete' ? TITLES[ready.stage] : '유닛 점검'}</h3>
    {support?.state === 'correct' && <p className="mt-3 flex items-start gap-2 text-sm"><Check size={18} aria-hidden="true" className="mt-0.5 shrink-0" />유닛 점검의 이번 문항을 맞혔어요. 한 문항의 결과로 전체 숙달을 판단하지 않아요.</p>}
    {ready && !opened && <div className="mt-3"><p className="text-sm text-[var(--t2)]">이번에 놓친 문장의 낱말과 구조를 짧게 확인할 수 있어요.</p><button data-testid="support-start" className={`${BUTTON} mt-3`} disabled={busy || !!error} onClick={() => { setOpened(true); focusNext.current = true; track({ name: 'course_action', props: { action: 'open', budget } }) }}>{ready.stage === 'complete' ? '지원 결과 다시 보기' : ready.receipts.length ? '확인하던 곳 이어하기' : '오답 원인 짧게 확인'}</button></div>}
    {ready && opened && <>
      <p className="mt-2 text-sm text-[var(--t2)]">이 과정은 도움받은 수행이에요. 독립 숙달이나 점수 상승으로 세지 않아요.</p>
      {ready.stage === 'complete' ? <div data-testid="support-complete" className="mt-4" role="status"><p>지원 뒤 새 글 재확인을 마쳤어요.</p><p className="mt-2 text-sm text-[var(--t2)]">{!transferReceipt ? '재확인 응답 기록을 확인하지 못했어요. 정오는 표시하지 않아요.' : transferReceipt.correct ? '새 글의 이번 문항은 맞혔어요. 다른 날 도움 없이 다시 확인할 때와 구분해요.' : '새 글에서도 더 살펴볼 부분이 남아 있어요. 이번 결과만으로 원인을 단정하지 않아요.'}</p></div> : ready.stage === 'transfer' ? <>
        {flowPossible && <p className="mt-4 text-sm">이 문장의 낱말과 구조 확인은 맞혔어요. 글 전체 흐름에서 놓쳤을 가능성이 있어, 새 글에서 확인해 봐요.</p>}
        {ready.transferItem && <DcpPlayer key={`${ready.parentRecordId}:${ready.contentHash}:${ready.transferItem.id}`} items={[ready.transferItem]} regionLabel="도움받은 뒤 새 글 재확인" causeChips={false} feedbackFocus outcomeUnknownNotice={false}
          grade={async (itemId, answer): Promise<DcpGradeResult> => {
            const parsed = transferAnswer(answer)
            if (!parsed || itemId !== ready.transferItem?.id) return { ok: false, error: '재확인 문항과 응답을 확인하지 못했어요.' }
            const result = await submit('transfer', parsed)
            if (!result.ok) return result
            return { ok: true, correct: result.feedback.correct, attemptId: result.feedback.recordId, answerKey: { ...result.feedback.answerKey, rationale_ko: result.feedback.explanation } }
          }}
          doneSlot={<button data-testid="support-next" type="button" className={BUTTON} disabled={!pending || busy || !!error} onClick={next}>재확인 결과 보기</button>} />}
        {!ready.transferItem && <p role="status" className="mt-3">새 글 문항을 확인하지 못했어요. 아래에서 원래 평가를 다시 확인해 주세요.</p>}
      </> : ready.exercise ? <div className="mt-4">
        {!probe && <p className="mb-3 text-sm">{ready.stage === 'practice-vocabulary' ? '낱말 확인에서 걸린 부분을 문맥 속에서 다시 살펴봐요.' : '구조 확인에서 걸린 부분을 구절 사이 관계로 살펴봐요.'} 이번 확인에서 나타난 가능성이에요.</p>}
        {ready.mini && !probe && <GrammarMiniView key={`${ready.stage}:${ready.contentHash}`} mini={ready.mini} />}
        <FocusSentence sentence={ready.exercise.sentence} focus={ready.exercise.focus} />
        <fieldset className="mt-4" disabled={busy || !!pending || !!error}><legend className="mb-3 text-sm font-medium">{ready.exercise.prompt}</legend><div className="flex flex-col gap-2">{ready.exercise.choices.map((label, index) => <button key={index} data-testid={`support-choice-${index}`} type="button" className={`${BUTTON} justify-start text-left ${choice === index ? 'border-[var(--p)] bg-[var(--bg2)]' : ''}`} aria-pressed={choice === index} onClick={() => setChoice(index)}>{label}</button>)}</div></fieldset>
        {!pending && <button data-testid="support-submit" type="button" className={`${BUTTON} mt-4`} disabled={choice === null || busy || !!error} onClick={() => { if (choice !== null && ready.stage !== 'complete') void submit(ready.stage, { choice }) }}>{busy ? '응답 확인 중…' : '응답 확인'}</button>}
        {pending && <div className="mt-4" role="status"><p className="font-medium">{pending.feedback.correct ? '이번 확인에서 맞혔어요.' : '이 부분을 다시 살펴봐요.'}</p><p className="mt-2 text-sm leading-relaxed">{pending.feedback.explanation}</p><button data-testid="support-next" type="button" className={`${BUTTON} mt-3`} onClick={next}>다음 확인으로</button></div>}
      </div> : <p role="status" className="mt-3">준비된 확인 문항을 불러오지 못했어요. 원래 평가를 다시 확인해 주세요.</p>}
      <button type="button" className={`${BUTTON} mt-4`} disabled={busy} onClick={() => {
        // A deliberate close can resume from the confirmed receipt; never remount a graded
        // transfer as an unanswered player with a pending response that blocks submission.
        if (pending) { setSupport(pending.support); setPending(null); setChoice(null) }
        setOpened(false)
      }}>나중에 이어하기</button>
    </>}
    {error && <p role="alert" className="mt-4 text-sm">{error} 결과를 확인하기 전에는 정오를 추정하지 않아요.</p>}
    {(error || (opened && ready?.stage !== 'complete' && (!ready?.exercise && ready?.stage !== 'transfer' || ready?.stage === 'transfer' && !ready.transferItem))) && <button data-testid="support-reload" type="button" className={`${BUTTON} mt-3`} disabled={busy} onClick={() => void load()}><RefreshCw size={16} aria-hidden="true" />원래 평가 다시 확인</button>}
  </section>
}
