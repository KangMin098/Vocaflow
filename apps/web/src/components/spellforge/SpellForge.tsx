// apps/web/src/components/spellforge/SpellForge.tsx

'use client'

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useStoryAuthGuard, type StoryAuthSource } from '@/components/library/story/use-story-auth-guard'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { X } from 'lucide-react'

import { ConfirmButton } from './ConfirmButton'
import { IMEIndicator } from './IMEIndicator'
import { InputSlots } from './InputSlots'
import { MeaningDisplay } from './MeaningDisplay'
import { MicroPause } from './MicroPause'
import { ModeSelector } from './ModeSelector'
import { ReflectionHint } from './ReflectionHint'
import { bumpRetryEpoch, makeRetry, type RetryEpoch } from './error-retry'
import { missedWordSearchHref } from './vault-search'
import { NO_FIRST_ERRORS, firstErrorFor, firstErrorMaterial, firstErrorOwner, recordFirstError, type FirstErrors } from './first-error'
import { SingleBox } from './SingleBox'

import { useActiveHint } from '@/hooks/useActiveHint'
import { useDelayedFeedback } from '@/hooks/useDelayedFeedback'
import { useIMEDetection } from '@/hooks/useIMEDetection'
import { useSpellForgeSession } from '@/hooks/useSpellForgeSession'
import { useTypingMode } from '@/hooks/useTypingMode'

import { SpellForgeCompletion, type MissKind } from './SpellForgeCompletion'
import { mayRetype, missedRetypeMaterial, type RetypeWord } from './MissedWordRetype'

import { useSessionEscape } from '@/components/layout/session-escape'
import { nativeControlOwnsKey } from '@/lib/ui/learner-keyboard-scope'
import { isFullScreenRoute } from '@/lib/layout/full-screen-routes'
import { useNextAction } from '@/lib/recommend/use-next-action'
import { evaluateInput, generateReflectionMessage } from '@/lib/spellforge/scoring'
import { applyReview, createNewCard } from '@/lib/srs'
import { flushPendingSession } from '@/lib/srs/flush-session'
import { useSrsFlushOnLeave } from '@/hooks/useSrsFlushOnLeave'
import { spellforgeResultToRating } from '@/lib/srs/rating-mapper'
import { cacheCard, getCachedCard, getSrsQueueOwner } from '@/lib/srs/session-storage'
import { pushOwnedResult } from '@/lib/srs/push-owned'
import { cardToUpdatePayload } from '@/lib/srs/supabase-adapter'
import { blankSurface } from '@/lib/text/surface-match'
import type { ContentRef } from '@/lib/content/content-ref'
import type { Phase, SpellForgeWord } from '@/types/spellforge'

/**
 * **예문에서 정답 철자를 가린다.**
 *
 * SpellForge 는 뜻만 보고 철자를 쓰는 L4b(시각생성) 모듈인데, 입력칸 바로 아래에
 * 그 낱말이 든 원문 문장을 통째로 인쇄하고 있었다. 실측 2026-09-05 — 발행 세트
 * `shared_words` **619,958 / 656,031 = 94.5%**, hub 진입 `vocabularies`
 * **1,585 / 1,622 = 97.7%** 가 예문에 정답 철자를 그대로 담고 있다.
 * 저장·렌더·채점이 다 성공하므로 조용하다. 모듈이 사실상 **베껴쓰기**가 된다.
 *
 * ⚠️ `blankSurface` 하나로는 부족하다 — 표면형을 못 찾으면 **문장을 그대로 돌려준다**
 *    (그 폴백이 바로 이 결함이 조용했던 이유다). 그래서 결과를 다시 확인하고, 남아 있으면
 *    글자 그대로 지운다. 가리기는 실패해도 조용하면 안 되는 쪽이다.
 */
export function maskSpelling(sentence: string, word: string): string {
  const w = String(word ?? '').trim()
  if (!sentence || w.length < 2) return sentence
  let out = blankSurface(sentence, w)
  if (!out.toLowerCase().includes(w.toLowerCase())) return out
  // 규칙이 놓친 자리 — 대소문자 무시 전역 치환으로 확실히 지운다
  const esc = w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  out = out.replace(new RegExp(esc, 'gi'), '___')
  return out
}

interface SpellForgeProps {
  textId: string
  textTitle: string
  words: SpellForgeWord[]
  /** 닫기/완료 시 복귀 경로 — 페이지가 ?from/스코프로 계산 (textId 는 세션 키라 링크에 부적합). */
  backHref: string
  /**
   * 무엇으로 학습했나 — 완주 기록의 콘텐츠 귀속. 페이지가 스코프에서 계산해 주입.
   * (props 의 `textId` 는 'vocab'|'script'|'all' 같은 세션 키라 콘텐츠 식별에 쓸 수 없다.)
   */
  content?: ContentRef
  /**
   * 이 연습의 주인 — 서버가 단어를 읽은 사용자(로그인 없음 = null). 주면 정답 · 건너뛰기 · 확인 · 키보드 · 발음을 **실행 시점**에
   * 그 사람으로 긍정 확인될 때만 하고(화면 경계 GameViewerGate 가 내린 뒤 남은 옛 콜백 · 예약 발화도 막는다), 완주 점수에 싣는다.
   * 없으면 기존 동작.
   */
  viewerId?: string | null
  /** 시험 · 하네스 주입(없으면 StoryAuthSourceContext → 실제 브라우저 세션) */
  authSource?: StoryAuthSource
  /** 완료 시 며칠째 연속인지 — 서버 계산(lib/learner/streak-after). 모르면 null · 없으면 배지 없음 */
  streakAfter?: number | null
}

const SUCCESS_MESSAGES = [
  { icon: '✨', message: '완벽해요!' },
  { icon: '🎯', message: '정확하게 맞췄어요.' },
  { icon: '🌱', message: '손가락이 단어를 기억하고 있어요.' },
  { icon: '💫', message: '한 단어가 마음에 새겨졌어요.' },
  { icon: '🏆', message: '스펠링 마스터.' },
]

const useLifetimeEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect

export function SpellForge({ textId, textTitle, words, backHref, content, viewerId, authSource, streakAfter = null }: SpellForgeProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  // ── 연습 주인 결속 ── 전역 대기열 주인은 계정 전환을 따라간다. 옛 A 화면의 새 평가가 B 전환 뒤 들어오면 B 의 큐가 되므로,
  //   지금 같은 사람으로 확인됐고 대기열 주인이 다른 사람이 아닐 때만 평가 · 발음을 한다(주인 미상 = 보류 항목, T-0172).
  const { guard, status: authStatus } = useStoryAuthGuard(viewerId ?? null, authSource)
  const guardRef = useRef(guard)
  guardRef.current = guard
  const ownsSession = useCallback(() => {
    if (viewerId === undefined) return true
    if (guardRef.current.status !== 'same') return false
    const q = getSrsQueueOwner()
    return q === null || q === viewerId
  }, [viewerId])
  // 이 연습이 시작해 아직 끝나지 않은 발화 — 바뀜 · 확인 중 · 언마운트 때 그것만 멈춘다(전역 cancel 은 자기 발화가 있을 때만)
  const ownUtteranceRef = useRef(0)
  const cancelOwnSpeech = useCallback(() => {
    if (ownUtteranceRef.current === 0 || typeof window === 'undefined' || !('speechSynthesis' in window)) return
    ownUtteranceRef.current = 0
    window.speechSynthesis.cancel()
  }, [])
  useEffect(() => {
    if (viewerId !== undefined && authStatus !== 'same') cancelOwnSpeech()
  }, [viewerId, authStatus, cancelOwnSpeech])
  useEffect(() => () => cancelOwnSpeech(), [cancelOwnSpeech])
  // 세션 틀(SessionFrame)이 위에 있으면 나가기는 틀이 맡는다 — 아래 닫기 단추 주석 참조
  const inSessionFrame = isFullScreenRoute(usePathname())

  // Hooks
  const { mode, setMode } = useTypingMode()
  const { imeStatus, checkInput } = useIMEDetection()
  const { result, confirm, reset: resetFeedback } = useDelayedFeedback()
  const { isHintActive, hintCount, triggerHint, resetHints } = useActiveHint(() => {
    setUserInput('')
    if (inputRef.current) inputRef.current.value = ''
  })
  const { session, currentWord, recordRating, nextWord, skipWord, isComplete } =
    useSpellForgeSession({ textId, words })

  // Local state
  const [userInput, setUserInput] = useState('')
  const [phase, setPhase] = useState<Phase>('typing')
  const [isAudioPlaying, setIsAudioPlaying] = useState(false)
  const [showLength, setShowLength] = useState(false)
  const [pauseInfo, setPauseInfo] = useState<{ icon: string; message: string } | null>(null)
  const [reflectionMsg, setReflectionMsg] = useState('')
  const [showCompletion, setShowCompletion] = useState(false)
  /** 이 판에서 놓친 낱말 — 완료 화면 복기용. 화면 상태일 뿐 기록·평가에 쓰지 않는다. */
  const [missed, setMissed] = useState<Record<string, MissKind>>({})
  const markMissed = useCallback((id: string, kind: MissKind) => {
    setMissed((prev) => (prev[id] === 'skipped' || prev[id] === kind ? prev : { ...prev, [id]: kind }))
  }, [])
  // 오답 뒤 「다시 입력하기」 — 세대가 바뀌면(단어 · 모드 · 계정 · 언마운트) 보관된 재시도는 아무것도 하지 않는다
  const retryEpochRef = useRef<RetryEpoch>({ current: 0 })
  // 이 오답 한 번에 묶인 재시도 — 단추의 onClick 이 곧 그 인스턴스라, 옛 단어의 보관된 onClick 은 새 단어의 재시도를 부르지 못한다
  const [retryAction, setRetryAction] = useState<(() => boolean) | null>(null)
  // T-0238 이번 판에서 처음 틀리게 제출한 철자 — 판 주인(본인 · 자료 · 판 시작) · 낱말 id + 철자에 묶인 화면 메모리
  const [firstErrors, setFirstErrors] = useState<FirstErrors>(NO_FIRST_ERRORS)
  // Feedback can be cleared for retry; the current word still had submitted errors.
  // Keep the largest observed character-error count, rather than counting retries.
  const submittedErrorsRef = useRef(0)
  // 판 결속 — 본인 · 자료 id · 판 시작 · 지금 props 의 자료 · 낱말(id + 철자). 같은 인스턴스에서 props 가 바뀌면 키가 달라져 즉시 숨고(렌더) 비운다(effect)
  const firstErrorKey = firstErrorOwner(viewerId, textId, session.startedAt.getTime(), firstErrorMaterial(content, words))
  // Recap never teaches a stale session word after parent material/actor replacement.
  // This is a child capability, not a key/remount of the score-recording completion.
  const recapMaterial = missedRetypeMaterial(textId, content, words)
  const recapOrigin = useRef({ viewerId, material: missedRetypeMaterial(session.textId, content, session.words) })
  const recapActive = useRef(true)
  useLifetimeEffect(() => { recapActive.current = true; return () => { recapActive.current = false } }, [])
  const recapKey = JSON.stringify([firstErrorKey, recapMaterial, viewerId === undefined ? 'legacy' : authStatus])
  const recapAvailable = viewerId !== null && (viewerId === undefined || authStatus === 'same') && ownsSession()
    && recapOrigin.current.viewerId === viewerId && recapOrigin.current.material === recapMaterial
  const recapLive = useRef({ key: recapKey, available: recapAvailable, words, sessionWords: session.words, ownsSession })
  recapLive.current = { key: recapKey, available: recapAvailable, words, sessionWords: session.words, ownsSession }
  const canRetype = useCallback((key: string, word: RetypeWord) => {
    const live = recapLive.current
    return mayRetype(live, key, word, recapActive.current)
  }, [])
  useEffect(() => {
    // A new owner/material/session clears grading evidence; a same-owner auth recheck does not.
    submittedErrorsRef.current = 0
    setFirstErrors((prev) => (prev.owner === '' || prev.owner === firstErrorKey ? prev : NO_FIRST_ERRORS))
  }, [firstErrorKey])
  useEffect(() => {
    bumpRetryEpoch(retryEpochRef.current)
    setRetryAction(null)
    setFirstErrors(NO_FIRST_ERRORS)
  }, [viewerId, authStatus])
  useEffect(() => {
    const epoch = retryEpochRef.current
    return () => bumpRetryEpoch(epoch)
  }, [])

  // §17.3 추천 축 (3곳 중 1곳: 세션 종료 직후) — 실 사용자 상태 기반 (decide P1~P4)
  const recommendation = useNextAction()

  // body class for studying mode
  useEffect(() => {
    document.body.classList.add('studying')
    return () => document.body.classList.remove('studying')
  }, [])

  // 완주하지 않고 떠나도 평가가 남는다(✕ · Esc · 뒤로가기 · 탭 닫기) — 서버가 멱등하다.
  useSrsFlushOnLeave()

  // 세션 종료 시 SRS 큐 → DB flush (멱등 가드, 1회).
  const flushedRef = useRef(false)
  useEffect(() => {
    if (showCompletion && !flushedRef.current) {
      flushedRef.current = true
      void flushPendingSession()
    }
  }, [showCompletion])

  // 모드 변경 시 reset
  useEffect(() => {
    bumpRetryEpoch(retryEpochRef.current)
    setRetryAction(null)
    setUserInput('')
    if (inputRef.current) inputRef.current.value = ''
    resetFeedback()
    resetHints()
    setPhase('typing')
    setReflectionMsg('')
    inputRef.current?.focus()
  }, [mode, resetFeedback, resetHints])

  // 단어 변경 시 reset
  useEffect(() => {
    bumpRetryEpoch(retryEpochRef.current)
    setRetryAction(null)
    setUserInput('')
    if (inputRef.current) inputRef.current.value = ''
    resetFeedback()
    resetHints()
    setPhase('typing')
    setReflectionMsg('')
    submittedErrorsRef.current = 0
  }, [currentWord?.id, resetFeedback, resetHints])

  // Realtime 정답은 입력 콜백이 부른다 — 그 콜백은 힌트 수 · 오답 근거가 바뀌어도 다시 만들어지지 않아,
  //   직접 잡으면 옛 handleSuccess(힌트 0)로 평가했다(힌트를 쓰고도 Easy). 늘 이번 렌더의 정답 처리를 부른다.
  const handleSuccessRef = useRef<() => void>(() => {})

  /**
   * 입력 변경
   */
  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const sanitized = checkInput(e.target.value)
      e.target.value = sanitized

      const value = sanitized.toLowerCase()
      setUserInput(value)

      // Realtime 모드 — 즉시 평가
      if (mode === 'realtime' && currentWord && value === currentWord.text.toLowerCase()) {
        handleSuccessRef.current()
      }
    },
    [mode, currentWord, checkInput]
  )

  /**
   * 정답 처리
   */
  // 같은 단어의 연속 제출 · 정답 직후 건너뛰기는 렌더 전에도 하나의 최종 평가만 만든다.
  // 기록 전에 소비하며, 저장 결과가 불명확해도 자동으로 다시 평가하지 않는다.
  const settledIndexRef = useRef(-1)
  const handleSuccess = useCallback(() => {
    if (!currentWord || !ownsSession() || settledIndexRef.current >= session.currentIdx) return
    settledIndexRef.current = session.currentIdx

    setPhase('success')

    // 발음 자동 재생
    setTimeout(() => playWordAudio(currentWord.text), 200)

    // §17 [4] 기억 축 — FSRS applyReview (L4b 시각 생성)
    // sessionStorage 캐시 사용 — DB 연동 시 vocabularies 조회로 교체
    const errorsCount = Math.max(submittedErrorsRef.current, result?.errorPositions.length ?? 0)
    const existingCard = getCachedCard(currentWord.id) ?? createNewCard(currentWord.id)
    const reviewResult = applyReview({
      card: existingCard,
      rating: spellforgeResultToRating({
        finalCorrect: true,
        hintsUsed: hintCount,
        errors: errorsCount,
      }),
      reviewedAt: new Date(),
      module: 'spellforge',
    })
    cacheCard(reviewResult.card)
    pushOwnedResult({
      cardId: reviewResult.card.id,
      word: currentWord.text,
      cardUpdate: cardToUpdatePayload(reviewResult.card),
      rating: reviewResult.log.rating,
      reviewedAt: reviewResult.log.reviewedAt.toISOString(),
      module: 'spellforge',
    }, viewerId, () => guardRef.current.status === 'same')

    // Rating 기록 (UI 통계용 — 그대로 유지)
    recordRating({
      wordId: currentWord.id,
      attempts: 1,
      errors: errorsCount,
      hintsUsed: hintCount,
      finalCorrect: true,
      timeSpentMs: Date.now() - session.startedAt.getTime(),
    })

    // Micro-pause
    setTimeout(() => {
      const msg = SUCCESS_MESSAGES[Math.floor(Math.random() * SUCCESS_MESSAGES.length)]
      setPauseInfo(msg)
      setPhase('paused')
    }, 800)
  }, [currentWord, hintCount, recordRating, result?.errorPositions.length, session.startedAt, session.currentIdx, ownsSession])
  handleSuccessRef.current = handleSuccess

  /**
   * 오답 처리 + Reflection
   */
  const handleError = useCallback(
    (evalResult: ReturnType<typeof evaluateInput>, submitted: string) => {
      setPhase('error')
      if (currentWord) markMissed(currentWord.id, 'retried')
      // 처음 틀리게 제출한 값 하나만(이후 오답 · 재시도 · 정답은 덮지 않는다) — 주인이 아니면 넣지 않는다
      if (currentWord && ownsSession()) {
        submittedErrorsRef.current = Math.max(submittedErrorsRef.current, evalResult.errorPositions.length)
        const word = currentWord
        setFirstErrors((prev) => recordFirstError(prev, firstErrorKey, word, submitted))
      }
      setReflectionMsg(generateReflectionMessage(evalResult))

      // 입력 · 안내는 학습자가 「다시 입력하기」를 누르거나 직접 고칠 때까지 남긴다(예전 3초 자동 삭제는 고쳐 쓰던 입력까지 지웠다).
      //   재시도는 화면만 정리한다 — 평가 · 대기열 · 기록을 만들지 않는다.
      const retry = makeRetry(retryEpochRef.current, ownsSession, () => {
        setUserInput('')
        if (inputRef.current) inputRef.current.value = ''
        resetFeedback()
        setReflectionMsg('')
        setPhase('typing')
        inputRef.current?.focus()
      })
      setRetryAction(() => retry)
    },
    [resetFeedback, ownsSession, currentWord, markMissed, firstErrorKey]
  )

  /**
   * Confirm Answer (Delayed/Blind 모드)
   */
  const handleConfirm = useCallback(() => {
    if (!currentWord || userInput.length === 0 || !ownsSession()) return
    // 정답 처리 뒤(success → paused)에는 다시 확인하지 않는다 — 멈춤 화면의 Enter(MicroPause 의 「다음으로」)를
    //   이 문서 전역 Enter 처리도 함께 받아 **같은 단어의 정답을 한 번 더** 기록했다(평가 대기열 2건 · 2026-10-28 실측).
    if (phase === 'success' || phase === 'paused') return
    if (mode === 'realtime') return

    const evalResult = confirm(userInput, currentWord.text)

    if (evalResult.correct) {
      handleSuccess()
    } else {
      handleError(evalResult, userInput)
    }
  }, [currentWord, userInput, mode, confirm, handleSuccess, handleError, ownsSession, phase])

  /**
   * Pause → 다음 단어
   * 마지막 단어(isComplete) 처리 직후엔 nextWord 호출 대신 완료 화면으로 전환
   */
  // 같은 피드백에서 연속으로 누른 다음 키도 한 번만 소비한다 — 미평가 단어를 건너뛰지 않는다.
  const advancedIndexRef = useRef(-1)
  const handlePauseSkip = useCallback(() => {
    if (!ownsSession() || phase !== 'paused' || advancedIndexRef.current >= session.currentIdx) return
    advancedIndexRef.current = session.currentIdx
    setPauseInfo(null)
    setPhase('typing')
    if (isComplete) {
      setShowCompletion(true)
      return
    }
    nextWord()
    setTimeout(() => inputRef.current?.focus(), 100)
  }, [isComplete, nextWord, ownsSession, phase, session.currentIdx])

  /**
   * 발음 재생
   */
  const playWordAudio = useCallback(
    (word: string) => {
      if (isAudioPlaying || typeof window === 'undefined') return
      if (!('speechSynthesis' in window)) return
      // 예약된 발음(정답 200ms 뒤)도 이 시점에 다시 본다 — 그 사이 계정이 바뀌었으면 읽지 않는다
      if (!ownsSession()) return

      setIsAudioPlaying(true)
      const utterance = new SpeechSynthesisUtterance(word)
      utterance.lang = 'en-US'
      utterance.rate = 0.85
      ownUtteranceRef.current += 1
      utterance.onend = () => {
        ownUtteranceRef.current = Math.max(0, ownUtteranceRef.current - 1)
        setIsAudioPlaying(false)
      }
      window.speechSynthesis.speak(utterance)
    },
    [isAudioPlaying, ownsSession]
  )

  /**
   * 단어 건너뛰기
   */
  const handleSkip = useCallback(() => {
    if (!currentWord || !ownsSession() || settledIndexRef.current >= session.currentIdx) return
    if (window.confirm('이 단어를 건너뛸까요? 다음에 다시 만나게 됩니다.')) {
      settledIndexRef.current = session.currentIdx
      // §17 [4] 기억 축 — FSRS applyReview (오답 처리, Again rating)
      markMissed(currentWord.id, 'skipped')
      const existingCard = getCachedCard(currentWord.id) ?? createNewCard(currentWord.id)
      const reviewResult = applyReview({
        card: existingCard,
        rating: spellforgeResultToRating({
          finalCorrect: false,
          hintsUsed: hintCount,
          errors: 0,
        }),
        reviewedAt: new Date(),
        module: 'spellforge',
      })
      cacheCard(reviewResult.card)
      pushOwnedResult({
        cardId: reviewResult.card.id,
        word: currentWord.text,
        cardUpdate: cardToUpdatePayload(reviewResult.card),
        rating: reviewResult.log.rating,
        reviewedAt: reviewResult.log.reviewedAt.toISOString(),
        module: 'spellforge',
      }, viewerId, () => guardRef.current.status === 'same')

      recordRating({
        wordId: currentWord.id,
        attempts: 0,
        errors: 0,
        hintsUsed: hintCount,
        finalCorrect: false,
        timeSpentMs: 0,
      })
      if (isComplete) {
        setShowCompletion(true)
        return
      }
      skipWord()
    }
  }, [currentWord, hintCount, recordRating, skipWord, ownsSession, markMissed, isComplete, session.currentIdx])

  // Esc = 건너뛰기 — 화면이 그렇게 광고한다. 셸도 같은 키로 세션을 닫고 있어서,
  // 예전에는 한 번의 Esc 가 단어를 건너뛰는 **동시에** 세션 밖으로 내보냈다(v08.7 [B1]).
  // 건너뛸 단어가 없을 때(완료 화면)만 셸에 돌려준다 — 셸 X 는 언제나 그대로 출구다.
  useSessionEscape(() => {
    if (showCompletion || !currentWord) return false
    handleSkip()
    return true
  })

  /**
   * Keyboard
   */
  useEffect(() => {
    // 완료 화면에서는 게임 단축키를 걸지 않는다 — 마지막 단어·입력이 상태에 남아 있어, 「철자 확인」·「전체 단어장으로」의
    //   Enter 가 preventDefault 된 채 handleConfirm 으로 가서 마지막 단어를 **다시 채점**했다(srs_pending 3→4 · 링크 click 없음,
    //   2026-10-28 Codex 반례). 버튼·링크의 Enter/Space 는 브라우저 기본 동작에 맡긴다.
    if (showCompletion) return
    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement
      const isTextInput = target.tagName === 'TEXTAREA'
      if (isTextInput) return
      if (!ownsSession()) return

      // Tab — 힌트. **다만 Tab 은 이 앱에서 유일한 이동 수단이기도 하다.**
      //
      // ⚠️ 실측 2026-08-23: 이 핸들러가 `document` 전역에서 Tab 을 삼키고 있어
      //    `/spellforge/play` 에서는 **Tab 을 40번 눌러도 포커스가 한 번도 안 움직였다.**
      //    마우스를 못 쓰는 학습자는 나가기·모드 선택 어디에도 닿지 못한다 —
      //    키보드 함정이다(WCAG 2.1.2 "No Keyboard Trap").
      //
      // 단축키는 살리되 **빠져나갈 길을 남긴다**:
      //   · 타이핑 칸에 있을 때의 Tab 만 힌트다 (게임의 의도는 그대로)
      //   · Shift+Tab 은 언제나 이동 — 이것이 함정에서 나가는 문이다
      //   · 타이핑 칸 밖의 Tab 은 평범한 이동
      if (e.key === 'Tab') {
        if (e.shiftKey) return
        if (target !== inputRef.current) return
        // 오답 안내 중에는 Tab 이 「다시 입력하기」로 가는 길이다 — 힌트로 삼키지 않는다
        if (phase === 'error') return
        e.preventDefault()
        triggerHint()
        playWordAudio(currentWord?.text ?? '')
        return
      }

      // Enter — Confirm
      if (e.key === 'Enter' && !e.shiftKey) {
        // 「다시 입력하기」 단추의 Enter 는 단추 자신의 일이다 — 같은 오답을 다시 확인하지 않는다
        if (target.closest?.('[data-sf-retry]')) return
        // 타이핑 칸 밖의 기본 조작부(모드 · 발음 · 확인 단추 · 링크)의 Enter 도 그 조작의 일이다 — 채점하지 않고 브라우저에 맡긴다(T-0261)
        if (target !== inputRef.current && nativeControlOwnsKey(target)) return
        e.preventDefault()
        if (mode === 'delayed' || mode === 'blind') {
          handleConfirm()
        }
        return
      }

    }

    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [mode, currentWord, triggerHint, handleConfirm, handleSkip, playWordAudio, ownsSession, phase, showCompletion])

  // 자동 포커스
  useEffect(() => {
    inputRef.current?.focus()
    const onFocus = () => inputRef.current?.focus()
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [])

  if (!currentWord) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="font-body text-[var(--t2)]">학습할 단어가 없어요.</p>
      </div>
    )
  }

  if (showCompletion) {
    return (
      <SpellForgeCompletion
        totalWords={session.words.length}
        correctCount={session.totalCorrect}
        startedAt={session.startedAt}
        backHref={backHref}
        content={content}
        recommendation={recommendation}
        viewerId={viewerId}
        streakAfter={streakAfter}
        retypeSession={{ key: recapKey, available: recapAvailable, canRetype }}
        missedWords={session.words
          .filter((w) => missed[w.id])
          .map((w) => ({
            word: w,
            kind: missed[w.id],
            // 긍정 확인(same)된 본인 화면에서만 — checking · changed 에서는 개인 입력을 넘기지 않는다
            firstError:
              viewerId === undefined || authStatus === 'same'
                ? firstErrorFor(firstErrors, firstErrorKey, w)
                : null,
            // T-0265 — 본인 확인(viewerId + same)일 때만 내 단어장 검색 경로(펼친 뒤에만 그려진다)
            vaultSearchHref: missedWordSearchHref(w.text, { viewerId, status: authStatus }),
          }))}
      />
    )
  }

  // 정확도 계산
  const sessionAccuracy =
    session.totalAttempts > 0
      ? Math.round((session.totalCorrect / session.totalAttempts) * 100)
      : 100

  return (
    <div className="flex min-h-screen flex-col bg-[var(--reading-bg)]">
      {/* IME Indicator (좌상단 fixed) */}
      <div className="fixed left-[260px] top-4 z-[55]">
        <IMEIndicator status={imeStatus} />
      </div>

      {/* 닫기 — 학습하던 스크립트로 복귀 (우상단 fixed).
          전체화면 세션(/spellforge/play)에서는 세션 틀이 같은 자리에 「세션 닫기」를 둔다 — 둘이 겹쳐 닫기가 두 개였다
          (2026-10-18 session-audit: x1376 · x1380). 읽기 화면 안(?mode=spellforge)에서 열 때만 이 단추를 그린다. */}
      {!inSessionFrame && <Link
        href={backHref}
        aria-label="스펠 닫기 — 스크립트로 돌아가기"
        title="스크립트로 돌아가기"
        /* 36×36 이었다 — 44px 미만 탭 대상이었다(CLAUDE.md 절대 금지 · 실측 390px). 세션에서 빠져나가는 유일한 버튼이라 특히 크게. */
        className="fixed right-4 top-4 z-[55] inline-flex h-11 w-11 items-center justify-center rounded-[var(--r-md)] text-[var(--t2)] transition-colors hover:bg-[var(--error-light)] hover:text-[var(--error-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]"
      >
        <X size={18} strokeWidth={2} aria-hidden />
      </Link>}

      {/* Word Stage */}
      <section className="flex flex-1 flex-col items-center justify-center px-8 py-8">
        <div className="flex w-full max-w-[720px] flex-col items-center">
          <MeaningDisplay
            meaning={currentWord.meaning}
            pos={currentWord.pos || 'Word'}
            pronunciation={currentWord.pronunciation}
            source={`${textTitle} · Chapter 1`}
            onPlayAudio={() => playWordAudio(currentWord.text)}
            isPlaying={isAudioPlaying}
          />

          <ModeSelector mode={mode} onChange={setMode} />

          {/* Input Area */}
          <div
            className="relative mb-4 flex w-full flex-col items-center"
            onClick={() => inputRef.current?.focus()}
          >
            {/* Hidden Input */}
            <input
              ref={inputRef}
              type="text"
              value={userInput}
              onChange={handleInputChange}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              className="absolute inset-0 h-full w-full cursor-text border-none bg-transparent text-[16px] opacity-0 outline-none"
              style={{ caretColor: 'transparent' }}
              aria-label="단어 입력"
            />

            {/* Slots or Single Box */}
            {(mode === 'realtime' || mode === 'delayed') && (
              <InputSlots
                target={currentWord.text}
                input={userInput}
                mode={mode}
                isHintActive={isHintActive}
                isSuccess={phase === 'success'}
              />
            )}

            {mode === 'blind' && (
              <SingleBox
                input={userInput}
                showLength={showLength}
                targetLength={currentWord.text.length}
                isSuccess={phase === 'success'}
                isError={phase === 'error'}
                revealValue={
                  phase === 'success' ? currentWord.text : phase === 'error' ? userInput : undefined
                }
              />
            )}
          </div>

          {/* Confirm Button */}
          <ConfirmButton
            visible={mode === 'delayed' || mode === 'blind'}
            disabled={userInput.length === 0 || phase === 'success'}
            onClick={handleConfirm}
          />

          {/* Reflection */}
          <ReflectionHint
            visible={phase === 'error' && reflectionMsg.length > 0}
            message={reflectionMsg}
            onRetry={retryAction ? () => void retryAction() : undefined}
          />

          {/* Example — 타이핑 중에는 정답 철자를 가린다 (maskSpelling 주석 참조) */}
          {currentWord.exampleSentence && (
            <div className="relative mt-6 w-full rounded-r-[var(--r-md)] border-l-[3px] border-[var(--p)] bg-gradient-to-br from-[var(--p-light)] to-[var(--bg2)] px-5 py-4 font-english text-[15px] italic leading-relaxed text-[var(--t1)]">
              {phase === 'success'
                ? currentWord.exampleSentence
                : maskSpelling(currentWord.exampleSentence, currentWord.text)}
              <span className="mt-2 block font-body text-[11px] not-italic text-[var(--t2)]">
                — {textTitle}
              </span>
            </div>
          )}

          {/* Feedback Strip */}
          <div className="mt-4 flex w-full items-center justify-center gap-5 py-2 font-mono text-[11px] text-[var(--t2)] opacity-40 transition-opacity duration-[var(--dur-normal)] hover:opacity-100">
            <div className="flex items-center gap-2">
              <span className="font-display text-[11px] font-[600] tracking-[0.04em]">
                정확도
              </span>
              <strong className="font-[700] text-[var(--t1)]">{sessionAccuracy}%</strong>
            </div>
            <span className="h-3 w-px bg-[var(--bd)]" />
            <div className="flex items-center gap-2">
              <span className="font-display text-[11px] font-[600] tracking-[0.04em]">
                힌트
              </span>
              <strong className="font-[700] text-[var(--t1)]">{hintCount}</strong>
            </div>
            <span className="h-3 w-px bg-[var(--bd)]" />
            <div className="flex items-center gap-2">
              <span className="font-display text-[11px] font-[600] tracking-[0.04em]">
                진행
              </span>
              <strong className="font-[700] text-[var(--t1)]">
                {session.currentIdx + 1} / {session.words.length}
              </strong>
            </div>
          </div>
        </div>

        {/* Hint Bar */}
        {/* ⚠️ 390px 실측(2026-09-16): 이 줄이 안 넘치려 하면서 **버튼 안의 글자를 세로로 세웠다**
            ('힌트 (잠깐 보기)' 22×90px). 한 줄에 다 안 들어가면 **줄을 바꾸는 것**이 맞다 —
            버튼 폭을 줄여 글자를 쪼개는 것이 아니라. `flex-wrap` + 각 버튼 `whitespace-nowrap`. */}
        <div className="mt-3 flex w-full max-w-[720px] flex-wrap items-center justify-center gap-2 rounded-[var(--r-lg)] border border-[var(--bd)] bg-[var(--bg)] px-4 py-4 sm:px-6">
          <button
            onClick={triggerHint}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 whitespace-nowrap rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg2)] px-4 py-2 font-display text-[12px] font-[600] text-[var(--t2)] transition-[background-color,border-color,color] duration-[var(--dur-fast)] hover:border-[var(--ju)] hover:bg-[var(--bg)] hover:text-[var(--t1)]"
          >
            <kbd className="rounded border border-[var(--bd)] bg-[var(--bg)] px-1 py-1 font-mono text-[9px] font-[700] text-[var(--t2)]">
              Tab
            </kbd>
            <span>힌트 (잠깐 보기)</span>
          </button>

          {/*
            Tab 이 힌트라 **여기서 나가는 방법을 화면이 말해야 한다.**
            WCAG 2.1.2 는 표준 키가 아닌 방법으로 빠져나가야 한다면 그 방법을 **알리라**고 한다 —
            알리지 않으면 길이 있어도 없는 것과 같다(실측 2026-08-23: 키보드 축이 이걸 잡았다).
          */}
          <span className="whitespace-nowrap font-body text-[11px] text-[var(--t3)]">
            <kbd className="rounded border border-[var(--bd)] bg-[var(--bg)] px-1 py-1 font-mono text-[9px] font-[700] text-[var(--t2)]">
              Shift+Tab
            </kbd>{' '}
            으로 나가기
          </span>

          {mode === 'blind' && (
            <button
              onClick={() => setShowLength((s) => !s)}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 whitespace-nowrap rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg2)] px-4 py-2 font-display text-[11px] font-[600] text-[var(--t2)] transition-[background-color,border-color,color] duration-[var(--dur-fast)] hover:border-[var(--ju)] hover:bg-[var(--bg)] hover:text-[var(--t1)]"
            >
              {showLength ? '글자 수 가리기' : '글자 수 보기'}
            </button>
          )}

          <button
            onClick={handleSkip}
            // `whitespace-nowrap` — '건너뛰기'가 세로로 서 있었다(실측 2026-09-16: 15×72px).
            // hover 의 `-translate-y` 도 걷었다 — 판면에서 요소는 뜨지 않는다(v07 §3-6).
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 whitespace-nowrap rounded-[var(--r-md)] border border-dashed border-[var(--bd)] bg-[var(--bg2)] px-4 py-2 font-display text-[12px] font-[600] text-[var(--t2)] transition-[background-color,border-color,color] duration-[var(--dur-fast)] hover:border-solid hover:border-[var(--t3)] hover:bg-[var(--bg)] hover:text-[var(--t1)]"
          >
            <kbd className="rounded border border-[var(--bd)] bg-[var(--bg)] px-1 py-1 font-mono text-[9px] font-[700] text-[var(--t2)]">
              Esc
            </kbd>
            <span>건너뛰기</span>
          </button>
        </div>
      </section>

      {/* Micro-Pause */}
      {pauseInfo && (
        <MicroPause
          visible={phase === 'paused'}
          icon={pauseInfo.icon}
          message={pauseInfo.message}
          currentIdx={session.currentIdx}
          totalCount={session.words.length}
          accuracy={sessionAccuracy}
          onSkip={handlePauseSkip}
        />
      )}
    </div>
  )
}
