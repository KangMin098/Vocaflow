// apps/web/src/components/game/scriptquiz/ScriptQuiz.tsx
// ScriptQuiz — 3-screen flow (start → question → result)
// CLAUDE.md §12 기준
//   · 능동적 회상 (Active Recall) — 보기 → 답하기
//   · 맥락 의존 기억 — sourceSnippet 으로 스크립트 근거 표시
//   · 공감 피드백 — 오답을 부드럽게 ("다시 만나봐요")

'use client'

import { AlertTriangle, ArrowLeft, ArrowRight, BookOpen, Check, Clock, Play, RefreshCw, Sparkles, X } from 'lucide-react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useContext, useEffect, useMemo, useRef, useState } from 'react'

import { GameIdentityNotice } from '@/components/game/GameIdentityNotice'
import { browserStoryAuthSource, StoryAuthSourceContext, useStoryAuthGuard, type StoryAuthGuard, type StoryAuthSource, type StoryAuthStatus } from '@/components/library/story/use-story-auth-guard'

import { MOCK_PASSAGE, MOCK_SESSION } from './mock-data'
import { scriptQuizSessionScope } from './session-scope'
import type { AnswerState, QuizAnswer, QuizQuestion, QuizScreen, QuizSession } from './types'

import { NextActionCard } from '@/components/recommend/NextActionCard'
import { sanitizeInternalPath } from '@/lib/layout/session-return'
import type { RecommendedAction } from '@/lib/recommend/types'
import { useNextAction } from '@/lib/recommend/use-next-action'
import { recordGameScoreWithStatus, type ScoreWriteStatus } from '@/lib/scores/record-score'
import { gradeScriptQuizAnswer, type ScriptQuizGrade } from '@/lib/scriptquiz/grade-actions'
import { buildEvidenceChoice, type EvidenceChoice } from '@/lib/scriptquiz/evidence'
import { EvidencePicker, type EvidencePick } from './EvidencePicker'
import { MissReviewItem } from './MissReview'
import { pushPendingTextResult } from '@/lib/srs/session-storage'
import { nativeControlOwnsKey } from '@/lib/ui/learner-keyboard-scope'

// ══════════════════════════════════════════════════════════════
// Constants
// ══════════════════════════════════════════════════════════════
/**
 * OX 선지가 「참」쪽인가 — **자리가 아니라 글자로 판정한다.**
 *
 * DB 의 options 순서가 회차마다 다르다(실측 2026-09-05: `["False","True"]` 인 행이 4/47).
 * 자리로 기호를 정하면 참이라고 판단해 큰 O 를 누른 학습자가 오답 처리된다 — 정답이
 * X 버튼에 앉아 있기 때문이다. 정답을 알아도 틀리는 유일한 유형이었다.
 *
 * 판정은 **머리글자**로 한다. 선지가 `False — he asks so that he himself will not rust.`
 * 처럼 뒤에 설명을 달고 오므로 전체 일치로는 못 잡는다. 못 알아보면 `false` 를 돌려
 * 두 번째 자리(관례상 X)로 두되, 두 선지가 같은 답이 되지는 않게 호출부가 보정한다.
 */
/**
 * T-0269 — 답한 뒤 전역 Enter/Space 가 「다음」 으로 넘길지. 키를 받은 곳이 단추 · 링크 · 입력 같은 기본 조작부면
 * 그 요소가 키를 처리한다(근거 문장 버튼의 Enter/Space 로 다음 문항이 실행되지 않고, 「다음」 단추는 제 클릭으로 한 번만 전진).
 */
export function nextKeyAdvances(e: { key: string; target: EventTarget | null }): boolean {
  return (e.key === 'Enter' || e.key === ' ') && !nativeControlOwnsKey(e.target)
}

export function isTrueOption(text: string): boolean {
  const t = String(text ?? '').trim().toLowerCase()
  return /^(true|참|o\b|yes)/.test(t)
}

/**
 * O/X 오버레이가 떠 있는 시간.
 *
 * ⚠️ **이 값은 더 이상 "다음 문항까지의 시간" 이 아니다.** 예전에는 이 800ms 뒤 200ms 를
 *   더해 **1,000ms 만에 화면이 다음 문항으로 갈아치워졌다.** 정답 선지와 「스크립트 근거」가
 *   딱 그 1초만 존재했고, 390px 에서는 근거가 접힘선 아래라 스크롤할 새도 없었다.
 *   되감기·이전 문항도 없어서 **틀린 문항의 정답을 알 길이 세션 전체에 없었다.**
 *   지금은 학습자가 「다음」을 누른다(Calm UI — 재촉하지 않고, 모달로 끊지도 않는다).
 */
const FEEDBACK_DURATION = 800 // ms — O/X 오버레이 표시 시간
const QUESTION_TIME_LIMIT = 30 // sec — 한 문제당 권장 시간

// ══════════════════════════════════════════════════════════════
// Component
// ══════════════════════════════════════════════════════════════
export interface ScriptQuizProps {
  /** Cookie-verified page viewer; null is confirmed anonymous, omission is unverified. */
  viewerId?: string | null
  /** 한국어 번역 보조 표시 여부 — hub 토글에서 결정 */
  showKorean?: boolean
  /** 스크립트 식별자 — 미지정 시 session.textTitle 을 stable key 로 사용 */
  textId?: string
  /** 실 퀴즈 세션 (quiz_questions). 미지정 시 MOCK_SESSION 폴백(데모/문제 미생성). */
  session?: QuizSession
  /** 이 퀴즈의 본문(본인이 읽는 글·챕터). 있으면 채점 뒤 근거 문장 짚기를 띄운다 — 정답·근거는 들어 있지 않다. */
  passageText?: string
  /** 결과 화면의 「돌아갈 곳」 — 서버(play/page)가 본인 글·범위를 확인했을 때만 */
  returnTo?: QuizReturnTarget
}

export function ScriptQuiz(props: ScriptQuizProps = {}) {
  const injectedSource = useContext(StoryAuthSourceContext)
  const authSource = useMemo(() => injectedSource ?? browserStoryAuthSource(), [injectedSource])
  const { guard, status } = useStoryAuthGuard(props.viewerId ?? null, authSource)
  const session = props.session ?? MOCK_SESSION
  const passage = props.session ? props.passageText : MOCK_PASSAGE
  // A changed account destroys the old quiz; returning to A does not restore it.
  if (props.viewerId === undefined || status === 'changed') return <GameIdentityNotice status={status === 'changed' ? 'changed' : 'checking'} reopenHref="/scriptquiz" />
  // Reset before any question-index-dependent render; equal values retain progress.
  return <ScriptQuizSession key={JSON.stringify([props.viewerId, scriptQuizSessionScope(session, props.textId, passage)])} {...props} guard={guard} authStatus={status} authSource={authSource} />
}

interface BoundSessionProps extends ScriptQuizProps { guard: StoryAuthGuard; authStatus: StoryAuthStatus; authSource: StoryAuthSource }
function ScriptQuizSession({ showKorean = false, textId, session: sessionProp, passageText, returnTo, viewerId, guard, authStatus, authSource }: BoundSessionProps) {
  const session = sessionProp ?? MOCK_SESSION
  const passage = sessionProp ? passageText : MOCK_PASSAGE

  // §17.3 추천 축 (3곳 중 1곳: 세션 종료 직후) — 실 사용자 상태 기반 (decide P1~P4)
  const recommendation = useNextAction()

  const [screen, setScreen] = useState<QuizScreen>('start')
  const [currentIdx, setCurrentIdx] = useState(0)
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null)
  const [answerState, setAnswerState] = useState<AnswerState>('idle')
  const [answers, setAnswers] = useState<QuizAnswer[]>([])
  const [secondsLeft, setSecondsLeft] = useState(QUESTION_TIME_LIMIT)
  const [questionStartedAt, setQuestionStartedAt] = useState<number>(0)
  const [feedback, setFeedback] = useState<'O' | 'X' | null>(null)
  /** 서버가 채점하며 돌려준 이 문항의 정답·근거. **답하기 전에는 null 이고 아무 데도 없다.** */
  const [graded, setGraded] = useState<{ correctIndex: number; sourceSnippet: string } | null>(null)
  /** 채점을 **못 한** 이유. 오답이 아니다 — 같은 값으로 뭉개면 맞힌 사람에게 틀렸다고 말한다. */
  const [gradeError, setGradeError] = useState<string | null>(null)
  /** 채점 뒤 근거 문장 짚기 — 문항마다 새로. 기록·점수에 넣지 않는다. */
  const [evidencePick, setEvidencePick] = useState<EvidencePick>(null)
  /** 이번 판 점수 적재의 닫힌 결과 — 확인된 같은 사람 · 같은 수명에서만 결과 화면과 함께 게시한다 */
  const [scoreStatus, setScoreStatus] = useState<ScoreWriteStatus | null>(null)
  const mounted = useRef(true)
  const feedbackTimer = useRef<number | null>(null)
  const finishing = useRef(false)
  const advancedIndex = useRef(-1)
  const quizRun = useRef(0)
  const renderedRun = quizRun.current
  const gradeAttempt = useRef(0)
  const grading = useRef(false)
  const pendingChecks = useRef(new Set<() => void>())
  const permitted = (generation?: number) => mounted.current && (generation === undefined ? guard.status === 'same' : guard.isCurrent(generation))

  function confirmViewer(): Promise<number | null> {
    return new Promise((resolve) => {
      let settled = false
      let generation: number | null = null
      let unsubscribe = () => {}
      const finish = (value: number | null) => {
        if (settled) return
        settled = true
        unsubscribe()
        pendingChecks.current.delete(cancel)
        resolve(value)
      }
      const cancel = () => finish(null)
      const inspect = () => {
        if (generation === null || guard.status === 'checking') return
        finish(permitted(generation) ? generation : null)
      }
      pendingChecks.current.add(cancel)
      unsubscribe = guard.subscribe(inspect)
      try {
        guard.recheck(authSource)
        generation = guard.generation
        inspect()
      } catch { finish(null) }
    })
  }

  function clearFeedbackTimer() {
    if (feedbackTimer.current !== null) {
      window.clearTimeout(feedbackTimer.current)
      feedbackTimer.current = null
    }
  }

  useEffect(() => {
    mounted.current = true
    const checks = pendingChecks.current
    return () => {
      mounted.current = false
      clearFeedbackTimer()
      for (const cancel of [...checks]) cancel()
    }
  }, [])

  useEffect(() => {
    if (authStatus === 'same') return
    gradeAttempt.current += 1
    const wasGrading = grading.current
    grading.current = false
    clearFeedbackTimer()
    setFeedback(null)
    setAnswerState((value) => value === 'grading' ? 'idle' : value)
    if (wasGrading) setSelectedIdx(null)
  }, [authStatus])

  const currentQ = session.questions[currentIdx]
  const totalQ = session.questions.length

  // 근거 후보는 **채점 뒤에만** 만든다 — 근거는 그때 서버가 이 문항 하나에 대해서만 준다.
  const evidenceChoice = useMemo<EvidenceChoice | null>(
    () =>
      answerState === 'answered' && graded && passage
        ? buildEvidenceChoice(passage, graded.sourceSnippet, currentQ.id)
        : null,
    [answerState, graded, passage, currentQ?.id],
  )
  const pickingEvidence = evidenceChoice !== null && evidencePick === null

  // ── 타이머 ──
  // 채점을 기다리는 동안(`grading`)과 채점 실패 뒤에는 멈춘다 — 안 그러면 네트워크가
  // 죽은 동안 시간이 흘러 「시간 초과」가 다시 실패하는 고리가 된다.
  useEffect(() => {
    if (authStatus !== 'same' || screen !== 'question' || answerState !== 'idle' || gradeError) return
    if (secondsLeft <= 0) {
      void handleAnswer(-1) // 시간 초과
      return
    }
    const generation = guard.token()
    const t = setTimeout(() => { if (permitted(generation)) setSecondsLeft((s) => s - 1) }, 1000)
    return () => clearTimeout(t)
    // handleAnswer 는 currentIdx · currentQ 캡처 — 의도된 stale closure
    // (currentIdx 변경 시 secondsLeft가 리셋되어 useEffect 재실행)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secondsLeft, screen, answerState, gradeError, authStatus])

  // ── 답한 뒤 Enter/Space 로 다음 ── (「다음」 버튼과 같은 동작 — 손을 안 옮겨도 되게)
  useEffect(() => {
    if (screen !== 'question' || answerState !== 'answered') return
    const handler = (e: KeyboardEvent) => {
      if (!permitted()) return
      // 근거를 고르는 동안에는 Enter/Space 가 포커스된 문장 버튼을 누른다 — 다음으로 넘기지 않는다.
      if (pickingEvidence && evidenceChoice) {
        if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing || e.repeat) return
        const num = parseInt(e.key, 10)
        if (!isNaN(num) && num >= 1 && num <= evidenceChoice.sentences.length) {
          e.preventDefault()
          setEvidencePick(num - 1)
        }
        return
      }
      if (nextKeyAdvances(e)) {
        e.preventDefault()
        goNext()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, answerState, currentIdx, answers, pickingEvidence, evidenceChoice])

  // ── 키보드 단축키 (1~4 / O,X) ──
  useEffect(() => {
    if (screen !== 'question' || answerState !== 'idle') return
    const handler = (e: KeyboardEvent) => {
      if (!permitted()) return
      // T-0487 — 조합 키(Ctrl/Cmd/Alt: 탭 전환 · 뒤로 · 잘라내기) · IME 조합 중 · 누른 채 자동 반복은 답을 고른 것이 아니다 — 채점하지 않고 브라우저에 맡긴다.
      if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing || e.repeat) return
      const max = currentQ.options.length
      const num = parseInt(e.key, 10)
      if (!isNaN(num) && num >= 1 && num <= max) {
        e.preventDefault()
        void handleAnswer(num - 1)
        return
      }
      if (currentQ.type === 'truefalse') {
        const k = e.key.toLowerCase()
        // 화면의 기호와 같은 규칙으로 고른다 — 자리가 아니라 뜻. 둘이 어긋나면
        // 키보드로 O 를 눌렀는데 화면의 X 가 눌리는 일이 생긴다.
        const oIdx = currentQ.options.findIndex((o) => isTrueOption(o.text))
        const yes = oIdx >= 0 ? oIdx : 0
        const no = yes === 0 ? 1 : 0
        if (k === 'o' || e.key === 'ArrowLeft') {
          e.preventDefault()
          void handleAnswer(yes)
        } else if (k === 'x' || e.key === 'ArrowRight') {
          e.preventDefault()
          void handleAnswer(no)
        }
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, answerState, currentIdx])

  // ── 시작 ──
  function startQuiz() {
    if (!permitted() || totalQ === 0 || (finishing.current && screen !== 'result')) return
    finishing.current = false
    advancedIndex.current = -1
    quizRun.current += 1
    clearFeedbackTimer()
    setScoreStatus(null)
    setScreen('question')
    setCurrentIdx(0)
    setSelectedIdx(null)
    setAnswerState('idle')
    setAnswers([])
    setGraded(null)
    setGradeError(null)
    setEvidencePick(null)
    setFeedback(null)
    setSecondsLeft(QUESTION_TIME_LIMIT)
    setQuestionStartedAt(Date.now())
  }

  // ── 답변 처리 — **채점은 서버가 한다** ──
  //
  // ⚠️ 예전에는 `idx === currentQ.correctIndex` 였다. 정답이 이미 브라우저에 있었기 때문인데,
  //   그건 곧 **시작하기를 누르기 전에 페이지 소스에 정답표가 다 있었다**는 뜻이다.
  //   지금은 답을 서버로 보내고 정답·근거를 **그때 하나만** 받는다(DCP 와 같은 모양).
  async function handleAnswer(idx: number) {
    if (!permitted() || !currentQ || answerState !== 'idle' || grading.current || finishing.current) return
    const generation = guard.token()
    const attempt = ++gradeAttempt.current
    grading.current = true
    const timeMs = Date.now() - questionStartedAt
    const q = currentQ

    setSelectedIdx(idx)
    setAnswerState('grading')
    setGradeError(null)

    let res: ScriptQuizGrade
    try {
      res = await gradeScriptQuizAnswer(session.source, q.id, idx)
    } catch (e) {
      if (!permitted(generation) || attempt !== gradeAttempt.current) return
      grading.current = false
      // 채점 실패를 오답으로 번역하지 않는다 — 다시 고를 수 있는 상태로 되돌린다.
      setGradeError(e instanceof Error ? e.message : '연결이 끊겼어요.')
      setSelectedIdx(null)
      setAnswerState('idle')
      return
    }
    if (!permitted(generation) || attempt !== gradeAttempt.current) return
    grading.current = false
    if (!res.ok) {
      setGradeError(res.error)
      setSelectedIdx(null)
      setAnswerState('idle')
      return
    }

    const g = res
    setGraded({ correctIndex: g.correctIndex, sourceSnippet: g.sourceSnippet })
    setAnswerState('answered')
    setFeedback(g.correct ? 'O' : 'X')
    setAnswers((prev) => [
      ...prev,
      {
        questionId: q.id,
        selectedIndex: idx,
        correctIndex: g.correctIndex,
        isCorrect: g.correct,
        sourceSnippet: g.sourceSnippet,
        timeMs,
      },
    ])
    // 오버레이만 800ms 뒤 사라진다. **화면은 그대로 남는다** — 넘기는 것은 학습자다.
    clearFeedbackTimer()
    feedbackTimer.current = window.setTimeout(() => {
      feedbackTimer.current = null
      if (permitted(generation)) setFeedback(null)
    }, FEEDBACK_DURATION)
  }

  // ── 다음 문항 / 마무리 — 학습자가 누른다 ──
  function goNext() {
    if (!permitted() || renderedRun !== quizRun.current || answerState !== 'answered' || finishing.current || advancedIndex.current >= currentIdx) return
    // Consume this feedback before React renders again; duplicate or old callbacks cannot skip a question.
    advancedIndex.current = currentIdx
    clearFeedbackTimer()
    if (currentIdx + 1 >= totalQ) {
      void finishSession(answers)
      return
    }
    setCurrentIdx((i) => i + 1)
    setSelectedIdx(null)
    setAnswerState('idle')
    setGraded(null)
    setGradeError(null)
    setEvidencePick(null)
    setFeedback(null)
    setSecondsLeft(QUESTION_TIME_LIMIT)
    setQuestionStartedAt(Date.now())
  }

  async function finishSession(finalAnswers: QuizAnswer[]) {
    if (!permitted() || finishing.current) return
    finishing.current = true
    const generation = guard.token()
    // §17 [4] L4d 통합 검증 — 텍스트 단위 결과 (Plan B)
    // textId 미지정 시 session.textTitle 을 stable key 로 사용 (Phase 2: real textId 교체)
    const correctCount = finalAnswers.filter((a) => a.isCorrect).length
    const totalCount = finalAnswers.length
    const accuracy = totalCount > 0 ? (correctCount / totalCount) * 100 : 0
    // scores 영속화 (fire-and-forget) — sessionStorage pending 은 소비자가 없어
    // 여기서 직접 적재해야 daily_activity/최근활동/주간리포트에 반영된다.
    const writeStatus = await recordGameScoreWithStatus({
      expectedUserId: viewerId ?? null,
      module: 'scriptquiz',
      score: correctCount * 20,
      totalQuestions: totalCount,
      correctCount,
      accuracy: Math.round(accuracy),
      durationSeconds: Math.round(finalAnswers.reduce((s, a) => s + a.timeMs, 0) / 1000),
      textId, // 큐레이션 챕터 경로는 undefined — texts FK 아닌 값은 넣지 않음
      // 그 경로가 남길 자리가 없던 "어떤 도서였나" 를 content_ref 가 받는다.
      content: session.content,
      metadata: { textTitle: session.textTitle, textChapter: session.textChapter },
    })
    // The status is the closed result of that single INSERT (accepted = error-free response, not a re-read). Recheck the live viewer before
    // publishing any local pending/result state; a changed/failed baseline is not anonymous.
    if (!permitted(generation)) return
    const confirmedGeneration = await confirmViewer()
    if (confirmedGeneration === null || !permitted(confirmedGeneration)) return
    pushPendingTextResult({ textId: textId ?? session.textTitle, accuracy, correctCount, totalCount, completedAt: new Date().toISOString(), module: 'scriptquiz' })
    setScoreStatus(writeStatus)
    setScreen('result')
  }

  // ── Result 통계 ──
  const stats = useMemo(() => {
    const correct = answers.filter((a) => a.isCorrect).length
    const wrong = answers.length - correct
    const accuracy = answers.length ? Math.round((correct / answers.length) * 100) : 0
    const avgTimeSec =
      answers.length > 0
        ? Math.round(answers.reduce((s, a) => s + a.timeMs, 0) / answers.length / 1000)
        : 0
    return { correct, wrong, accuracy, avgTimeSec }
  }, [answers])

  if (authStatus !== 'same') return <GameIdentityNotice status={authStatus} reopenHref="/scriptquiz" />

  return (
    <div className="relative min-h-screen overflow-hidden bg-[var(--bg2)]">
      {/* ─── 1. START ─── */}
      {screen === 'start' && <StartScreen session={session} onStart={startQuiz} />}

      {/* ─── 2. QUESTION ─── */}
      {screen === 'question' && (
        <QuestionScreen
          questionIdx={currentIdx}
          totalQ={totalQ}
          score={stats.correct * 20}
          secondsLeft={secondsLeft}
          question={currentQ}
          selectedIdx={selectedIdx}
          answerState={answerState}
          graded={graded}
          gradeError={gradeError}
          isLast={currentIdx + 1 >= totalQ}
          onSelect={handleAnswer}
          onNext={goNext}
          showKorean={showKorean}
          evidenceChoice={evidenceChoice}
          evidencePick={evidencePick}
          onEvidencePick={(pick) => { if (permitted()) setEvidencePick(pick) }}
        />
      )}

      {/* ─── 3. RESULT ─── */}
      {screen === 'result' && (
        <ResultScreen
          totalQ={totalQ}
          stats={stats}
          questions={session.questions}
          answers={answers}
          onRetry={startQuiz}
          recommendation={recommendation}
          returnTo={sessionProp ? returnTo : undefined}
          passage={passage}
          scoreStatus={scoreStatus}
        />
      )}

      {/* ─── O/X Feedback Overlay ─── */}
      {feedback && (
        <div
          className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center"
          aria-hidden
        >
          <div
            className="flex h-[140px] w-[140px] items-center justify-center rounded-[var(--r-2xl)] bg-[color-mix(in_srgb,var(--bg)_90%,transparent)] shadow-[var(--sh-xl)] backdrop-blur"
            style={{ animation: 'feedbackPop 0.3s var(--ease-spring)' }}
          >
            {feedback === 'O' ? (
              <div className="h-[100px] w-[100px] rounded-full border-[10px] border-[var(--p)] opacity-70" />
            ) : (
              <X size={100} strokeWidth={3} className="text-[var(--error-ink)] opacity-70" />
            )}
          </div>
        </div>
      )}

      <style jsx>{`
        @keyframes feedbackPop {
          0% {
            transform: scale(0.5);
            opacity: 0;
          }
          50% {
            transform: scale(1.1);
            opacity: 1;
          }
          100% {
            transform: scale(1);
            opacity: 1;
          }
        }
      `}</style>
    </div>
  )
}

// ══════════════════════════════════════════════════════════════
// Start Screen
// ══════════════════════════════════════════════════════════════
function StartScreen({
  session,
  onStart,
}: {
  session: QuizSession
  onStart: () => void
}) {
  // 닫기: ?from(계획/워크스페이스 진입) 우선, 없으면 ScriptQuiz 허브 (라이브러리 하드코딩 제거).
  const backHref = sanitizeInternalPath(useSearchParams()?.get('from')) ?? '/scriptquiz'
  return (
    <div className="mx-auto flex min-h-screen max-w-2xl flex-col items-center justify-center px-6 py-12 text-center">
      {/* QUIZ 로고 — **제목이 아니라 워드마크다.** `h1` 으로 두면 SessionFrame 의 h1 과
          둘이 되어 화면의 주제가 모호해진다. 보이는 것은 그대로다. */}
      <p className="font-display text-[64px] font-[900] leading-none tracking-tight md:text-[80px]">
        <span className="bg-gradient-to-br from-[#5BC8F5] to-[#1A7AB8] bg-clip-text text-transparent drop-shadow-sm">
          QUIZ
        </span>
      </p>
      <p className="mt-3 font-mono text-[11px] font-[700] uppercase tracking-[0.20em] text-[var(--t2)]">
        스크립트 독해 퀴즈
      </p>

      {/* 스크립트 정보 */}
      <div className="mt-10 rounded-[var(--r-2xl)] border border-[var(--bd)] bg-[var(--bg)] p-8 shadow-[var(--sh-md)]">
        <span className="inline-flex items-center gap-2 rounded-full bg-[var(--p-light)] px-3 py-1 font-display text-[11px] font-[600] tracking-[0.04em] text-[var(--on-p-tint)]">
          <BookOpen size={11} aria-hidden />
          스크립트 기반 퀴즈
        </span>
        <h2 className="mt-4 font-english text-[24px] font-[700] text-[var(--t1)] md:text-[28px]">
          {session.textTitle}
        </h2>
        {session.questions.length === 0 && (
          <p role="status" className="mt-4 break-keep font-body text-[14px] text-[var(--t2)]">
            아직 풀 수 있는 문항이 없어요
          </p>
        )}
        {session.textChapter && (
          <p className="mt-1 font-display text-[14px] font-[600] text-[var(--t2)]">
            {session.textChapter}
          </p>
        )}

        <div className="mt-6 grid grid-cols-3 gap-4 border-y border-[var(--bd)] py-4">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.10em] text-[var(--t2)]">
              문항
            </p>
            <p className="mt-1 font-display text-[20px] font-[800] tabular-nums text-[var(--t1)]">
              {session.questions.length}
            </p>
          </div>
          <div className="border-x border-[var(--bd)]">
            <p className="font-mono text-[10px] uppercase tracking-[0.10em] text-[var(--t2)]">
              제한 시간
            </p>
            <p className="mt-1 font-display text-[20px] font-[800] tabular-nums text-[var(--t1)]">
              {QUESTION_TIME_LIMIT}
              <span className="text-[12px] text-[var(--t2)]">s</span>
            </p>
          </div>
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.10em] text-[var(--t2)]">
              만점
            </p>
            <p className="mt-1 font-display text-[20px] font-[800] tabular-nums text-[var(--t1)]">
              {session.questions.length * 20}
            </p>
          </div>
        </div>

        <p className="mt-6 font-body text-[13px] leading-relaxed text-[var(--t2)]">
          스크립트에 근거한 문제만 출제됩니다. 추론보다 <strong className="text-[var(--t1)]">근거 찾기</strong>에 집중하세요.
        </p>
      </div>

      {/* Start 버튼 */}
      <button
        onClick={onStart}
        disabled={session.questions.length === 0}
        className="mt-8 inline-flex items-center gap-2 rounded-[var(--r-full)] bg-[var(--p)] px-10 py-4 font-display text-[16px] font-[700] text-[var(--on-p)] shadow-[0_4px_0_var(--p-dark),var(--sh-md)] transition-all duration-[var(--dur-normal)] hover:bg-[var(--p-hover)] active:translate-y-1 active:shadow-[0_2px_0_var(--p-dark)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--p)] disabled:cursor-not-allowed disabled:opacity-50"
      >
        <Play size={16} strokeWidth={2.5} aria-hidden />
        시작하기
      </button>

      <Link
        href={backHref}
        className="mt-4 inline-flex items-center gap-1 font-display text-[13px] font-[600] text-[var(--t2)] hover:text-[var(--t1)]"
      >
        <ArrowLeft size={13} aria-hidden />
        돌아가기
      </Link>
    </div>
  )
}

// ══════════════════════════════════════════════════════════════
// Question Screen
// ══════════════════════════════════════════════════════════════
function QuestionScreen({
  questionIdx,
  totalQ,
  score,
  secondsLeft,
  question,
  selectedIdx,
  answerState,
  graded,
  gradeError,
  isLast,
  onSelect,
  onNext,
  showKorean = false,
  evidenceChoice = null,
  evidencePick = null,
  onEvidencePick,
}: {
  questionIdx: number
  totalQ: number
  score: number
  secondsLeft: number
  question: QuizQuestion
  selectedIdx: number | null
  answerState: AnswerState
  /** 서버 채점 결과 — 답하기 전에는 null. 정답 인덱스가 화면에 들어오는 유일한 통로다. */
  graded: { correctIndex: number; sourceSnippet: string } | null
  gradeError: string | null
  isLast: boolean
  onSelect: (idx: number) => void
  onNext: () => void
  showKorean?: boolean
  evidenceChoice?: EvidenceChoice | null
  evidencePick?: EvidencePick
  onEvidencePick?: (pick: number | 'skip') => void
}) {
  const progressPct = ((questionIdx + 1) / totalQ) * 100
  const timeColor =
    secondsLeft > 15 ? 'var(--success)' : secondsLeft > 7 ? 'var(--active)' : 'var(--error)'
  const answered = answerState === 'answered' && graded !== null
  const locked = answerState !== 'idle'
  const correctIdx = graded?.correctIndex ?? -1
  const isRight = answered && selectedIdx === correctIdx

  return (
    <>
      {/* HUD bar */}
      <div className="sticky top-0 z-10 bg-[var(--p)] text-[var(--on-p)] shadow-[var(--sh-sm)]">
        <div className="mx-auto flex max-w-3xl items-center gap-4 px-4 py-3 md:px-6">
          <span className="font-mono text-[12px] font-[700] uppercase tracking-[0.10em] opacity-80">
            {String(questionIdx + 1).padStart(2, '0')} / {String(totalQ).padStart(2, '0')}
          </span>
          <div className="h-1 flex-1 overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--ti)_20%,transparent)]">
            <div
              className="h-full rounded-full bg-[var(--ti)] transition-[width] duration-[var(--dur-slow)]"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <span
            className="inline-flex items-center gap-1 rounded-full bg-[color-mix(in_srgb,var(--ti)_15%,transparent)] px-3 py-1 font-mono text-[12px] font-[700] tabular-nums"
            style={{ color: timeColor === 'var(--error)' ? '#FFD9D9' : 'inherit' }}
          >
            <Clock size={11} aria-hidden />
            {secondsLeft}s
          </span>
          <span className="hidden font-mono text-[12px] font-[700] tabular-nums opacity-90 sm:inline">
            {score}점
          </span>
        </div>
      </div>

      {/* Question body */}
      <div className="mx-auto max-w-3xl px-4 py-8 md:px-6 md:py-10">
        {/* 문제 박스 */}
        <div className="rounded-[var(--r-lg)] border border-[var(--bd)] bg-[var(--bg)] p-6 shadow-[var(--sh-sm)] md:p-7">
          <span className="inline-flex items-center gap-2 rounded-full bg-[var(--p-light)] px-3 py-1 font-display text-[11px] font-[600] tracking-[0.04em] text-[var(--on-p-tint)]">
            {question.type === 'truefalse' ? 'OX' : '4지선다'}
          </span>
          <h2 className="mt-3 font-english text-[18px] font-[600] leading-[1.6] text-[var(--t1)] md:text-[20px]">
            {question.question}
          </h2>
          {showKorean && question.questionKo && (
            <p className="mt-1.5 font-body text-[12px] leading-relaxed text-[var(--t2)]">
              {question.questionKo}
            </p>
          )}
        </div>

        {/* ── 채점 실패 — **오답이 아니다.** 다시 고를 수 있는 상태로 되돌아와 있다. ── */}
        {gradeError && !answered && (
          <div
            role="alert"
            aria-live="assertive"
            className="mt-5 flex items-start gap-3 rounded-[var(--r-lg)] border border-[var(--error)] bg-[var(--error-light)] p-4"
          >
            <span
              className="mt-[1px] inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--bg)] text-[var(--error-ink)]"
              aria-hidden
            >
              <AlertTriangle size={14} strokeWidth={2.5} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="break-keep font-display text-[13px] font-[700] text-[var(--error-ink)]">
                채점을 못 했어요 — 오답 처리하지 않았어요.
              </p>
              <p className="mt-1 break-keep font-body text-[12px] leading-relaxed text-[var(--t2)]">
                한 번 더 골라 주세요. 시간은 멈춰 뒀어요.
              </p>
            </div>
          </div>
        )}

        {/* ── 판정 + 스크립트 근거 — **선택지 위**에 둔다 ──
            390px 에서 선택지 아래는 접힘선 밑이라 아무도 못 읽었다. 게다가 예전에는
            1,000ms 뒤 화면이 통째로 갈아치워져 스크롤할 새조차 없었다.
            색(배경) + 아이콘 + 등장 애니메이션 3중 + `aria-live` — 색상 단독 금지. */}
        {answered && (
          <div
            aria-live="polite"
            className="mt-5 flex flex-col gap-3 rounded-[var(--r-lg)] border-l-4 p-4"
            style={{
              borderColor: isRight ? 'var(--success)' : 'var(--error)',
              background: isRight ? 'var(--success-light)' : 'var(--error-light)',
              animation: 'fadeInScale var(--dur-slow) var(--ease-out)',
            }}
          >
            <p className="flex items-center gap-2 break-keep font-display text-[14px] font-[700]">
              <span
                className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--bg)]"
                style={{ color: isRight ? 'var(--success)' : 'var(--error-ink)' }}
                aria-hidden
              >
                {isRight ? <Check size={14} strokeWidth={3} /> : <X size={14} strokeWidth={3} />}
              </span>
              <span style={{ color: isRight ? 'var(--success)' : 'var(--error-ink)' }}>
                {isRight ? '맞혔어요' : selectedIdx === -1 ? '시간이 지났어요' : '아쉬워요'}
              </span>
              {!isRight && (
                <span className="font-mono text-[12px] font-[700] text-[var(--t2)]">
                  정답 {correctIdx + 1}번
                </span>
              )}
            </p>
            {!isRight && (
              <p className="break-keep font-body text-[12.5px] leading-relaxed text-[var(--t2)]">
                내 답{' '}
                <span className="font-english text-[13px] text-[var(--t1)]">
                  {selectedIdx != null && selectedIdx >= 0
                    ? question.options[selectedIdx]?.text ?? '—'
                    : '고르지 못했어요'}
                </span>
                {' · '}정답{' '}
                <span className="font-english text-[13px] font-[600] text-[var(--t1)]">
                  {question.options[correctIdx]?.text ?? '—'}
                </span>
              </p>
            )}
            {evidenceChoice && onEvidencePick && (
              <EvidencePicker choice={evidenceChoice} pick={evidencePick} onPick={onEvidencePick} />
            )}
            {graded?.sourceSnippet && (!evidenceChoice || evidencePick !== null) && (
              <div>
                <p className="font-display text-[11px] font-[600] tracking-[0.04em] text-[var(--t2)]">
                  스크립트 근거
                </p>
                <p className="mt-1.5 font-english text-[14px] italic leading-[1.7] text-[var(--t1)]">
                  {graded.sourceSnippet}
                </p>
              </div>
            )}
          </div>
        )}

        {/* 선택지 — OX 타입은 가로 2열 큰 버튼, multiple 은 세로 리스트 */}
        {question.type === 'truefalse' ? (
          <ul className="mt-5 grid grid-cols-2 gap-3" role="radiogroup" aria-label="OX 선택">
            {question.options.map((opt, i) => {
              const isSelected = selectedIdx === i
              // 정답 표시는 **서버가 돌려준 correctIndex** 로만 한다 — 답하기 전에는 -1 이라 아무것도 안 켜진다.
              const isCorrect = i === correctIdx
              const showCorrect = answered && isCorrect
              const showWrong = answered && isSelected && !isCorrect
              const isOther = answered && !isSelected && !isCorrect
              // ⚠️ **기호는 자리가 아니라 선지의 뜻에서 온다.**
              //    예전에는 `i === 0 ? 'O' : 'X'` 였다. 그런데 DB 에는 options 가
              //    `["False","True"]` 순서인 행이 있어(실측 2026-09-05 · 4/47건),
              //    참이라고 판단해 큰 O 를 누르면 **오답 처리**됐다 — 정답 "True" 가
              //    X 버튼에 앉아 있었기 때문이다. 버튼 아래 12px 글씨가 `False · O` 라고
              //    적어 두긴 했지만 72px 기호가 그것을 압도한다.
              const symbol = isTrueOption(opt.text) ? 'O' : 'X'
              const symbolColor = symbol === 'O' ? 'var(--p)' : 'var(--error)'

              return (
                <li key={i}>
                  <button
                    type="button"
                    role="radio"
                    onClick={() => onSelect(i)}
                    disabled={locked}
                    aria-checked={isSelected}
                    className={`relative flex h-32 w-full flex-col items-center justify-center gap-2 rounded-[var(--r-lg)] border-2 transition-all duration-[var(--dur-normal)] md:h-40 ${
                      showCorrect
                        ? 'border-[var(--success)] bg-[var(--success-light)]'
                        : showWrong
                          ? 'border-[var(--error)] bg-[var(--error-light)]'
                          : isSelected
                            ? 'border-[var(--p)] bg-[var(--p-light)]'
                            : isOther
                              ? 'border-[var(--bd)] bg-[var(--bg)] opacity-45'
                              : 'border-[var(--bd)] bg-[var(--bg)] hover:scale-[1.02] hover:border-[var(--p)] hover:bg-[var(--p-light)]'
                    }`}
                  >
                    {/* ⚠️ **판정 배지 — 4지선다와 같은 것을 여기에도 둔다.**
                        OX 분기에는 테두리·배경색뿐이라 적록색약 학습자에게는 정오가 보이지
                        않았다(CLAUDE.md 절대 금지 「색상만으로 정보 전달」). 가운데 72px
                        O/X 는 **선지의 뜻**이지 판정이 아니다 — 그래서 배지는 모서리에
                        둬서 기호와 겹치지 않게 한다. */}
                    {(showCorrect || showWrong) && (
                      <span
                        className="absolute right-2 top-2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-[var(--bg)]"
                        style={{ color: showCorrect ? 'var(--success)' : 'var(--error-ink)' }}
                        aria-label={showCorrect ? '정답' : '내가 고른 오답'}
                      >
                        {showCorrect ? (
                          <Check size={16} strokeWidth={3} />
                        ) : (
                          <X size={16} strokeWidth={3} />
                        )}
                      </span>
                    )}
                    <span
                      className="font-display text-[56px] font-[800] leading-none md:text-[72px]"
                      style={{ color: symbolColor }}
                      aria-hidden
                    >
                      {symbol}
                    </span>
                    <span className="font-display text-[12px] font-[600] text-[var(--t2)]">
                      {opt.text} ·{' '}
                      <kbd className="rounded bg-[var(--bg2)] px-1 py-1 font-mono text-[10px] text-[var(--t2)]">
                        {symbol}
                      </kbd>
                    </span>
                    {showKorean && opt.textKo && (
                      <span className="font-body text-[10px] text-[var(--t2)]">
                        {opt.textKo}
                      </span>
                    )}
                  </button>
                </li>
              )
            })}
          </ul>
        ) : (
          <ul className="mt-5 space-y-3">
            {question.options.map((opt, i) => {
              const isSelected = selectedIdx === i
              // 정답 표시는 **서버가 돌려준 correctIndex** 로만 한다 — 답하기 전에는 -1 이라 아무것도 안 켜진다.
              const isCorrect = i === correctIdx
              const showCorrect = answered && isCorrect
              const showWrong = answered && isSelected && !isCorrect
              const isOther = answered && !isSelected && !isCorrect

              return (
                <li key={i}>
                  <button
                    type="button"
                    onClick={() => onSelect(i)}
                    disabled={locked}
                    className={`relative flex w-full items-center gap-4 rounded-[var(--r-lg)] border-2 p-4 text-left transition-all duration-[var(--dur-normal)] md:p-5 ${
                      showCorrect
                        ? 'border-[var(--success)] bg-[var(--success-light)]'
                        : showWrong
                          ? 'border-[var(--error)] bg-[var(--error-light)]'
                          : isSelected
                            ? 'border-[var(--p)] bg-[var(--p-light)]'
                            : isOther
                              ? 'border-[var(--bd)] bg-[var(--bg)] opacity-45'
                              : 'border-[var(--bd)] bg-[var(--bg)] hover:border-[var(--p)] hover:bg-[var(--p-light)]'
                    }`}
                    aria-pressed={isSelected}
                  >
                    <span
                      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-mono text-[13px] font-[700] tabular-nums ${
                        showCorrect
                          ? 'bg-[var(--success)] text-[var(--ti)]'
                          : showWrong
                            ? 'bg-[var(--error)] text-[var(--ti)]'
                            : 'bg-[var(--bg2)] text-[var(--t2)]'
                      }`}
                      aria-hidden
                    >
                      {i + 1}
                    </span>
                    <span className="flex-1">
                      <span className="block font-english text-[15px] leading-[1.55] text-[var(--t1)]">
                        {opt.text}
                      </span>
                      {showKorean && opt.textKo && (
                        <span className="mt-0.5 block font-body text-[12px] text-[var(--t2)]">
                          {opt.textKo}
                        </span>
                      )}
                    </span>
                    {showCorrect && (
                      <span
                        className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[var(--active)]"
                        aria-label="정답"
                      >
                        <svg viewBox="0 0 24 24" fill="none" className="h-6 w-6">
                          <path
                            d="M3 12.5l5.5 5.5L21 6"
                            stroke="#FFE234"
                            strokeWidth="3"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </span>
                    )}
                    {showWrong && <X size={20} strokeWidth={3} className="text-[var(--error-ink)]" />}
                  </button>
                </li>
              )
            })}
          </ul>
        )}

        {/* 키보드 힌트 */}
        {answerState === 'idle' && (
          <p className="mt-3 text-center font-mono text-[10px] text-[var(--t2)]">
            키보드 {question.type === 'truefalse' ? 'O / X (← →)' : '1 ~ ' + question.options.length}{' '}
            도 사용할 수 있어요.
          </p>
        )}

        {/* 채점 중 — 「아무 일도 안 일어난다」로 보이지 않게 말해 준다. */}
        {answerState === 'grading' && (
          <p className="mt-3 text-center font-mono text-[10px] text-[var(--t2)]" aria-live="polite">
            채점하는 중…
          </p>
        )}

        {/* ── 다음으로 — **넘기는 것은 학습자다.** 자동 전진(1,000ms)을 없앤 자리. ── */}
        {answered && (
          <button
            type="button"
            onClick={onNext}

            className="mt-6 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[var(--r-md)] bg-[var(--ju)] px-6 py-3 font-display text-[15px] font-[700] text-[var(--on-ju)] shadow-[var(--sh-sm)] transition-all duration-[var(--dur-normal)] hover:bg-[var(--ju-ink)] active:translate-y-[1px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ju)] focus-visible:ring-offset-2 disabled:opacity-50"
          >
            {isLast ? '결과 보기' : '다음 문항'}
            <ArrowRight size={15} strokeWidth={2.25} aria-hidden />
          </button>
        )}
        {answered && (
          <p className="mt-2 text-center font-mono text-[10px] text-[var(--t2)]">
            Enter 로도 넘어가요. 근거를 다 읽고 눌러도 괜찮아요.
          </p>
        )}
      </div>
    </>
  )
}

// ══════════════════════════════════════════════════════════════
// Result Screen
// ══════════════════════════════════════════════════════════════
/** 결과 한 줄 — 맞힌 수와 다시 볼 문항만. 이해·기억 향상을 말하지 않는다. */
export function resultFeedback(correct: number, total: number): string {
  if (total <= 0) return '이번 퀴즈에는 채점된 문항이 없어요.'
  if (correct >= total) return `${total}문제 모두 맞혔어요. 이번 퀴즈의 결과예요.`
  if (correct <= 0) return '이번에는 맞힌 문항이 없어요. 아래에서 정답과 근거를 다시 확인해 보세요.'
  return `${total}문제 중 ${correct}문제를 맞혔어요. 아래 ${total - correct}문제의 정답과 근거를 다시 확인해 보세요.`
}

export interface QuizReturnTarget {
  href: string
  label: string
}

/** 점수 기록 상태 문구 — 일어난 것만 말한다(받았다는 응답 ≠ 다시 읽어 확인 · 모름 ≠ 실패 확정). 답 · 풀이는 이 화면에 그대로 있다 */
const SCORE_STATUS_TEXT: Record<ScoreWriteStatus, string> = {
  accepted: '이번 결과를 기록 서버가 받았어요.',
  unconfirmed: '이번 결과가 기록됐는지 확인하지 못했어요. 아래 답과 풀이는 이 화면에서 그대로 볼 수 있어요.',
  signed_out: '로그인하지 않아 이번 결과는 기록하지 않았어요. 아래 답과 풀이는 이 화면에서 볼 수 있어요.',
  owner_changed: '이 퀴즈를 시작한 계정과 지금 계정이 달라 이번 결과는 기록하지 않았어요.',
}

export function ResultScreen({
  totalQ,
  stats,
  questions,
  answers,
  onRetry,
  recommendation,
  returnTo,
  passage,
  scoreStatus = null,
}: {
  totalQ: number
  stats: { correct: number; wrong: number; accuracy: number; avgTimeSec: number }
  questions: QuizQuestion[]
  answers: QuizAnswer[]
  onRetry: () => void
  recommendation?: RecommendedAction
  /** 서버가 확인한 돌아갈 곳(본인 글·같은 장이면 그 글, 도서만이면 도서 입구). 없으면 버튼 없음 */
  returnTo?: QuizReturnTarget
  /** 이 퀴즈의 본문 — 오답 복기에서 근거 문장의 앞뒤 맥락을 보여 준다. 없으면 근거 문장만. */
  passage?: string
  /** 이번 판 점수 적재 결과(없으면 안내 없음) — 받았다는 응답과 모름 · 기록 안 함을 구분해 말한다 */
  scoreStatus?: ScoreWriteStatus | null
}) {
  // ⚠️ **문항이 아니라 답에서 만든다.** 예전에는 틀린 문항의 `question` 과 `sourceSnippet`
  //   만 그리고 **정답도, 내가 고른 것도 안 보여 줬다** — 즉 틀린 문항의 정답을 알 경로가
  //   세션 전체에 하나도 없었다. 채점 결과(`QuizAnswer`)에 둘 다 들어 있으므로 여기서 편다.
  const wrongItems = answers
    .filter((a) => !a.isCorrect)
    .map((a) => ({ answer: a, question: questions.find((q) => q.id === a.questionId) }))
    .filter((x): x is { answer: QuizAnswer; question: QuizQuestion } => x.question !== undefined)

  // 결과 문구 — 이번 퀴즈에서 실제로 일어난 것만 말한다(T-0193 후속).
  //   예전 문구(「깊이 이해하셨네요」「인지적 분투는 기억을 단단하게」)는 한 번의 점수로 이해·장기 기억을 단정했다.
  const encouragement = resultFeedback(stats.correct, totalQ)

  // SVG 점수 링 — strokeDashoffset 애니메이션
  const radius = 70
  const circumference = 2 * Math.PI * radius

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 md:px-6">
      <div className="rounded-[var(--r-2xl)] border border-[var(--bd)] bg-[var(--bg)] p-6 shadow-[var(--sh-md)] md:p-10">
        {/* 헤더 */}
        <header className="text-center">
          <span className="inline-flex items-center gap-2 rounded-full bg-[var(--success-light)] px-3 py-1 font-display text-[11px] font-[600] tracking-[0.04em] text-[var(--success)]">
            <Sparkles size={11} aria-hidden />
            완료
          </span>
          {/* 완료 문구 — 화면의 이름은 SessionFrame 이 낸다. 여기는 그 아래 단계다. */}
          <h2 className="mt-3 font-display text-[26px] font-[800] tracking-tight text-[var(--t1)] md:text-[32px]">
            오늘 잘 마쳤어요
          </h2>
          <p className="mt-2 font-body text-[14px] leading-relaxed text-[var(--t2)]">
            {encouragement}
          </p>
          {scoreStatus && (
            <p role="status" data-score-status={scoreStatus} className="mx-auto mt-3 max-w-md break-keep font-body text-[12px] leading-relaxed text-[var(--t3)]">
              {SCORE_STATUS_TEXT[scoreStatus]}
            </p>
          )}
        </header>

        {/* 점수 링 */}
        <div className="mt-8 flex justify-center">
          <div className="relative">
            <svg width="180" height="180" viewBox="0 0 180 180">
              <circle
                cx="90"
                cy="90"
                r={radius}
                fill="none"
                stroke="var(--bg3)"
                strokeWidth="10"
              />
              <circle
                cx="90"
                cy="90"
                r={radius}
                fill="none"
                stroke="var(--p)"
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={circumference * (1 - stats.accuracy / 100)}
                transform="rotate(-90 90 90)"
                style={{ transition: 'stroke-dashoffset 1s var(--ease-out)' }}
              />
            </svg>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <p className="font-display text-[11px] font-[600] tracking-[0.04em] text-[var(--t2)]">
                정확도
              </p>
              <p className="font-display text-[40px] font-[800] tabular-nums leading-none text-[var(--t1)]">
                {stats.accuracy}%
              </p>
            </div>
          </div>
        </div>

        {/* 통계 3분할 */}
        <div className="mt-8 grid grid-cols-3 gap-3">
          <div className="rounded-[var(--r-md)] bg-[var(--success-light)] p-4 text-center">
            <p className="font-display text-[11px] font-[600] tracking-[0.04em] text-[var(--success)]">
              정답
            </p>
            <p className="mt-1 font-display text-[24px] font-[800] tabular-nums leading-none text-[var(--success)]">
              {stats.correct}
              <span className="ml-1 text-[12px] text-[var(--t2)]">/ {totalQ}</span>
            </p>
          </div>
          <div className="rounded-[var(--r-md)] bg-[var(--error-light)] p-4 text-center">
            <p className="font-display text-[11px] font-[600] tracking-[0.04em] text-[var(--error-ink)]">
              오답
            </p>
            <p className="mt-1 font-display text-[24px] font-[800] tabular-nums leading-none text-[var(--error-ink)]">
              {stats.wrong}
            </p>
          </div>
          <div className="rounded-[var(--r-md)] bg-[var(--bg2)] p-4 text-center">
            <p className="font-display text-[11px] font-[600] tracking-[0.04em] text-[var(--t2)]">
              평균 시간
            </p>
            <p className="mt-1 font-display text-[24px] font-[800] tabular-nums leading-none text-[var(--t1)]">
              {stats.avgTimeSec}
              <span className="ml-1 text-[12px] text-[var(--t2)]">s</span>
            </p>
          </div>
        </div>

        {/* 오답 복습 */}
        {wrongItems.length > 0 && (
          <section className="mt-8" aria-label="오답 복습">
            <header className="mb-3 flex items-center gap-2">
              <RefreshCw size={14} className="text-[var(--active)]" aria-hidden />
              <h2 className="font-display text-[14px] font-[700] text-[var(--t1)]">
                다시 만나봐요
              </h2>
              <span className="font-mono text-[11px] text-[var(--t2)]">{wrongItems.length}문제</span>
            </header>
            <ul className="space-y-2">
              {wrongItems.map(({ answer, question }) => (
                <MissReviewItem key={question.id} question={question} answer={answer} passage={passage} />
              ))}
            </ul>
          </section>
        )}

        {/* §17.3 추천 축 (3곳 중 1곳: 세션 종료 직후) */}
        {recommendation && (
          <div className="mt-8">
            <NextActionCard
              recommendation={recommendation}
              prelude="다음으로 어떤 학습을 해볼까요?"
            />
          </div>
        )}

        {/* CTA */}
        <footer className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <button
            onClick={onRetry}
            className="inline-flex w-full items-center justify-center gap-2 rounded-[var(--r-md)] border-2 border-[var(--bd)] bg-[var(--bg)] px-6 py-3 font-display text-[14px] font-[700] text-[var(--t1)] transition-colors duration-[var(--dur-normal)] hover:border-[var(--p)] hover:bg-[var(--p-light)] sm:w-auto"
          >
            <RefreshCw size={14} aria-hidden />
            다시 풀기
          </button>
          {returnTo && (
            <Link
              href={returnTo.href}
              data-testid="result-return"
              className="inline-flex w-full items-center justify-center gap-2 rounded-[var(--r-md)] bg-[var(--p)] px-6 py-3 font-display text-[14px] font-[700] text-[var(--on-p)] shadow-[var(--sh-sm)] transition-all duration-[var(--dur-normal)] hover:bg-[var(--p-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] sm:w-auto"
            >
              {returnTo.label}
              <ArrowRight size={14} aria-hidden />
            </Link>
          )}
          {/* 이 퀴즈의 오답과 연결된 단어 묶음은 없다 — 목적지를 사실대로 「전체 단어장」 이라 부른다. */}
          <Link
            href="/wordvault"
            data-testid="result-wordvault"
            className="inline-flex w-full items-center justify-center gap-2 rounded-[var(--r-md)] border-2 border-[var(--bd)] bg-[var(--bg)] px-6 py-3 font-display text-[14px] font-[700] text-[var(--t1)] transition-colors duration-[var(--dur-normal)] hover:border-[var(--p)] hover:bg-[var(--p-light)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] sm:w-auto"
          >
            전체 단어장으로
            <ArrowRight size={14} aria-hidden />
          </Link>
        </footer>
      </div>
    </div>
  )
}
