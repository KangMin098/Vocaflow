// apps/web/src/components/csat/goal/BankLessonRunner.tsx
//
// 교재 꼭지 하나를 푸는 화면(S25 §1-4) — 공장의 연습 부품 DcpPlayer 를 그대로 쓰고 채점만 은행 함수로 바꾼다.
//   열면 bank_lesson_start → 문항마다 bank_grade_item(그 꼭지의 문항인가 확인 → grade_dcp_item) → 해설(DcpPlayer 그대로)
//   → 꼭지의 문항을 다 채점하면 bank_lesson_finish → 학습지도로 돌아가기.
//   · 채점 실패는 오답이 아니다(dcp.ts DcpGradeFailed). 전송이 끊긴 것은 「결과 모름」 으로 둔다(같은 답을 두 번 기록하지 않게).
//   · 여기서 맞힌 것은 칸 상태 · 판정에 들어가지 않는다 — 완료 화면도 그렇게 말한다.
'use client'

import Link from 'next/link'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { DcpPlayer } from '@/components/practice/DcpPlayer'
import { track } from '@/lib/analytics/client'
import { LessonFilledV2, PlanPositionBand, positionOf } from './v2/PlanPositionBand'
import { LessonWalkV2 } from './v2/LessonWalkV2'
import type { SceneCell } from './scene/types'
import type { WalkData } from './scene/WalkScene'
import { JudgmentRouteV2 } from './v2/JudgmentRouteV2'
import journey from './v2/goal-journey.module.css'
import { judgmentRoute } from './v2/judgment-routes'
import { lectureL5 } from '@/lib/csat/lecture/guide-scripts'
import { InsertLessonTraining } from './v2/InsertLessonTraining'
import { guidedFor, lessonStage } from './v2/StagedChoice'
import { OUTCOME_COPY, trainingItemHref, trainingMapHref, trainingRecheckHref, type InsertTraining } from '@/lib/csat/map/v5/reading-training'
import { plainText } from '@/lib/csat/map/v5/plain-words'
import { plainTree } from './v2/plainTree'
import { BANK_NOTE, typeLabel, type LessonRow } from '@/lib/csat/map/v5/bank'
import type { DcpGradeResult, DcpItem } from '@/lib/learner/dcp'

const API = '/api/csat/goal-reach'
type Started = 'starting' | 'started' | 'failed'

/** 응답을 기다리는 한도 — 넘으면 끊고 실패로 본다(「꼭지를 여는 중이에요…」 에 머물지 않고 「다시 시도」 가 나오게 · N 15:45 (가)) */
export const SEND_TIMEOUT_MS = 20_000
export async function send(body: Record<string, unknown>, timeoutMs = SEND_TIMEOUT_MS): Promise<{ ok: boolean; json: Record<string, unknown> | null; status: number }> {
  const ac = new AbortController()
  const timer = setTimeout(() => ac.abort(), timeoutMs)
  let res: Response
  try { res = await fetch(API, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), cache: 'no-store', signal: ac.signal }) } finally { clearTimeout(timer) }
  const json = (await res.json().catch(() => null)) as Record<string, unknown> | null
  return { ok: res.ok, json, status: res.status }
}

/** 꼭지를 마친 뒤 서버가 알려 준 다음 꼭지 — undefined = 모름(읽지 못함 · 교재 번호 없음) · null = 이 교재를 모두 마침 */
export type NextLesson = { productId: string; lessonId: string; unitNo: number; lessonNo: number } | null | undefined
export const nextLessonOfJson = (j: Record<string, unknown> | null): NextLesson => {
  if (!j || !('next' in j)) return undefined
  const n = j.next as Record<string, unknown> | null
  if (n === null) return null
  return n && typeof n.productId === 'string' && typeof n.lessonId === 'string' && typeof n.unitNo === 'number' && typeof n.lessonNo === 'number' ? { productId: n.productId, lessonId: n.lessonId, unitNo: n.unitNo, lessonNo: n.lessonNo } : undefined
}
/** 마친 뒤 「다음 꼭지 풀기」 자리(17:35 ⑤) — 다음 꼭지가 있으면 단추, 다 마쳤으면 그 말, 모르면 아무것도 */
export function NextLessonLink({ next }: { next: NextLesson }) {
  if (next === undefined) return null
  if (next === null) return <p className="mt-2" data-testid="bank-lesson-all-done">이 교재의 꼭지를 모두 마쳤어요. 학습지도의 계획 표에서 이 칸의 다음 할 것을 골라요.</p>
  return <Link href={`/csat/goal/lesson/${next.productId}/${next.lessonId}`} className="mt-2 inline-flex min-h-[44px] items-center rounded-md border border-[var(--bd)] px-4 font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]" data-testid="bank-lesson-next">다음 꼭지 풀기 — {next.unitNo}단원 {next.lessonNo}꼭지</Link>
}

/** 꼭지 완료 장면의 자료 — 마친 뒤의 걸음(이번 꼭지 포함). 이 교재의 꼭지 목록이 없으면 null(옛 완료 화면) */
export function walkDataOf(all: readonly LessonRow[], lessonId: string, cell: SceneCell | null): WalkData | null {
  const pos = positionOf(all, lessonId, true)
  if (!pos.total) return null
  const here = all.find((r) => r.lessonId === lessonId && !r.closed)
  return { cell, steps: { done: pos.done, total: pos.total }, fresh: !!here && !here.done }
}

/** 길 강의 L5 — 같은 유형 꼭지를 아직 하나도 마치지 않았을 때(그 유형의 첫 꼭지) */
export function l5Of(lesson: LessonRow, all: readonly LessonRow[]) {
  if (all.some((r) => r.itemType === lesson.itemType && r.done)) return null
  return lectureL5(lesson.itemType, judgmentRoute(lesson.itemType))
}

export function BankLessonRunner({ lesson, items, dropped, productId, all = [], screenV2 = false, training, walkCell = null }: { lesson: LessonRow; items: DcpItem[]; dropped: number; productId?: string; all?: LessonRow[]; screenV2?: boolean; training?:InsertTraining|null; walkCell?: SceneCell | null }) {
  const backHref = trainingMapHref(training, productId)
  // 새 화면: 마친 뒤 글 덩어리 대신 길 장면(걸음 줄 · 확인 줄). 걸음 수는 위 띠 · 「이 교재 마친 꼭지」와 같은 목록에서 센다
  const walk = walkDataOf(all, lesson.lessonId, walkCell)
  const useWalk = screenV2 && walk !== null
  const [score, setScore] = useState<{ total: number; correct: number } | null>(null)
  const [started, setStarted] = useState<Started>('starting')
  const [finish, setFinish] = useState<'none' | 'saving' | 'saved' | 'failed'>('none')
  /** 완료 장면이 서 있는 동안 — 풀이 안내 · 꼭지 띠를 숨긴다 */
  const walking = useWalk && finish !== 'none'
  const [next, setNext] = useState<NextLesson>(undefined)
  const graded = useRef(new Set<string>())
  const rightIds = useRef(new Set<string>())
  const sawExplanation = useRef(false)

  const start = useCallback(async () => {
    setStarted('starting')
    try {
      const r = await send({ action: 'lesson_start', lessonId: lesson.lessonId })
      setStarted(r.ok ? 'started' : 'failed')
      if (r.ok) track({ name: 'csat_goal_bank_lesson_started', props: { questions: items.length } })
    } catch {
      setStarted('failed')
    }
  }, [lesson.lessonId, items.length])
  useEffect(() => { void start() }, [start])

  const saveFinish = useCallback(async () => {
    setFinish('saving')
    try {
      const r = await send({ action: 'lesson_finish', lessonId: lesson.lessonId, explanationOpened: sawExplanation.current, ...(productId ? { productId } : {}) })
      if (r.ok) setNext(nextLessonOfJson(r.json))
      setFinish(r.ok ? 'saved' : 'failed')
      if (r.ok) track({ name: 'csat_goal_bank_lesson_finished', props: { questions: items.length, explanation_opened: sawExplanation.current } })
    } catch {
      setFinish('failed')
    }
  }, [lesson.lessonId, items.length, productId])

  const grade = useCallback(async (itemId: string, answer: Record<string, unknown>): Promise<DcpGradeResult> => {
    let r: Awaited<ReturnType<typeof send>>
    try {
      r = await send({ action: 'lesson_grade', lessonId: lesson.lessonId, itemId, answer })
    } catch {
      return { ok: false, error: '연결이 끊겨 채점 결과를 모르는 채예요. 학습지도로 돌아가 이 꼭지를 다시 열어 주세요.', outcomeUnknown: true }
    }
    const j = r.json ?? {}
    if (!r.ok) return { ok: false, error: typeof j.error === 'string' ? j.error : '채점을 처리하지 못해 이 답은 기록되지 않았어요. 다시 제출해 주세요.' }
    if (j.ok === true && typeof j.correct === 'boolean') {
      return { ok: true, correct: j.correct, attemptId: typeof j.attemptId === 'string' ? j.attemptId : null, answerKey: j.answerKey && typeof j.answerKey === 'object' ? (j.answerKey as Record<string, unknown>) : null }
    }
    return { ok: false, error: typeof j.error === 'string' ? j.error : '채점 결과를 읽지 못했어요.' }
  }, [lesson.lessonId])

  const onGraded = useCallback((item: DcpItem, res: { correct: boolean; answerKey: Record<string, unknown> | null }) => {
    graded.current.add(item.id)
    if (res.correct) rightIds.current.add(item.id)
    if (graded.current.size >= items.length) setScore({ total: items.length, correct: rightIds.current.size })
    // 틀리면 해설이 함께 펼쳐진다(DcpPlayer) — 그 꼭지에서 해설을 본 것으로 적는다
    if (!res.correct && res.answerKey) sawExplanation.current = true
    if (graded.current.size >= items.length) void saveFinish()
  }, [items.length, saveFinish])

  // 끝 화면 글은 DcpPlayer 안에서 그려져 plainTree 가 닿지 않는다 — 새 화면이면 여기서 쉬운 말로(V 18:53 물음 8)
  const doneCopy = useCallback(({ total, correct }: { total: number; correct: number }) => {
    const body = `${total}문항 중 ${correct}문항을 맞혔어요. 교재 풀이는 계획의 진행(꼭지 완료 수)에만 쓰고, 칸의 상태는 응답지를 넣어야 바뀌어요. 다음 꼭지는 학습지도의 「이번 주에 할 것」 에서도 열 수 있어요.`
    return { title: '이 꼭지를 마쳤어요', body: screenV2 ? plainText(body) : body }
  }, [screenV2])

  const walkEl = useWalk ? <LessonWalkV2 data={walk!} saved={finish === 'saved'} next={next} mapHref={backHref} score={score} /> : null
  const isInsertRun = screenV2 && lesson.itemType === 'insert' && items.every((i) => i.type === 'insert')
  // 단계 재생은 새 화면에서만 — 풀기 전 볼 곳(유형 규칙이 서는 꼭지) · 틀린 뒤 지문을 남긴 차례(선택지 문항 전부)
  const guided = screenV2 && guidedFor(lesson.itemType, items)
  const l5 = useMemo(() => (screenV2 ? l5Of(lesson, all) : null), [screenV2, lesson, all])
  // 단계 재생 유형에도 L5 — 판단 단추(lesson:route:N)를 강의가 가리킨다. 그 유형의 첫 꼭지일 때만(l5)
  const stage = useMemo(() => (screenV2 ? lessonStage(guided ? l5 : null) : undefined), [screenV2, guided, l5])

  return <>{plainTree((
    <main className={`${screenV2 ? journey.screen + ' ' : ''}mx-auto max-w-3xl break-keep px-6 py-8 text-[var(--t1)]`} data-testid="bank-lesson" data-lesson={lesson.lessonId}>
      {/* 완료 장면에서는 띠를 숨긴다 — 장면 자막 「걸음 N/M」 이 같은 수를 한 가지 말로 한다(검수 묶음1 ③) */}
      {screenV2 && all.length > 0 && !walking && <PlanPositionBand all={all} lessonId={lesson.lessonId} finished={finish === 'saved'} />}
      <header className="mb-4">
        {/* 풀다가도 돌아갈 길(작업 F B-W11) — 중간에 나가면 마친 꼭지로 세지 않는다. 다 풀면 마친 화면의 돌아가기 하나만 남긴다(F 18:40 R8) */}
        {finish === 'none' && <Link href={backHref} className="mb-2 inline-flex min-h-[44px] items-center text-[var(--t2)] underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]" data-testid="bank-lesson-back">← 학습지도로 돌아가기</Link>}
        <h1 className="text-xl font-semibold"><span className="sr-only">교재 꼭지 — </span>{lesson.unitNo}단원 {lesson.lessonNo}꼭지 — {typeLabel(lesson.itemType)} {items.length}문항</h1>
        {/* 풀이 안내는 푸는 동안에만 — 완료 장면에서는 숨긴다(검수 묶음1 ②) */}
        {!walking && <p className="mt-1 text-[var(--t2)]" data-testid="bank-lesson-note">약 {lesson.estMinutes}분 · {BANK_NOTE}</p>}
        {!walking && <p className="mt-1 text-[var(--t2)]" data-testid="bank-lesson-how">한 문항씩 답을 고르고 「제출」 해요. 문항을 다 풀어야 마친 꼭지로 세요 — 중간에 나가면 다음에 처음부터 풀어요.</p>}
        {lesson.done && !walking && <p className="mt-1 text-[var(--t2)]" data-testid="bank-lesson-again">이미 마친 꼭지예요. 다시 풀면 풀이 기록은 더해지지만 마친 수는 그대로예요.</p>}
        {dropped > 0 && <p className="mt-1 text-[var(--t2)]" data-testid="bank-lesson-dropped">이 꼭지의 문항 {dropped}개는 화면이 그릴 수 없어 뺐어요.</p>}
      </header>
      {/* 볼 곳을 유형 규칙으로 정할 수 있는 꼭지는 판단 단계를 지문 위에 얹는다(StagedChoice) — 아니면 예전처럼 접힌 한 줄 */}
      {/* 길 강의 L5 — 그 유형의 첫 꼭지(마친 같은 유형 꼭지가 없을 때)에서만. 삽입은 이때만 판단 순서를 접어 둔다 */}
      {screenV2 && (lesson.itemType!=='insert' || l5) && finish === 'none' && judgmentRoute(lesson.itemType) && !guided && <details className="mb-4 rounded-xl border border-[var(--bd)] p-3"><summary className="min-h-[44px] cursor-pointer py-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]">{judgmentRoute(lesson.itemType)!.name} — {judgmentRoute(lesson.itemType)!.steps.join(' → ')}</summary><JudgmentRouteV2 itemTypes={[lesson.itemType]} lecture={l5} /></details>}
      {started === 'starting' && <p role="status" data-testid="bank-lesson-starting">꼭지를 여는 중이에요…</p>}
      {started === 'failed' && (
        <div role="alert" data-testid="bank-lesson-start-failed">
          <p>이 꼭지를 열지 못했어요(연결이 끊겼을 수 있어요). 「다시 시도」 를 누르거나 위의 「학습지도로 돌아가기」 로 나가요 — 저장된 기록은 그대로예요.</p>
          <button type="button" onClick={() => void start()} className="mt-2 min-h-[44px] rounded-md border border-[var(--bd)] px-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]">다시 시도</button>
        </div>)}
      {started === 'started' && (
        isInsertRun ? <InsertLessonTraining key={lesson.lessonId} items={items} grade={grade} onGraded={onGraded} onExplanation={()=>{sawExplanation.current=true}} /> : <DcpPlayer regionLabel="교재 꼭지" items={items} grade={grade} onGraded={onGraded} backHref={backHref} backCta="학습지도로 돌아가기" backFresh feedbackFocus doneCopy={doneCopy} doneSlot={walkEl ?? undefined} stage={stage} />
      )}
      {isInsertRun && finish !== 'none' && finish !== 'failed' && walkEl}
      {finish === 'saving' && <p role="status" className="mt-3" data-testid="bank-lesson-finishing">마친 것으로 저장하는 중이에요…</p>}
      {finish === 'saved' && !useWalk && <p role="status" className="mt-3" data-testid="bank-lesson-finished">마친 꼭지 기록에 저장했어요. 이번 주 계획에 배치됐는지와 실력 판정은 지도에서 따로 확인해요.</p>}
      {finish==='saved'&&training&&<section className="mt-4 rounded-xl border border-[var(--bd)] p-4" data-testid="lesson-independent-next"><h2 className="font-semibold">다음에는 기출에서 혼자 확인해요</h2><p>기존 노출 기록과 원래 오답의 지문을 대조한 후보예요. 교재 소재와의 차이는 아직 확인 전이에요.</p><p>{OUTCOME_COPY[training.outcome].body}</p>{trainingItemHref(training,'independent')?<Link href={trainingItemHref(training,'independent')!} className={`${journey.primary} mt-3 inline-flex min-h-[44px] items-center`}>힌트 없는 기출 · 첫 답과 근거</Link>:<p>{training.unavailable??'기존 적용 기록과 다음 시험 응답지로 다시 확인해요.'}</p>}{trainingRecheckHref(training)&&<Link href={trainingRecheckHref(training)!} className={`${journey.primary} mt-3 inline-flex min-h-[44px] items-center`} data-testid="lesson-recheck-next">바꾼 연습 뒤 적격 재확인</Link>}<Link href="/csat/goal#rec-h" className={`${journey.button} mt-3 inline-flex min-h-[44px] items-center`} data-testid="lesson-next-sheet">다음 시험 응답지 입력·확인</Link></section>}
      {finish==='saved'&&screenV2&&lesson.itemType==='insert'&&!training&&<p className="mt-3" role="status">이 꼭지와 연결된 새 기출의 미노출·근거 자료를 지금 확인하지 못했어요. 지도에서 오답 근거와 다음 시험 응답지로 확인해요.</p>}
      {finish === 'saved' && screenV2 && !useWalk && all.length > 0 && <LessonFilledV2 all={all} lessonId={lesson.lessonId} score={score} />}
      {finish === 'saved' && !useWalk && <NextLessonLink next={next} />}
      {finish === 'saved' && screenV2 && !useWalk && <Link href={backHref} className="ml-3 mt-2 inline-flex min-h-[44px] items-center rounded-md border border-[var(--bd)] px-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]" data-testid="bank-lesson-to-map">학습지도로 돌아가기</Link>}
      {finish === 'failed' && (
        <div role="alert" className="mt-3" data-testid="bank-lesson-finish-failed">
          <p>마친 것으로 저장하지 못했어요. 푼 답은 저장돼 있어요.</p>
          <button type="button" onClick={() => void saveFinish()} className="mt-2 min-h-[44px] rounded-md border border-[var(--bd)] px-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]">다시 저장</button>
        </div>)}
    </main>
  ), screenV2)}</>
}
