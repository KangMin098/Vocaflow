// apps/web/src/components/flashcard/FlashcardSession.tsx

'use client'

import { useEffect, useLayoutEffect, useRef, useState } from 'react'

import { useFlashcardSession } from '@/hooks/useFlashcardSession'
import { useNextAction } from '@/lib/recommend/use-next-action'
import { useSrsFlushOnLeave } from '@/hooks/useSrsFlushOnLeave'
import { useSpeechSynthesis } from '@/hooks/useSpeechSynthesis'
import { flushPendingSession, flushScopedPending } from '@/lib/srs/flush-session'
import type { ScopedFlushOutcome } from '@/lib/srs/flush-types'
import { Rating, applyReview, type RatingValue } from '@/lib/srs'
import { pushOwnedResult } from '@/lib/srs/push-owned'
import { getPendingResults, getSrsQueueOwner, hasPendingResult, pendingKey } from '@/lib/srs/session-storage'
import { cardToUpdatePayload } from '@/lib/srs/supabase-adapter'
import { learnerModalOwnsKeyboard } from '@/lib/ui/learner-keyboard-scope'
import type { FlashcardWord, PauseMessage, SRSRating } from '@/types/flashcard'

import { Card } from './Card'
import { summarizeNextReviews, type RatedReview } from '@/lib/flashcard/next-review-summary'
import { CompletionState, type FlashcardSaveState } from './CompletionState'
import { FirstJudge } from './FirstJudge'
import type { ContentRef } from '@/lib/content/content-ref'
import { HonestyHint } from './HonestyHint'
import { MicroPause } from './MicroPause'
import { SessionProgressRail, SessionRatingsRail } from './SessionRail'
import { RecallPhase } from './RecallPhase'
import { SRSBar } from './SRSBar'

// CLAUDE.md §17.4 — FSRS 4단계 1:1 매핑
const SRS_RATING_TO_FSRS: Record<SRSRating, RatingValue> = {
  again: Rating.Again, // 1
  hard: Rating.Hard, // 2
  good: Rating.Good, // 3
  easy: Rating.Easy, // 4
}

const RECALL_DURATION_MS = 3000
const HINT_DELAY_MS = 1500
const SWIPE_DURATION_MS = 300
const MICRO_PAUSE_MS = 700
const useLifetimeEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect

/**
 * 새 평가가 붙는 대기열 주인 — pushOwnedResult 와 같은 규칙(lib/srs/push-owned).
 *   viewerId 없음(미지정 · 로그인 없이 한 판) → 전역 주인 그대로(예전 동작)
 *   전역 주인 미정 · 또는 viewerId 와 같음      → viewerId
 *   전역 주인이 다른 사람                       → null(넣지 않는다)
 */
export function flashcardQueueOwner(queueOwner: string | null, viewerId: string | null | undefined): string | null {
  if (viewerId === undefined || viewerId === null) return queueOwner
  if (queueOwner === null || queueOwner === viewerId) return viewerId
  return null
}

const PAUSE_MESSAGES: PauseMessage[] = [
  { icon: '🌱', text: '잘하고 있어요. 계속해요.' },
  { icon: '✨', text: '한 단어, 한 단어 차분히.' },
  { icon: '💫', text: '천천히 깊이 만나요.' },
  { icon: '🌿', text: '편안한 마음으로 다음 단어를.' },
]

interface FlashcardSessionProps {
  initialWords: FlashcardWord[]
  /** 세션 종료 시 복귀 경로 — 페이지가 ?from/스코프로 계산해 주입 (기본 hub). */
  backHref?: string
  /** 무엇으로 학습했나 — 완주 기록의 콘텐츠 귀속. 페이지가 스코프에서 계산해 주입. */
  content?: ContentRef
  /** 이 세션의 주인(서버 getUser · 로그인 없음 = null) — 완료 화면의 scores 적재 경계(expectedUserId). 화면 경계는 FlashcardViewerGate. */
  viewerId?: string | null
  /** 완료 화면의 연속 학습일(서버 계산) — 모르면 null */
  streakAfter?: number | null
}

export function FlashcardSession({
  initialWords,
  backHref = '/flashcard',
  content,
  viewerId,
  streakAfter = null,
}: FlashcardSessionProps) {
  // 뜻 · 예문 · 출처가 바뀌면 옛 큐와 완료 통계를 새 자료에 붙이지 않는다.
  // 같은 값의 새 배열과 SRS 갱신만으로는 진행을 지우지 않는다. 원문은 메모리에서만 비교하고 key 는 세대 번호만 쓴다.
  const material = JSON.stringify([
    backHref, content?.type, content?.id, content?.chapter,
    initialWords.map((word) => [
      word.id, word.text, word.meaning, word.pronunciation, word.pos,
      word.exampleSentence, word.exampleSentenceWithBlank, word.inflectedForms,
      word.collocations, word.derived, word.synonyms, word.antonyms,
      word.senses?.map((sense) => [sense.pos, sense.meaning, sense.example, sense.exampleKo]),
      word.exampleTranslation,
      word.roots?.map((root) => [root.root, root.gloss, root.affix]),
      word.mnemonic, word.textId, word.textTitle, word.textChapter, word.illustrationUrl,
    ]),
  ])
  const lifetime = useRef({ material, generation: 0 })
  if (lifetime.current.material !== material) {
    lifetime.current = { material, generation: lifetime.current.generation + 1 }
  }
  const generation = lifetime.current.generation
  return <FlashcardSessionBody key={generation} initialWords={initialWords} backHref={backHref} content={content} viewerId={viewerId} streakAfter={streakAfter} isCurrent={() => lifetime.current.generation === generation} />
}

function FlashcardSessionBody({
  initialWords,
  backHref = '/flashcard',
  content,
  viewerId,
  streakAfter = null,
  isCurrent,
}: FlashcardSessionProps & { isCurrent: () => boolean }) {
  // §17.3 추천 축 (3곳 중 1곳: 세션 종료 직후) — 실 사용자 상태 기반 (decide P1~P4)
  const recommendation = useNextAction()

  const session = useFlashcardSession({ initialWords })
  const {
    currentWord,
    currentIdx,
    queue,
    phase,
    isComplete,
    cardChangeKey,
    stats,
    transitionToFlippable,
    submitFirstJudge,
    flipCard,
    submitRating,
    goToNextCard,
  } = session

  const activeRef = useRef(true)
  useLifetimeEffect(() => {
    activeRef.current = true
    return () => { activeRef.current = false }
  }, [])
  // 이 화면이 실제 만든 평가만 확인한다. 큐 전체 개수 · 큐에서 사라짐은 저장 ACK가 아니다.
  const saveScope = useRef({ owner: null as string | null, ownerCaptured: false, total: 0, keys: [] as string[], acked: new Set<string>(), skipped: new Set<string>(), captureIncomplete: false })
  const saveInFlight = useRef(false)
  const [saveState, setSaveState] = useState<FlashcardSaveState | null>(null)
  const publishSave = (outcome: ScopedFlushOutcome) => {
    if (!activeRef.current || !isCurrent()) return
    const scope = saveScope.current
    if (scope.total === 0) {
      setSaveState({ phase: 'unconfirmed', total: 0, acked: 0, remaining: 0, skipped: 0, retrying: false, captureIncomplete: false })
      return
    }
    if (!scope.owner || getSrsQueueOwner() !== scope.owner || outcome.status === 'identity-unavailable') {
      setSaveState({ phase: 'identity-unavailable', total: scope.total, acked: scope.acked.size })
      return
    }
    if (outcome.status === 'sent') {
      for (const key of outcome.acked) if (scope.keys.includes(key)) scope.acked.add(key)
      // 서버가 큐에서 내렸지만 적용하지 않은 키(단어장에 없음 등)는 저장이 아니고, 다시 보내도 같은 결과다 — 재전송 대상에서 뺀다.
      for (const key of outcome.skipped ?? []) if (scope.keys.includes(key) && !scope.acked.has(key)) scope.skipped.add(key)
    }
    const acked = scope.acked.size
    const resendable = scope.keys.filter((key) => !scope.acked.has(key) && !scope.skipped.has(key)).length
    if (scope.total > 0 && acked === scope.total && !scope.captureIncomplete) setSaveState({ phase: 'acknowledged', total: scope.total, acked })
    else setSaveState({ phase: 'unconfirmed', total: scope.total, acked, remaining: resendable, skipped: scope.skipped.size, retrying: false, captureIncomplete: scope.captureIncomplete })
  }
  const confirmSave = (keys: string[], includeUnscoped = false) => {
    const scope = saveScope.current
    saveInFlight.current = true
    const owner = scope.ownerCaptured ? scope.owner : getSrsQueueOwner()
    const sameOwner = !!owner && getSrsQueueOwner() === owner
    // 범위 키가 이미 없어도 기존 완료 전송은 남은 대기열을 한 번 보냈다. 그 void 응답은 이번 평가의 ACK로 세지 않는다.
    const hasQueuedKey = sameOwner && getPendingResults().some((pending) => keys.includes(pendingKey(pending)))
    const pending: Promise<ScopedFlushOutcome> = !sameOwner
      ? Promise.resolve({ status: 'identity-unavailable', acked: [], missing: [] })
      : includeUnscoped && !hasQueuedKey
        ? flushPendingSession().then(() => ({ status: 'nothing-queued' as const, acked: [], missing: keys }))
        : owner && keys.length > 0
          ? flushScopedPending(owner, keys, includeUnscoped ? { includeUnscoped: true } : undefined)
          : Promise.resolve({ status: 'nothing-queued', acked: [], missing: keys })
    pending.catch((): ScopedFlushOutcome => ({ status: 'failed', acked: [], missing: [] })).then((outcome) => {
      if (!activeRef.current || !isCurrent()) return
      saveInFlight.current = false
      publishSave(outcome)
    })
  }
  const retrySave = () => {
    if (!activeRef.current || !isCurrent() || saveInFlight.current) return
    const scope = saveScope.current
    if (!scope.owner || getSrsQueueOwner() !== scope.owner) {
      publishSave({ status: 'identity-unavailable', acked: [], missing: [] })
      return
    }
    const remaining = scope.keys.filter((key) => !scope.acked.has(key) && !scope.skipped.has(key))
    if (remaining.length === 0) return
    setSaveState({ phase: 'unconfirmed', total: scope.total, acked: scope.acked.size, remaining: remaining.length, skipped: scope.skipped.size, retrying: true, captureIncomplete: scope.captureIncomplete })
    confirmSave(remaining)
  }

  // ── 뷰 상태 ──
  const [recallProgress, setRecallProgress] = useState(0)
  const [hintVisible, setHintVisible] = useState(false)
  const [swipeDirection, setSwipeDirection] = useState<'left' | 'right' | null>(null)
  const [pauseVisible, setPauseVisible] = useState(false)
  const [pauseMessage, setPauseMessage] = useState<PauseMessage>(PAUSE_MESSAGES[0])
  // 발음은 브라우저 음성 합성이다 — 재생 상태도 훅이 갖는다(로컬 타이머로 흉내 내지 않는다).
  // 단어 발음과 예문 듣기는 같은 합성 채널 하나를 쓴다 — 무엇을 읽고 있는지만 따로 들고, 재생 여부는 훅 상태를 그대로 따른다.
  const {
    speak,
    cancel: cancelSpeech,
    isPlaying: speechPlaying,
    supported: speechSupported,
  } = useSpeechSynthesis()
  const [speechKind, setSpeechKind] = useState<'word' | 'example' | null>(null)
  const isAudioPlaying = speechPlaying && speechKind === 'word'
  const isExampleAudioPlaying = speechPlaying && speechKind === 'example'
  const speechKindRef = useRef(speechKind)
  speechKindRef.current = speechKind

  // 학습 모드 — 사이드바 dim
  useEffect(() => {
    document.body.classList.add('studying')
    return () => document.body.classList.remove('studying')
  }, [])

  // 기존 완료 전송을 범위가 있는 확인 전송 하나로 대체한다. 진입 · 이탈 전송은 기존 훅이 맡는다.
  const flushedRef = useRef(false)
  useEffect(() => {
    if (isComplete && !flushedRef.current) {
      flushedRef.current = true
      setSaveState({ phase: 'checking', total: saveScope.current.total, acked: 0 })
      confirmSave([...saveScope.current.keys], true)
    }
  }, [isComplete]) // eslint-disable-line react-hooks/exhaustive-deps

  // **완주하지 않고 떠나도** 평가가 남는다 — ✕ · Esc · 뒤로가기 · 사이드바 이동 · 탭 닫기.
  // 완주 flush 와 겹칠 수 있으나 서버가 멱등하다(`lib/srs/flush-actions.ts`).
  useSrsFlushOnLeave()

  // Recall 타이머: 3초 진행 후 flippable로 전환, 1.5초 시점부터 힌트 노출
  useEffect(() => {
    if (phase !== 'recall' || isComplete) {
      setRecallProgress(0)
      setHintVisible(false)
      return
    }
    const start = Date.now()
    const intervalId = window.setInterval(() => {
      const elapsed = Date.now() - start
      setRecallProgress(Math.min(100, (elapsed / RECALL_DURATION_MS) * 100))
      if (elapsed >= HINT_DELAY_MS) setHintVisible(true)
      if (elapsed >= RECALL_DURATION_MS) {
        window.clearInterval(intervalId)
        transitionToFlippable()
      }
    }, 50)
    return () => window.clearInterval(intervalId)
  }, [phase, isComplete, cardChangeKey, transitionToFlippable])

  // SRS 평가 후: 스와이프 → 마지막 카드는 즉시 완료, 그 외는 마이크로 폴즈
  useEffect(() => {
    if (phase !== 'evaluated') return

    const swipeTimer = window.setTimeout(() => {
      const isLastCard = currentIdx >= queue.length - 1
      if (isLastCard) {
        goToNextCard() // → isComplete 트리거
        return
      }
      setPauseMessage(PAUSE_MESSAGES[Math.floor(Math.random() * PAUSE_MESSAGES.length)])
      setPauseVisible(true)
    }, SWIPE_DURATION_MS)

    return () => window.clearTimeout(swipeTimer)
  }, [phase, currentIdx, queue.length, goToNextCard])

  // 마이크로 폴즈 종료 후 다음 카드
  useEffect(() => {
    if (!pauseVisible) return
    const timer = window.setTimeout(() => {
      setPauseVisible(false)
      setSwipeDirection(null)
      goToNextCard()
    }, MICRO_PAUSE_MS)
    return () => window.clearTimeout(timer)
  }, [pauseVisible, goToNextCard])

  // 카드 변경 시 스와이프 방향 리셋
  useEffect(() => {
    setSwipeDirection(null)
  }, [cardChangeKey])

  // SRS 평가 — 스와이프 방향 결정 + 훅 호출 + (있다면) FSRS applyReview
  // 같은 카드의 click · 숫자 키가 재렌더 전에 연속 들어와도 평가 기회는 한 번이다.
  // 큐 쓰기 전에 소비하고, 저장 실패 여부가 불명확해도 같은 평가를 다시 만들지 않는다.
  const ratedIndexRef = useRef(-1)
  // 세션 끝 「다음 복습」 요약 — applyReview 가 계산한 다음 시각만 모은다(저장하지 않는다).
  const ratedReviewsRef = useRef<RatedReview[]>([])
  const handleSRSRating = (rating: SRSRating) => {
    if (!activeRef.current || !isCurrent() || phase !== 'flipped' || !currentWord || ratedIndexRef.current >= currentIdx) return
    ratedIndexRef.current = currentIdx
    const scope = saveScope.current
    // 이 평가가 붙는 주인 — 대기열 주인이 정해졌으면 그 값, 미정이면 서버가 이 세션을 읽어 준 사람(viewerId).
    //   예전에는 전역 주인(getSrsQueueOwner)만 썼다. 그 주인은 마운트 뒤 flush-session 이 브라우저 세션을 읽어야 정해지므로,
    //   그 전에(또는 세션 읽기가 실패해 끝내 미정이면) 넣은 평가는 주인 없이 보류되고 T-0172 규칙상 나중에 인수되지 않아
    //   학습자의 첫 평가들이 영영 반영되지 않았다 — SpellForge · StudyMode · PairFlip 이 pushOwnedResult 로 고친 것과 같은 결함.
    const owner = flashcardQueueOwner(getSrsQueueOwner(), viewerId)
    if (!scope.ownerCaptured) { scope.owner = owner; scope.ownerCaptured = true }
    scope.total += 1
    setSwipeDirection(rating === 'again' || rating === 'hard' ? 'left' : 'right')

    // §17 [4] 기억 축 — FSRS 경로. srsV2 없으면 SM-2만 동작 (호환성).
    if (currentWord?.srsV2) {
      const result = applyReview({
        card: currentWord.srsV2,
        rating: SRS_RATING_TO_FSRS[rating],
        reviewedAt: new Date(),
        module: 'flashcard',
      })
      ratedReviewsRef.current.push({
        word: currentWord.text,
        nextReviewAt: result.card.nextReviewAt,
        stabilityDelta: result.log.stabilityDelta,
      })
      // DB 연동 전 임시 큐. 연동 후엔 supabase.from('vocabularies').update(...) 직접 호출.
      const queued = {
        cardId: result.card.id,
        word: currentWord.srsWord ?? currentWord.text,
        cardUpdate: cardToUpdatePayload(result.card),
        rating: result.log.rating,
        reviewedAt: result.log.reviewedAt.toISOString(),
        module: result.log.module,
      }
      // 주인 미정이면 viewerId 몫으로 명시해 넣는다(FlashcardViewerGate 가 same 일 때만 이 화면을 그린다 — 긍정 확인된 판).
      //   전역 주인이 다른 사람이면 넣지 않는다(그 사람의 큐가 되면 안 된다 · 아래 captureIncomplete 로 드러난다).
      pushOwnedResult(queued, viewerId)
      const key = pendingKey(queued)
      // 담겼는지는 **그 주인으로 표시된 항목**으로 본다 — 전역 주인이 아직 미정이면 getPendingResults() 는 비어 있다
      if (owner && owner === scope.owner && !scope.keys.includes(key) && hasPendingResult(owner, key)) scope.keys.push(key)
      else scope.captureIncomplete = true
    } else scope.captureIncomplete = true

    submitRating(rating)
  }

  /**
   * 발음 재생.
   *
   * ⚠️ 2026-09-05 전까지 이 함수는 **아무 소리도 내지 않았다** — 800ms 동안 재생 아이콘만
   *    켰다 끄는 타이머였다("mock — Phase 2에서 OpenAI TTS로 교체"). 학습자에게는 스피커가
   *    눌리고 애니메이션까지 도는데 소리가 안 나는 것으로 보인다(이어폰·볼륨을 의심하게 된다).
   *    이 저장소의 발음은 브라우저 음성 합성이고 단어장 학습 화면은 이미 그것을 쓰고 있었다 —
   *    Dual Coding(언어+청각)은 4철학의 하나인데 이 모듈에서만 빠져 있던 셈이다.
   *
   * 지원하지 않는 브라우저에서는 버튼 자체를 그리지 않는다(`canPlayAudio`) —
   * **눌러도 안 되는 버튼을 두지 않는다.**
   */
  const handlePlayAudio = () => {
    if (!currentWord || !speechSupported) return
    setSpeechKind('word')
    speak(currentWord.text)
  }

  /** 예문 듣기 — 현재 카드의 영어 예문 전체. 지원하지 않거나 예문이 비면 아무것도 하지 않는다(버튼도 그리지 않는다). */
  const handlePlayExample = () => {
    const sentence = currentWord?.exampleSentence.trim()
    if (!sentence || !speechSupported) return
    setSpeechKind('example')
    speak(sentence)
  }

  // 카드가 바뀌거나 단계가 넘어가면(평가 포함) 이전 예문을 끊는다 — 단어 발음은 기존 동작 그대로 둔다.
  useEffect(
    () => () => {
      if (speechKindRef.current === 'example') cancelSpeech()
    },
    [currentWord?.id, phase, cancelSpeech],
  )

  // 키보드 단축키
  useEffect(() => {
    if (isComplete) return
    const handler = (e: KeyboardEvent) => {
      if (learnerModalOwnsKeyboard()) return
      // T-0479 — 조합키(Ctrl · Cmd · Alt 예: 탭 전환) · 입력 조합 중 키는 학습자의 평가가 아니다(기록하지 않는다).
      if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return
      const target = e.target as HTMLElement
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) {
        return
      }
      // 포커스된 버튼·링크의 Enter/Space 는 그 요소의 몫이다(「아직이에요/떠올랐어요」·북마크·발음·뒤집기 버튼).
      // 전역 단축키가 가로채면 키보드 학습자가 첫 판정을 누를 수 없다. 숫자 1~4 평가 단축키는 그대로다.
      if ((e.code === 'Space' || e.key === 'Enter') && target.closest('button, a, [role="button"]')) return

      if (phase === 'flippable') {
        if (e.code === 'Space' || e.key === 'Enter') {
          e.preventDefault()
          flipCard()
        }
      } else if (phase === 'flipped') {
        // 누르고 있는 반복은 한 번 고른 평가를 다시 기록하지 않는다 — 숫자 평가에만
        if (e.repeat) return
        if (e.key === '1') handleSRSRating('again')
        else if (e.key === '2') handleSRSRating('hard')
        else if (e.key === '3') handleSRSRating('good')
        else if (e.key === '4') handleSRSRating('easy')
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [phase, isComplete, flipCard]) // eslint-disable-line react-hooks/exhaustive-deps

  const handleRestart = () => {
    if (typeof window !== 'undefined') window.location.reload()
  }

  if (isComplete || !currentWord) {
    return (
      <CompletionState
        stats={stats}
        backHref={backHref}
        content={content}
        onRestart={handleRestart}
        recommendation={recommendation}
        saveState={saveState}
        onRetrySave={retrySave}
        viewerId={viewerId}
        nextReviews={summarizeNextReviews(ratedReviewsRef.current, new Date())}
        streakAfter={streakAfter}
      />
    )
  }

  const recallLabel = recallProgress < 100 ? '머리 속에서 뜻을 떠올려보세요' : '떠올리셨나요?'

  return (
    <section
      className="flex min-h-screen flex-col items-center justify-center bg-[var(--bg2)] px-6 py-10 lg:py-3"
      aria-label="플래시카드 학습"
    >
      {/* PC xl: 카드 가운데 · 왼쪽 진행 · 오른쪽 판정 분포(바깥 폭 1350) */}
      <div className="w-full xl:grid xl:max-w-[1350px] xl:grid-cols-[minmax(0,1fr)_minmax(0,680px)_minmax(0,1fr)] xl:items-center xl:gap-10">
      <SessionProgressRail current={currentIdx + 1} total={queue.length} />
      <div data-slot="card-column" className="flex w-full flex-col items-center">
      <RecallPhase
        visible={phase === 'recall' || phase === 'flippable'}
        progress={recallProgress}
        label={recallLabel}
      />

      <div className="w-full max-w-[540px] lg:max-w-[680px]" style={{ perspective: '1500px' }}>
        <Card
          word={currentWord}
          phase={phase}
          hintVisible={hintVisible}
          isAudioPlaying={isAudioPlaying}
          canPlayAudio={speechSupported}
          isExampleAudioPlaying={isExampleAudioPlaying}
          onPlayAudio={handlePlayAudio}
          onPlayExample={handlePlayExample}
          onClick={flipCard}
          swipeDirection={swipeDirection}
          cardChangeKey={cardChangeKey}
        />
      </div>

      {/* 첫 판정과 SRS 평가는 동시에 보이지 않는다 — 한 자리에 겹쳐 두어 숨은 쪽이 세로 공간을 먹지 않게 한다.
          실측 2026-12-15 PC 1440×900: 숨은 첫 판정 줄(72px)까지 쌓여 평가 바가 첫 화면 아래(928px)로 밀렸다. */}
      <div className="grid w-full max-w-[540px] lg:max-w-[680px] items-start [&>*]:[grid-area:1/1]">
        <FirstJudge visible={phase === 'flippable'} onJudge={submitFirstJudge} />
        <SRSBar visible={phase === 'flipped'} srs={currentWord.srs} onJudge={handleSRSRating} />
      </div>

      <HonestyHint visible={phase === 'flipped'} />
      </div>
      <SessionRatingsRail counts={stats.ratingCounts} />
      </div>

      {/* xl 미만(노트북·태블릿): 왼쪽 진행 레일 대신 카드 아래 얇은 진행 막대 — 숫자만으로는 남은 양이 안 보인다 */}
      <div
        aria-hidden="true"
        data-slot="progress-bar"
        className="mt-6 h-1.5 w-full max-w-[540px] overflow-hidden rounded-full bg-[var(--bg3)] lg:max-w-[680px] xl:hidden"
      >
        <div
          className="h-full rounded-full bg-[var(--p)] motion-safe:transition-[width] motion-safe:duration-[var(--dur-base,240ms)]"
          style={{ width: `${queue.length > 0 ? Math.round(((currentIdx + 1) / queue.length) * 100) : 0}%` }}
        />
      </div>
      <p
        className="mt-2 xl:mt-6 font-mono text-[12px] text-[var(--t2)]"
        aria-label={`${currentIdx + 1}번째 카드, 총 ${queue.length}개`}
      >
        <strong className="font-[700] text-[var(--t1)]">{currentIdx + 1}</strong>
        {' / '}
        {queue.length}
      </p>

      <MicroPause
        visible={pauseVisible}
        message={pauseMessage}
        currentIdx={currentIdx}
        total={queue.length}
      />
    </section>
  )
}
