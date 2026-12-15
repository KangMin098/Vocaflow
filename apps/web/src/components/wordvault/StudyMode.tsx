// apps/web/src/components/wordvault/StudyMode.tsx
// 학습 모드 — 큰 카드 + Active Recall + 1-5 평가

'use client'

import { cn } from '@/lib/utils/cn'
import Link from 'next/link'
import { Eye, FileText, Settings as SettingsIcon, Volume2 } from 'lucide-react'
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { applyReview, createNewCard } from '@/lib/srs'
import { studyRatingToFsrs } from '@/lib/srs/rating-mapper'
import { cacheCard, getCachedCard, getPendingResults, getSrsQueueOwner, pendingKey } from '@/lib/srs/session-storage'
import { pushOwnedResult } from '@/lib/srs/push-owned'
import { useStoryAuthGuard, type StoryAuthSource } from '@/components/library/story/use-story-auth-guard'
import { cardToUpdatePayload } from '@/lib/srs/supabase-adapter'
import { flushPendingSession, flushScopedPending } from '@/lib/srs/flush-session'
import type { ScopedFlushOutcome } from '@/lib/srs/flush-types'
import { useSrsFlushOnLeave } from '@/hooks/useSrsFlushOnLeave'
import { useSessionEscape } from '@/components/layout/session-escape'
import { nativeControlOwnsKey } from '@/lib/ui/learner-keyboard-scope'
import { useSpeech } from './hooks/useSpeech'
import type { StudyState, WordItem } from './types'
import { articleRecallMaterialScope, resolveArticleRecallContext, studyMaterialScope, type ArticleRecallContext } from './study-material-scope'

const useLifetimeEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect

/**
 * 완주한 학습의 저장 확인 범위(T-0433) — 이 학습(StudyLifetime)이 실제로 만든 평가 키(`word@reviewedAt@module`)와 그 주인.
 * 완료 화면은 이 키 **모두**에 대한 명시적 ACK 가 있을 때만 「일정에 반영됐다」고 말한다.
 * `initial` = 완주 순간 시작한 확인 전송(기존 완주 flush 와 같이 이 계정의 대기 항목 전체를 보낸다 — 결과는 범위 키만 센다).
 * owner 가 null 이면 주인을 확인하지 못한 학습이다(보내지 않았다).
 */
export interface StudyCompletion {
  owner: string | null
  keys: readonly string[]
  /**
   * 이 학습의 평가 중 대기열에 들어갔는지 확인하지 못한 것이 있다(T-0433 F02 — 저장소 용량 · 쓰기 실패 등). 그 평가의 키는 범위에 없으므로,
   * 범위 키를 모두 ACK 받아도 「모두 저장」이라 말하지 않는다. 그 평가를 다시 만들거나 다시 넣지 않는다.
   */
  captureIncomplete: boolean
  initial: Promise<ScopedFlushOutcome>
}

export interface StudyModeProps {
  /** 학습할 단어 목록 */
  words: WordItem[]
  /**
   * 세션이 끝났다.
   *
   * `completed` = 마지막 단어까지 평가했다 · `aborted` = 중간에 나갔다.
   * 둘을 가르지 않으면 **다 끝낸 사람도 곧바로 허브로 튕긴다** — 무엇을 했는지
   * 확인할 자리도, 다음 한 걸음도 없이(실측 2026-09-05).
   */
  onExit: (reason: 'completed' | 'aborted', completion?: StudyCompletion) => void
  /**
   * 이 학습의 주인 — 서버가 단어를 읽은 사용자(쿠키 getUser). 주면 평가 · 키보드 · 발음을 **실행 시점**에 그 사람으로
   * 긍정 확인될 때만 한다(화면 경계 WordVaultViewerGate 가 내린 뒤 남은 옛 콜백도 막는다). 없으면 기존 동작(개발 화면 등).
   */
  viewerId?: string | null
  /** 시험 · 하네스 주입(없으면 StoryAuthSourceContext → 실제 브라우저 세션) */
  authSource?: StoryAuthSource
  /** Verified source sentence, separate from the learner's personal example. */
  articleRecallContext?: ArticleRecallContext | null
}

interface RatingConfig {
  rate: 1 | 2 | 3 | 4 | 5
  label: string
  className: string
}

// 간격반복 자기평가 5단. Again/Hard/Easy 는 SRS 에서 통용되는 말이라 학습자가 다른 앱에서
// 이미 만났을 가능성이 높다 — 굳이 새 말을 만들지 않는다. 3단은 Again~Hard 사이라 Fair.
const RATINGS: RatingConfig[] = [
  { rate: 1, label: 'Again', className: 'rate-1' },
  { rate: 2, label: 'Hard', className: 'rate-2' },
  { rate: 3, label: 'Fair', className: 'rate-3' },
  { rate: 4, label: 'Easy', className: 'rate-4' },
  { rate: 5, label: 'Perfect', className: 'rate-5' },
]

export function StudyMode(props: StudyModeProps) {
  const articleRecallContext = resolveArticleRecallContext(props.words, props.articleRecallContext)
  return <StudyLifetime key={studyMaterialScope(props.words, [props.viewerId === undefined ? 'unbound' : 'bound', props.viewerId ?? null, articleRecallMaterialScope(props.words, articleRecallContext)])} {...props} articleRecallContext={articleRecallContext} />
}

function StudyLifetime({ words, onExit, viewerId, authSource, articleRecallContext }: StudyModeProps) {
  const activeRef = useRef(true)
  // ── 학습 주인 결속 ── 전역 대기열 주인(queueOwner)은 계정 전환을 따라간다. A 화면의 평가가 B 전환 뒤 들어오면
  //   B 의 큐가 되므로, 지금 같은 사람으로 확인됐고 대기열 주인이 다른 사람이 아닐 때만 평가를 넣는다(주인 미상 = 보류 항목, T-0172).
  const { guard, status: authStatus } = useStoryAuthGuard(viewerId ?? null, authSource)
  const guardRef = useRef(guard)
  guardRef.current = guard
  const ownsSession = useCallback(() => {
    if (!activeRef.current) return false
    if (viewerId === undefined) return true
    if (guardRef.current.status !== 'same') return false
    const q = getSrsQueueOwner()
    return q === null || q === viewerId
  }, [viewerId])
  const [studyIndex, setStudyIndex] = useState(0)
  const [state, setState] = useState<StudyState>('hidden')
  const [articleContextOpen, setArticleContextOpen] = useState(false)
  const articleContextId = useId()
  const [isPlayingMain, setIsPlayingMain] = useState(false)

  const { speak: rawSpeak, cancel: cancelSpeech } = useSpeech()
  // 이미 시작한 발화도 멈춘다 — 새 재생 요청만 막으면 계정이 바뀐 뒤에도 A 의 단어가 끝까지 읽힌다(Codex 반례 2026-10-27).
  //   cancel 은 브라우저 전역(speechSynthesis.cancel)이라, **이 세션이 시작해 아직 끝나지 않은 발화가 있을 때만** 부른다 —
  //   학습 화면을 떠나며 다른 화면이 막 시작한 발화까지 끊지 않게(리뷰 P3).
  const ownUtteranceRef = useRef(0)
  const speechGenerationRef = useRef(0)
  const speak = useCallback(
    (text: string, opts: Parameters<typeof rawSpeak>[1] = {}) => {
      if (!activeRef.current) return
      const generation = ++speechGenerationRef.current
      ownUtteranceRef.current = 1
      rawSpeak(text, {
        ...opts,
        onEnd: () => {
          if (!activeRef.current || speechGenerationRef.current !== generation) return
          ownUtteranceRef.current = 0
          opts.onEnd?.()
        },
      })
    },
    [rawSpeak],
  )
  const cancelOwnSpeech = useCallback(() => {
    if (ownUtteranceRef.current === 0) return
    ownUtteranceRef.current = 0
    speechGenerationRef.current += 1
    if (activeRef.current) setIsPlayingMain(false)
    cancelSpeech()
  }, [cancelSpeech])
  useEffect(() => {
    if (viewerId !== undefined && authStatus !== 'same') cancelOwnSpeech()
  }, [viewerId, authStatus, cancelOwnSpeech])
  useLifetimeEffect(() => {
    activeRef.current = true
    return () => {
      activeRef.current = false
      cancelOwnSpeech()
    }
  }, [cancelOwnSpeech])
  const w = words[studyIndex]
  const articleSentence = w && articleRecallContext && Object.prototype.hasOwnProperty.call(articleRecallContext.sentences, w.word) ? articleRecallContext.sentences[w.word] : null
  const progress = words.length > 0 ? Math.round((studyIndex / words.length) * 100) : 0

  // **종료 조작을 안 거쳐도** 평가가 남는다 — 세션 틀의 「세션 닫기」(링크) · 뒤로가기 · 새로고침으로
  // 나가는 경로는 `finish()` 를 지나지 않는다(실측 2026-09-05 · 2026-10-18 전체화면 세션으로 옮긴 뒤에도 같다).
  useSrsFlushOnLeave()

  // 세션 종료(또는 마지막 단어 완료) 시 SRS 큐 → DB flush (멱등 가드, 1회)
  //   완주는 이 학습이 만든 평가 키로 범위를 정한 확인 전송을 시작해 그 결과를 완료 화면에 넘긴다(T-0433) — 기다리지 않는다:
  //   학습 활동의 완료는 저장과 따로 곧바로 보인다. 중단(Esc)은 기존 그대로.
  const flushedRef = useRef(false)
  // 이 학습이 대기열에 넣은 평가 키 — 단어만으로 · 브라우저 큐 전체로 묶지 않는다. 넣는 순간 이 주인의 큐에 실제로 들어간 것만.
  const createdKeysRef = useRef<string[]>([])
  const captureFailedRef = useRef(false)
  const finish = useCallback(
    (reason: 'completed' | 'aborted') => {
      if (!activeRef.current) return
      if (flushedRef.current) {
        onExit(reason)
        return
      }
      flushedRef.current = true
      if (reason !== 'completed') {
        void flushPendingSession()
        onExit(reason)
        return
      }
      const owner = viewerId === undefined ? getSrsQueueOwner() : viewerId
      const keys = [...createdKeysRef.current]
      const initial: Promise<ScopedFlushOutcome> = owner
        ? flushScopedPending(owner, keys, { includeUnscoped: true })
        : Promise.resolve({ status: 'identity-unavailable', acked: [], missing: [] })
      onExit(reason, { owner, keys, initial, captureIncomplete: captureFailedRef.current })
    },
    [onExit, viewerId],
  )

  const reset = useCallback(() => {
    setState('hidden')
  }, [])

  // 화면 진입 시 초기화
  useEffect(() => {
    reset()
  }, [reset])

  const revealMeaning = useCallback(() => {
    if (!activeRef.current) return
    setState((prev) => {
      if (prev === 'hidden') return 'meaning-shown'
      if (prev === 'meaning-shown') return 'example-shown'
      return prev
    })
  }, [])

  const revealExample = useCallback(() => {
    if (!activeRef.current) return
    setState('example-shown')
  }, [])

  // 지금 보이는 단어 한 장의 평가 기회 — 단어마다 한 번만 쓴다(T-0325). 같은 task 안의 click 두 번 · click+숫자 키 ·
  //   붙잡아 둔 앞 단어의 콜백은 재렌더 전 같은 studyIndex 를 들고 오므로, 기록 · 캐시 · 대기열에 닿기 **전에** 소비한다.
  //   예외가 나도 되돌리지 않는다 — 대기열에 들어갔는지 모르는 평가를 자동으로 다시 넣지 않는다.
  const ratedIndexRef = useRef(-1)
  const rateWord = useCallback(
    (rate: 1 | 2 | 3 | 4 | 5) => {
      if (!ownsSession()) return
      if (ratedIndexRef.current >= studyIndex) return
      ratedIndexRef.current = studyIndex
      if (w) {
        // §17 [4] 기억 축 — FSRS applyReview (자가평가 1~5 → Rating). 세션 캐시는 단어 텍스트 키.
        const key = w.word.toLowerCase()
        const existingCard = getCachedCard(key) ?? createNewCard(key)
        const reviewResult = applyReview({
          card: existingCard,
          rating: studyRatingToFsrs(rate),
          reviewedAt: new Date(),
          module: 'wordvault',
        })
        cacheCard(reviewResult.card)
        const queued = {
          cardId: reviewResult.card.id,
          word: w.word,
          cardUpdate: cardToUpdatePayload(reviewResult.card),
          rating: reviewResult.log.rating,
          reviewedAt: reviewResult.log.reviewedAt.toISOString(),
          module: 'wordvault',
        }
        pushOwnedResult(queued, viewerId, () => guardRef.current.status === 'same')
        // 이 학습이 만든 평가 키를 범위에 남긴다. 큐 주인이 이 사람으로 정해져 있으면 실제로 들어갔는지 지금 확인하고,
        //   들어가지 않은(거절 · 저장 실패) 평가는 넣지 않는다. 주인 미정(null)이면 판 주인 몫으로 명시돼 들어갔을 수 있으므로
        //   키만 남기고 확인은 완주 전송이 주인을 다시 읽은 뒤 큐 대조로 한다 — 큐에 없으면 「미확인」으로 남는다(다시 만들지 않는다).
        const queuedKey = pendingKey(queued)
        const q = getSrsQueueOwner()
        if (q === null || getPendingResults().some((p) => pendingKey(p) === queuedKey)) createdKeysRef.current.push(queuedKey)
        else captureFailedRef.current = true
      }

      const next = studyIndex + 1
      if (next >= words.length) {
        finish('completed') // 마지막 단어 평가 → 큐 flush + 완료 화면
        return
      }
      setStudyIndex(next)
      setState('hidden')
      setArticleContextOpen(false)
    },
    [w, studyIndex, words.length, finish, ownsSession, viewerId]
  )

  const playMain = useCallback(() => {
    if (!w || !ownsSession()) return
    setIsPlayingMain(true)
    speak(w.word, {
      rate: 1.0,
      onEnd: () => setIsPlayingMain(false),
    })
  }, [w, speak, ownsSession])

  const playSlow = useCallback(() => {
    if (!w || !ownsSession()) return
    setIsPlayingMain(false)
    speak(w.word, { rate: 0.6 })
  }, [w, speak, ownsSession])

  /*
    ⚠️ 「따라말하기」 마이크 버튼이 여기 있었다 — **아무것도 녹음하지 않았다.**
       누르면 2초 동안 빨갛게 깜빡이다 스스로 꺼지는 표시등이었고(`setTimeout` 데모),
       'm' 키까지 배정돼 있었다. 학습자는 자기 발음이 기록·비교된다고 믿는다.

       발음을 실제로 듣고 비교하는 모듈은 이미 따로 있다 — EchoMatch(`/text/[id]/echo`,
       `pitchfinder` + DTW). 단어 단위 녹음 경로는 이 저장소에 없다.
       그래서 흉내 내는 버튼을 없앤다. 없는 기능을 있는 것처럼 두는 쪽이 더 나쁘다.
       (되살리려면 EchoMatch 의 마이크 권한·해제 경로를 그대로 써야 한다 —
        `components/echo/MicPermissionGate.tsx`.)
  */

  // 키보드 단축키
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return
      if (!ownsSession()) return

      if (e.code === 'Space') {
        // 초점된 단추(평가 · 발음 등) · 링크의 Space 는 그 조작의 일이다 — 공개 · 재생으로 가로채지 않는다(T-0263)
        if (nativeControlOwnsKey(e.target)) return
        e.preventDefault()
        if (state === 'hidden') revealMeaning()
        else if (state === 'meaning-shown') revealExample()
        else playMain()
      } else if (['1', '2', '3', '4', '5'].includes(e.key) && state === 'example-shown' && !e.repeat) {
        rateWord(parseInt(e.key) as 1 | 2 | 3 | 4 | 5)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [state, revealMeaning, revealExample, playMain, rateWord, ownsSession])

  // Esc = 세션 종료. 이 화면은 이제 전체화면 세션 틀(SessionFrame) 안이라, 틀도 Esc 로 닫으려 한다 —
  // 둘이 함께 들으면 이동이 두 번 일어난다. 세션 Esc 로 등록해 저장(flush) 후 종료를 이쪽이 맡는다.
  useSessionEscape(() => {
    finish('aborted')
    return true
  })

  if (!w) return null

  return (
    <div className="mx-auto max-w-[680px] px-s-4 py-s-2">
      {/* 상단 바 */}
      {/* 나가기는 세션 틀 오른쪽 위 「세션 닫기」가 맡는다(다른 모듈 세션과 같은 자리 · 2026-10-18).
          이 줄에는 진행과 이 세션만의 설정이 남는다. */}
      <div className="mb-s-6 flex items-center justify-between rounded-xl border border-bd bg-bg px-s-5 py-s-3">
        <div className="mr-s-5 flex flex-1 items-center gap-s-3">
          <div className="h-[6px] flex-1 overflow-hidden rounded-[3px] bg-bg2">
            <div
              className="h-full rounded-[3px] shadow-[0_0_6px_color-mix(in_srgb,var(--p)_30%,transparent)] transition-all duration-slow"
              style={{
                width: `${progress}%`,
                // v07 — 파랑→보라 그라데이션을 걷어냈다. AI 생성 UI 의 표식이고(vocaflow-design §2 가
                //  이름 대어 금지), 진행 막대는 **한 색이 차오르는 것**이 더 정직하다.
                background: 'var(--learn-mastered)',
              }}
            />
          </div>
          <span className="whitespace-nowrap font-mono text-xs font-bold tabular-nums text-t1">
            {studyIndex + 1} / {words.length}
          </span>
        </div>

        {/* 아무 동작도 없는 장식 버튼이었다 — 이제 실제 설정 화면으로 간다.
            (음성·모션·학습 흐름이 그 화면에서 기기에 저장된다: lib/settings/device-prefs.ts)
            36×36 이었던 탭 대상은 44px 로 이미 올려 뒀다(CLAUDE.md 절대 금지 · 실측 390px). */}
        <Link
          href="/settings#audio"
          className="flex h-11 w-11 items-center justify-center rounded-md text-t2 transition-all duration-fast hover:bg-bg2 hover:text-t1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] active:bg-bg2"
          aria-label="학습 설정 열기"
        >
          <SettingsIcon size={14} />
        </Link>
      </div>

      {/* 학습 카드 */}
      <div className="relative mb-s-5 flex min-h-[520px] flex-col items-center justify-center overflow-hidden rounded-3xl border border-bd bg-bg px-s-12 py-s-16 text-center shadow-md">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-[100px] -top-[100px] h-[300px] w-[300px] rounded-full opacity-[0.04]"
          style={{
            background: 'radial-gradient(circle, var(--learn-fresh) 0%, transparent 70%)',
            filter: 'blur(40px)',
          }}
        />

        {/* 단어 (★ L1) */}
        <div className="relative mb-s-4 font-serif text-[64px] font-bold leading-[1.05] tracking-[-0.025em] text-t1 sm:text-[44px]">
          {w.word}
        </div>

        <div className="mb-s-8 flex justify-center gap-s-2">
          <span className="rounded-sm bg-bg2 px-s-3 py-s-1 font-mono text-xs font-semibold text-t2">
            {w.pos}
          </span>
          <span
            className={cn(
              'rounded-sm px-s-3 py-s-1 font-mono text-xs font-bold',
              `bg-level-${w.levelClass}-light text-level-${w.levelClass}`
            )}
          >
            {w.level}
          </span>
        </div>

        {/* 음성 버튼 */}
        <div className="mb-s-8 flex justify-center gap-s-3">
          <button
            type="button"
            onClick={playSlow}
            aria-label="천천히"
            className="flex h-[60px] w-[60px] items-center justify-center rounded-xl border-[1.5px] border-bd bg-bg text-t2 transition-all duration-fast hover:-translate-y-0.5 hover:bg-bg2 hover:text-t1 hover:shadow-md"
          >
            <span className="text-[20px]">🐢</span>
          </button>
          <button
            type="button"
            onClick={playMain}
            aria-label="재생"
            className={cn(
              'h-[60px] w-[60px] rounded-xl',
              'bg-learn-fresh border-learn-fresh border-[1.5px] text-white',
              'flex items-center justify-center',
              'transition-all duration-fast',
              'hover:-translate-y-1 hover:bg-[color-mix(in_srgb,var(--learn-fresh)_85%,black)] hover:shadow-lg',
              'shadow-[0_4px_14px_color-mix(in_srgb,var(--p)_30%,transparent)]',
              isPlayingMain && 'animate-[audio-glow_1.2s_ease-in-out_infinite]'
            )}
          >
            <Volume2 size={20} />
          </button>

        </div>

        {/* Reveal Area */}
        <div className="mb-s-6 flex min-h-[140px] w-full flex-col items-center justify-center">
          {state === 'hidden' && (
            <RevealPrompt
              icon={<Eye size={14} />}
              label="뜻 보기"
              shortcut="Space"
              onClick={revealMeaning}
            />
          )}

          {state === 'meaning-shown' && (
            <div className="w-full animate-[revealIn_320ms_cubic-bezier(0,0,.2,1)]">
              <div className="mb-s-4 font-body text-[24px] font-bold leading-[1.35] tracking-[-0.015em] text-t1">
                {w.meaning}
              </div>
              <RevealPrompt
                icon={<FileText size={14} />}
                label="예문 보기"
                shortcut="Space"
                onClick={revealExample}
              />
            </div>
          )}

          {state === 'example-shown' && (
            <div className="w-full animate-[revealIn_320ms_cubic-bezier(0,0,.2,1)]">
              <div className="mb-s-4 font-body text-[24px] font-bold leading-[1.35] tracking-[-0.015em] text-t1">
                {w.meaning}
              </div>
              {articleSentence && <p className="mb-s-2 text-left font-body text-xs text-t2 break-keep">내 예문</p>}
              <div className="border-learn-fresh rounded-xl border-l-[3px] bg-bg2 px-s-5 py-s-4 text-left">
                <div
                  className={cn(
                    'font-serif text-base font-medium italic text-t1',
                    'leading-[1.7] tracking-[0.005em]',
                    'before:text-learn-fresh before:mr-[2px] before:text-[22px] before:content-["\\201C"]',
                    'after:text-learn-fresh after:ml-[2px] after:text-[22px] after:content-["\\201D"]'
                  )}
                >
                  {w.exampleEn}
                </div>
              </div>
            </div>
          )}
          {state !== 'hidden' && articleSentence && ownsSession() && (
            <div className="mt-s-4 w-full text-left">
              <button
                type="button"
                data-testid="study-article-context-toggle"
                aria-expanded={articleContextOpen}
                aria-controls={articleContextId}
                onClick={() => { if (ownsSession()) setArticleContextOpen((open) => !open) }}
                className="inline-flex min-h-[44px] items-center rounded-lg border border-bd bg-bg2 px-s-4 py-s-3 font-display text-sm font-semibold text-t1 transition-colors hover:bg-bg3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] break-keep"
              >
                {articleContextOpen ? '이 기사의 문장 접기' : '이 기사의 문장 보기'}
              </button>
              {articleContextOpen && (
                <section id={articleContextId} data-testid="study-article-context" aria-label="읽은 기사 문장" className="mt-s-3 rounded-xl border border-bd bg-bg2 px-s-5 py-s-4">
                  <p className="mb-s-2 font-body text-xs font-semibold text-t2 break-keep">읽은 기사 문장</p>
                  <p className="font-serif text-base leading-[1.7] text-t1 [overflow-wrap:anywhere]">{articleSentence}</p>
                </section>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 평가 (예문 공개 후) */}
      {state === 'example-shown' && (
        <>
        <div className="mb-s-4 grid grid-cols-5 gap-s-2">
          {RATINGS.map((r) => (
            <button
              key={r.rate}
              type="button"
              onClick={() => rateWord(r.rate)}
              className={cn(
                'rounded-xl border-[1.5px] border-bd bg-bg px-s-2 py-s-4 text-center',
                'transition-all duration-fast hover:-translate-y-1 hover:shadow-md',
                r.rate === 1 && 'hover:border-learn-error hover:bg-learn-error-light',
                r.rate === 2 && 'hover:border-learn-review hover:bg-learn-review-light',
                r.rate === 3 && 'hover:border-learn-fresh hover:bg-learn-fresh-light',
                r.rate === 4 && 'hover:border-learn-progress hover:bg-learn-progress-light',
                r.rate === 5 && 'hover:border-learn-known hover:bg-learn-known-light'
              )}
            >
              <div className="mb-s-1 font-mono text-sm font-bold text-t3">{r.rate}</div>
              <div className="font-display text-xs font-bold tracking-[-0.01em] text-t1">
                {r.label}
              </div>
            </button>
          ))}
        </div>
        <p className="mb-s-4 text-center font-body text-xs leading-relaxed text-t2 break-keep">
          다음 복습 시점은 평가와 현재 기억 상태에 따라 정해져요.
        </p>
        </>
      )}

      {/* 단축키 안내 */}
      <div className="flex flex-wrap justify-center gap-s-4 font-display text-[11px] font-medium text-t3">
        <Shortcut keys={['Space']} label="공개/재생" />
        <Shortcut keys={['M']} label="마이크" />
        <Shortcut keys={['1', '2', '3', '4', '5']} label="평가" sep="~" />
        <Shortcut keys={['Esc']} label="종료" />
      </div>
    </div>
  )
}

// ─── 보조 컴포넌트 ───
function RevealPrompt({
  icon,
  label,
  shortcut,
  onClick,
}: {
  icon: React.ReactNode
  label: string
  shortcut: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      /* 178×32 였다 — 44px 미만 탭 대상이었다(CLAUDE.md 절대 금지 · 실측 390px). 학습 중 가장 자주 누르는 버튼이다. */
      className="py-s-3.5 min-h-[44px] border-bd-strong hover:bg-learn-fresh-light hover:border-learn-fresh hover:text-learn-fresh group inline-flex items-center gap-s-3 rounded-xl border-[1.5px] border-dashed bg-bg2 px-s-6 font-display text-sm font-semibold tracking-[-0.01em] text-t2 transition-all duration-fast hover:-translate-y-px hover:shadow-sm"
    >
      <span className="flex items-center gap-s-2">
        {icon}
        <span>{label}</span>
      </span>
      <kbd className="px-s-2 group-hover:bg-learn-fresh group-hover:border-learn-fresh rounded-[4px] border border-bd bg-bg py-[4px] font-mono text-[11px] font-bold text-t3 transition-colors duration-fast group-hover:text-white">
        {shortcut}
      </kbd>
    </button>
  )
}

function Shortcut({ keys, label, sep = '+' }: { keys: string[]; label: string; sep?: string }) {
  return (
    <div className="flex items-center gap-s-1">
      {keys.map((k, i) => (
        <span key={k} className="flex items-center gap-s-1">
          {i > 0 && <span className="text-t3">{sep}</span>}
          <kbd className="px-s-2 inline-flex h-[20px] min-w-[20px] items-center justify-center rounded-[4px] border border-bd bg-bg2 font-mono text-[10px] font-bold text-t2">
            {k}
          </kbd>
        </span>
      ))}
      <span className="ml-s-1">{label}</span>
    </div>
  )
}
