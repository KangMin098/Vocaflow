// apps/web/src/components/dictation/DictationSessionClient.tsx
// Dictation Session — 메인 받아쓰기 화면
//
// 학습 과학:
//   · Spaced Dictation — 자동 반복 + 구간 사이 무음
//   · Active Recall — 단어별 즉각 채점
//   · Scaffolding — 4단계 힌트
//   · Flow State — Focus Mode (사이드바 dim)
//   · Context-Dependent Retrieval — 문장 안의 내 단어(타깃) 인출
//
// v07 — 타깃 단어 노출 규칙 (중요):
//   제출 **전에는 어떤 단어가 타깃인지 절대 보여주지 않는다**. 단어를 알려주면
//   받아쓰기가 아니라 빈칸 채우기가 된다. 대신 "내 단어 2개가 들어 있어요"라는 개수만
//   알려 주의를 모으고(Cognitive Load 를 늘리지 않는 범위), 정답 공개 후에 어떤 단어를
//   잡았는지 보여준다 — 그때가 그 단어가 기억에 붙는 순간이다.
//
// 키보드 단축키 (입력창 밖에 포커스가 있을 때):
//   Space  재생/정지 · 1-5 속도 · F Focus
// 입력창 안에서도: Enter 제출(피드백 중이면 다음) · Esc 정지(재생 중일 때만 — 아니면 세션 틀이 세션을 닫는다, useSessionEscape)
//
// ⚠️ **Tab 을 가로채지 않는다.** 예전엔 Tab = 건너뛰기였는데, 그러면 키보드 사용자가
//    포커스를 옮길 수가 없고(2.1.1 Keyboard · 2.1.2 No Keyboard Trap) 옮기려는 시도가
//    **문항을 건너뛰는 되돌릴 수 없는 조작**이 됐다. 건너뛰기는 버튼으로만 한다.
//    같은 이유로 버튼·링크에 포커스가 있을 때는 Space 도 가로채지 않는다 —
//    가로채면 포커스한 버튼을 키보드로 누를 수 없다.

'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { DictationItemMap } from './DictationItemMap'
import {
  ArrowRight,
  Download,
  Eye,
  EyeOff,
  Focus,
  Lightbulb,
  Play,
  Pause,
  RotateCw,
  SkipForward,
  X,
} from 'lucide-react'
import { Gwonjeom } from '@/components/ui/press/Gwonjeom'

import { useSessionProgress, type SessionResourceType } from '@/components/layout/SessionFrame'
import { useSessionEscape } from '@/components/layout/session-escape'
import { dictationFrom, withDictationFrom } from '@/lib/dictation/return'
import { useAudioControl } from '@/hooks/dictation/useAudioControl'
import { useDictationSession, type SubmitOutcome } from '@/hooks/dictation/useDictationSession'
import { useStoryAuthGuard } from '@/components/library/story/use-story-auth-guard'
import { GameIdentityNotice } from '@/components/game/GameIdentityNotice'
import { HINT_STAGES, type HintLevel } from '@/lib/dictation/hint'
import type { WordResult } from '@/lib/dictation/types'

const DICTATION_ACCENT = 'var(--p)' // 토큰 밖 하늘색(#0EA5E9) 대신 앱 주색 — 2026-12-15 색감 정합

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] focus-visible:ring-offset-2'

/** DB source_kind → SessionFrame 리소스 타입 */
const RESOURCE_TYPE: Record<string, SessionResourceType> = {
  book: 'library',
  text: 'script',
  set: 'library',
  daily: 'script',
  custom: 'script',
}

/** 오늘의 받아쓰기에서 이 문장이 뽑힌 이유 — 학습자에게 그대로 보여준다. */
const REASON_LABEL: Record<string, string> = {
  due: '복습 임박 단어',
  retry: '지난번 놓친 문장',
  fresh: '읽던 자료에서',
}

export function DictationSessionClient() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const sessionId = searchParams.get('sessionId')
  // 설정이 넘긴 들어온 자리 — 결과로 그대로 잇는다(세션 틀의 닫기/Esc 는 같은 ?from= 을 스스로 읽는다)
  const from = dictationFrom(searchParams.get('from'))

  const {
    session,
    status,
    currentItem,
    progress,
    isComplete,
    restoring,
    retryRestore,
    restoredCount,
    unknownHintCount,
    awaitingFinish,
    finishSaved,
    finishing,
    finishFailed,
    retryFinish,
    submitAnswer,
    consumeHint,
    noteReplay,
    next,
    skip,
  } = useDictationSession(sessionId)

  const audio = useAudioControl()

  // ── 세션 주인 결속 ── 세션 주인(시작 · DB 복원 때 확인된 사용자)과 브라우저 신원이 긍정 확인(same)으로 같을 때만
  //   문장 · 입력 · 음성 · 제출을 쓴다. 주인 정보가 없는 예전 캐시(owner undefined)는 채택하지도 지우지도 않고 보류한다
  //   (다른 계정에서 만든 캐시가 같은 URL 로 보였다 — Codex 실측 2026-10-28).
  const legacyCache = !!session && session.owner === undefined
  const { guard, status: authStatus } = useStoryAuthGuard(session?.owner ?? null)
  const guardRef = useRef(guard)
  guardRef.current = guard
  const sessionRef = useRef(session)
  sessionRef.current = session
  /** 실행 시점 판정 — 화면이 내려간 뒤 남은 옛 콜백(제출 · 힌트 · 다음 · 재생)도 막는다 */
  const usable = useCallback(() => {
    const s = sessionRef.current
    return !!s && s.owner !== undefined && guardRef.current.status === 'same'
  }, [])
  const viewable = !!session && !legacyCache && authStatus === 'same'
  const stopRef = useRef(audio.stop)
  stopRef.current = audio.stop
  useEffect(() => {
    // 보이던 세션이 바뀜 · 재확인 중이 되면 읽던 음성을 멈춘다
    if (session && !viewable) stopRef.current()
  }, [session, viewable])

  const [userInput, setUserInput] = useState('')
  const [activeHint, setActiveHint] = useState<HintLevel | null>(null)
  const [usedHints, setUsedHints] = useState<HintLevel[]>([])
  const [outcome, setOutcome] = useState<SubmitOutcome | null>(null)
  const [focusMode, setFocusMode] = useState(false)
  const [speed, setSpeed] = useState(0.85)
  const [autoRepeat, setAutoRepeat] = useState(3)
  const [showTranslation, setShowTranslation] = useState(false)
  const itemStartedAtRef = useRef<number>(Date.now())
  const inputRef = useRef<HTMLTextAreaElement>(null)

  // iPad's software keyboard shrinks VisualViewport without changing the
  // document viewport. Keep the active answer field above the keyboard.
  useEffect(() => {
    const viewport = window.visualViewport
    const input = inputRef.current
    if (!viewport || !input) return

    const keepInputVisible = () => {
      if (document.activeElement !== input) return
      const visibleBottom = viewport.offsetTop + viewport.height
      const rect = input.getBoundingClientRect()
      const margin = 20
      if (rect.bottom > visibleBottom - margin) {
        window.scrollBy({ top: rect.bottom - visibleBottom + margin, behavior: 'smooth' })
      } else if (rect.top < viewport.offsetTop + margin) {
        window.scrollBy({ top: rect.top - viewport.offsetTop - margin, behavior: 'smooth' })
      }
    }

    viewport.addEventListener('resize', keepInputVisible)
    viewport.addEventListener('scroll', keepInputVisible)
    input.addEventListener('focus', keepInputVisible)
    return () => {
      viewport.removeEventListener('resize', keepInputVisible)
      viewport.removeEventListener('scroll', keepInputVisible)
      input.removeEventListener('focus', keepInputVisible)
    }
  }, [currentItem?.index])

  useEffect(() => {
    if (session) {
      setSpeed(session.config.speed)
      setAutoRepeat(session.config.autoRepeat)
    }
  }, [session])

  // 새 문항 도착 시 초기화
  useEffect(() => {
    setUserInput('')
    setActiveHint(null)
    setUsedHints([])
    setOutcome(null)
    setShowTranslation(false)
    itemStartedAtRef.current = Date.now()
    inputRef.current?.focus()
  }, [currentItem?.index])

  // 다음 문항을 미리 합성 — 신경망 음성일 때 "재생을 눌렀는데 몇 초 조용한" 구간을 없앤다.
  // (시스템 음성이면 no-op)
  const warm = audio.warm
  useEffect(() => {
    if (!session) return
    const next = session.items[session.currentIndex + 1]
    if (next) warm(next.expectedText)
  }, [session, warm])

  // ─── SessionFrame 셸에 리소스 컨텍스트 + 진행도 주입 ───
  const { setProgress } = useSessionProgress()
  useEffect(() => {
    // 자료 제목은 같은 사람으로 확인된 세션만 셸에 올린다
    if (!session || !viewable) return
    setProgress({
      current: session.currentIndex + 1,
      total: session.items.length,
      resource: {
        type: RESOURCE_TYPE[session.sourceKind] ?? 'script',
        label: session.resourceTitle,
        position: `문항 ${session.currentIndex + 1} / ${session.items.length}`,
      },
    })
    return () => setProgress(null)
  }, [session, viewable, setProgress])

  // 완료 시 결과 페이지로
  useEffect(() => {
    if (isComplete && session && usable()) {
      router.replace(withDictationFrom(`/dictate/results?sessionId=${session.id}`, from))
    }
  }, [isComplete, session, router, usable, from])

  // ─── 오디오 (재생 횟수는 난이도 판정 입력이라 세션에 기록한다) ───
  const playAudio = useCallback(() => {
    if (!currentItem || !usable()) return
    noteReplay()
    audio.repeat(currentItem.expectedText, autoRepeat, speed, 1500)
  }, [audio, currentItem, autoRepeat, speed, noteReplay, usable])

  const playOnce = useCallback(() => {
    if (!currentItem || !usable()) return
    noteReplay()
    audio.play(currentItem.expectedText, speed)
  }, [audio, currentItem, speed, noteReplay, usable])

  const stopAudio = useCallback(() => {
    audio.stop()
  }, [audio])

  // Esc 소유권(T-0510) — 키 리스너는 SessionFrame 하나뿐이다(session-escape.ts 규약). 소리가 나는 동안의 Esc 는 「정지」 로
  //   이 화면이 가져가고(셸은 닫지 않는다), 아무것도 재생 중이 아니면 돌려줘 셸이 세션을 닫는다.
  //   예전에는 여기 window 리스너가 정지하는 동시에 셸도 세션을 닫아, 소리만 끄려던 학습자가 세션 밖으로 나갔다(v08.7 [B1] 과 같은 결함).
  useSessionEscape(() => {
    if (!audio.isPlaying) return false
    stopAudio()
    return true
  })

  // ─── 제출 ───
  //
  // ⚠️ `outcome` 만으로는 이중 제출을 못 막는다. `setOutcome` 은 비동기라 같은 tick 에
  //    두 번 호출되면 **둘 다 통과**한다 — Enter 키를 누르고 있으면 반복 이벤트가 그렇게 들어온다.
  //    그러면 같은 문항이 두 번 채점되고 `dictation_attempts` 에도 두 행이 남는다.
  //    렌더 타이밍과 무관한 ref 로 잠근다(문항이 바뀔 때 푼다).
  const submittedRef = useRef(false)
  useEffect(() => {
    submittedRef.current = false
  }, [currentItem?.index])

  const handleSubmit = useCallback(() => {
    if (!currentItem || outcome || submittedRef.current || !usable()) return
    if (userInput.trim().length === 0) return
    submittedRef.current = true
    const elapsed = Date.now() - itemStartedAtRef.current
    const res = submitAnswer(userInput, elapsed)
    if (res) {
      setOutcome(res)
      audio.stop()
    } else {
      // 채점이 안 됐으면 잠금을 되돌린다 — 아니면 이 문항을 영영 제출할 수 없다
      submittedRef.current = false
    }
  }, [currentItem, outcome, userInput, submitAnswer, audio, usable])

  const handleNext = useCallback(() => {
    audio.stop()
    if (!usable()) return
    next()
  }, [audio, next, usable])

  const handleSkip = useCallback(() => {
    // 건너뛰기도 문항 하나를 소모하고 적재한다 — 같은 이유로 한 번만 통과시킨다
    if (submittedRef.current || !usable()) return
    submittedRef.current = true
    audio.stop()
    skip()
  }, [audio, skip, usable])

  // ─── 힌트 ───
  const handleHint = useCallback(
    (level: HintLevel) => {
      if (!session?.config.hintsAllowed || !usable()) return
      const stage = HINT_STAGES.find((s) => s.level === level)
      if (!stage) return
      if (!usedHints.includes(level)) {
        setUsedHints((prev) => [...prev, level])
        consumeHint(stage.level)
      }
      setActiveHint(level)
    },
    [session, usedHints, consumeHint, usable],
  )

  // ─── 키보드 단축키 ───
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const isInInput =
        e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement

      // IME 조합 중이면 손대지 않는다. 한글 IME 에서 Enter 는 **조합을 확정하는 키**이고,
      // 그걸 제출로 가로채면 학습자는 타이핑 도중에 답이 채점돼 버린다 — 되돌릴 수 없다
      // (문항이 소모된다). 같은 방어가 `MorphemeRulesGame` 에 이미 있었는데
      // **타이핑이 본체인 이 화면에만 없었다.** 영어만 치는 리뷰어에겐 안 보인다.
      if (e.isComposing || e.keyCode === 229) return

      if (e.key === 'Enter' && isInInput && !e.shiftKey) {
        e.preventDefault()
        if (outcome) handleNext()
        else handleSubmit()
        return
      }

      if (isInInput && e.code !== 'Escape' && !e.ctrlKey && !e.metaKey) return

      // 버튼·링크에 포커스가 있으면 그 요소의 기본 동작이 우선이다.
      // (Space 를 가로채면 포커스한 버튼을 **키보드로 누를 수가 없다**.)
      const onControl =
        e.target instanceof HTMLElement &&
        !!e.target.closest('button, a, [role="button"], select, [contenteditable]')

      if (e.code === 'Space') {
        if (onControl) return
        e.preventDefault()
        if (audio.isPlaying) stopAudio()
        else playOnce()
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault()
        setFocusMode((v) => !v)
      } else if (['1', '2', '3', '4', '5'].includes(e.key)) {
        const speeds = [0.5, 0.75, 0.85, 1.0, 1.25]
        setSpeed(speeds[Number(e.key) - 1])
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [audio.isPlaying, outcome, handleNext, handleSubmit, playOnce, stopAudio])

  // 이미 완주한 세션 URL — 다시 풀게 하지 않고 결과로 보낸다.
  // (DB 복원이 생기기 전에는 이 경우가 '못 찾음' 과 뒤섞여 있었다.)
  if (status === 'completed' && sessionId) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-16 text-center">
        <div>
          <h2 className="font-display text-[16px] font-[700] text-[var(--t1)]">
            이미 마친 받아쓰기예요
          </h2>
          <p className="mt-1.5 font-body text-[13px] leading-relaxed text-[var(--t2)]">
            결과는 그대로 남아 있어요. 다시 풀고 싶으면 같은 자료로 새로 시작하면 돼요.
          </p>
        </div>
        <button
          type="button"
          onClick={() => router.replace(withDictationFrom(`/dictate/results?sessionId=${sessionId}`, from))}
          className={`inline-flex h-11 items-center gap-2 rounded-[var(--r-md)] px-4 font-display text-[13px] font-[700] text-[var(--ti)] shadow-[var(--sh-sm)] transition-transform hover:-translate-y-0.5 ${FOCUS_RING}`}
          style={{ background: `linear-gradient(135deg, ${DICTATION_ACCENT}, var(--p-dark))` }}
        >
          결과 보기
          <ArrowRight size={14} />
        </button>
      </div>
    )
  }

  // 주인 정보 없는 예전 캐시 — 지금 계정 것으로 채택하지 않는다(지우지도 않는다)
  if (legacyCache) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-16 text-center" data-game-private="unowned" role="status">
        <h2 className="break-keep font-display text-[16px] font-[700] text-[var(--t1)]">이 받아쓰기는 누구의 세션인지 확인할 수 없어요</h2>
        <p className="break-keep font-body text-[13px] leading-relaxed text-[var(--t2)]">지금 계정으로 새 받아쓰기를 시작해 주세요.</p>
        <a
          href="/dictate"
          data-game-reopen
          className={`inline-flex min-h-[44px] items-center rounded-[var(--r-md)] border border-[var(--bd)] px-5 py-3 font-display text-[13px] font-[700] text-[var(--t1)] hover:bg-[var(--bg2)] ${FOCUS_RING}`}
        >
          받아쓰기로
        </a>
      </div>
    )
  }
  // 세션 주인과 브라우저 신원이 같다고 확인되기 전 · 바뀐 뒤에는 문장 · 입력을 그리지 않는다
  if (session && authStatus !== 'same') return <GameIdentityNotice status={authStatus} />

  // 복원을 읽지 못함 — 「없음」도 「처음부터」도 아니다. 문장 · 진행을 그리지 않고, 같은 세션 다시 읽기만 제안한다(T-0373)
  if (status === 'unavailable' && sessionId) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-16 text-center" role="alert" data-dictation-restore="unavailable">
        <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-[var(--bg2)] text-[var(--t2)]">
          <RotateCw size={20} aria-hidden />
        </span>
        <div>
          <h2 className="break-keep font-display text-[16px] font-[700] text-[var(--t1)]">
            진행 중이던 받아쓰기를 지금 불러오지 못했어요
          </h2>
          <p className="mt-1.5 break-keep font-body text-[13px] leading-relaxed text-[var(--t2)]">
            연결이 끊겼거나 잠시 응답이 없었어요. 푼 기록은 지워지지 않았어요 — 같은 받아쓰기를 다시 불러와 이어서 풀 수 있어요.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={retryRestore}
            disabled={restoring}
            aria-busy={restoring}
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-[var(--r-md)] px-4 font-display text-[13px] font-[700] text-[var(--ti)] shadow-[var(--sh-sm)] transition-transform hover:-translate-y-0.5 disabled:cursor-wait disabled:opacity-70 ${FOCUS_RING}`}
            style={{ background: `linear-gradient(135deg, ${DICTATION_ACCENT}, var(--p-dark))` }}
          >
            <RotateCw size={14} aria-hidden className={restoring ? 'animate-spin motion-reduce:animate-none' : undefined} />
            {restoring ? '다시 불러오는 중…' : '같은 받아쓰기 다시 불러오기'}
          </button>
          <a
            href={from ?? '/dictate'}
            className={`inline-flex min-h-[44px] items-center rounded-[var(--r-md)] border border-[var(--bd)] px-4 font-display text-[13px] font-[700] text-[var(--t1)] hover:bg-[var(--bg2)] ${FOCUS_RING}`}
          >
            {from ? '들어온 곳으로' : '받아쓰기로'}
          </a>
        </div>
      </div>
    )
  }

  // 세션 미발견 — DB 에도 문항이 없는 경우다(이 컬럼 이전 세션 · 비로그인 로컬 세션)
  if (status === 'not-found') {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-16 text-center">
        <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-[var(--bg2)] text-[var(--t2)]">
          <X size={22} />
        </span>
        <div>
          <h2 className="font-display text-[16px] font-[700] text-[var(--t1)]">
            진행 중이던 받아쓰기를 못 찾았어요
          </h2>
          <p className="mt-1.5 font-body text-[13px] leading-relaxed text-[var(--t2)]">
            지금 시작하는 받아쓰기는 어느 기기에서든 이어서 풀 수 있어요. 다만 2026년 8월
            이전에 시작한 세션은 이어받을 문항이 남아 있지 않습니다. 이미 푼 문항의 결과는
            기록에 남아 있으니 새로 시작하셔도 괜찮아요.
          </p>
        </div>
        <button
          type="button"
          onClick={() => router.push('/dictate')}
          className={`inline-flex h-11 items-center gap-2 rounded-[var(--r-md)] px-4 font-display text-[13px] font-[700] text-[var(--ti)] shadow-[var(--sh-sm)] transition-transform hover:-translate-y-0.5 ${FOCUS_RING}`}
          style={{ background: `linear-gradient(135deg, ${DICTATION_ACCENT}, var(--p-dark))` }}
        >
          받아쓰기로 돌아가기
          <ArrowRight size={14} />
        </button>
      </div>
    )
  }

  // 이어 받은 저장 시도 안내 — 실제 수만 말한다. 힌트 단계가 저장되지 않은 낱말은 이번 복습 일정에 넣지 않는다(T-0429)
  const restoredNotice =
    session && restoredCount > 0 ? (
      <p
        role="status"
        data-dictation-restored-notice
        className="break-keep rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg2)] px-3 py-2 font-body text-[12px] leading-relaxed text-[var(--t2)]"
      >
        이전에 저장된 {restoredCount}문항을 이어서 결과에 함께 셉니다.
        {unknownHintCount > 0 &&
          ` 그중 힌트를 쓴 문항은 힌트 단계가 남아 있지 않아, 그 안의 단어 ${unknownHintCount}개는 이번 복습 일정에 반영하지 않아요.`}
      </p>
    ) : null

  // 완주 저장 중 · 확정 실패 — 저장이 확인되기 전에는 결과 화면으로 넘어가지 않는다
  if (session && viewable && (finishing || finishFailed) && !isComplete) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-16 text-center" data-dictation-finish={finishFailed ? 'failed' : 'saving'}>
        {finishFailed ? (
          <>
            <div role="alert">
              <h2 className="break-keep font-display text-[16px] font-[700] text-[var(--t1)]">결과를 저장하지 못했어요</h2>
              <p className="mt-1.5 break-keep font-body text-[13px] leading-relaxed text-[var(--t2)]">
                푼 답은 이 화면에 그대로 있어요. 연결을 확인한 뒤 다시 저장해 주세요.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (usable()) retryFinish()
              }}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-[var(--r-md)] px-4 font-display text-[13px] font-[700] text-[var(--ti)] shadow-[var(--sh-sm)] ${FOCUS_RING}`}
              style={{ background: `linear-gradient(135deg, ${DICTATION_ACCENT}, var(--p-dark))` }}
            >
              다시 저장하기
              <ArrowRight size={14} aria-hidden />
            </button>
          </>
        ) : (
          <p role="status" className="break-keep font-body text-[14px] text-[var(--t2)]">
            결과를 저장하는 중...
          </p>
        )}
      </div>
    )
  }

  // 모든 문항이 이미 저장됐는데 완주 기록이 없다 — 마지막 문항을 다시 풀게 하지 않고, 누르면 저장된 결과로 마친다
  if (session && awaitingFinish && viewable) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-16 text-center" data-dictation-restore="all-attempted">
        <div>
          <h2 className="break-keep font-display text-[16px] font-[700] text-[var(--t1)]">
            {session.items.length}문항을 모두 풀었어요
          </h2>
          <p className="mt-1.5 break-keep font-body text-[13px] leading-relaxed text-[var(--t2)]">
            마치기 전에 화면이 닫혔어요. 저장된 답으로 결과를 정리할 수 있어요.
          </p>
        </div>
        {restoredNotice}
        <button
          type="button"
          onClick={() => {
            if (usable()) finishSaved()
          }}
          className={`inline-flex min-h-[44px] items-center gap-2 rounded-[var(--r-md)] px-4 font-display text-[13px] font-[700] text-[var(--ti)] shadow-[var(--sh-sm)] transition-transform hover:-translate-y-0.5 ${FOCUS_RING}`}
          style={{ background: `linear-gradient(135deg, ${DICTATION_ACCENT}, var(--p-dark))` }}
        >
          저장된 답으로 결과 보기
          <ArrowRight size={14} aria-hidden />
        </button>
      </div>
    )
  }

  if (!session || !currentItem) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 text-center font-body text-[14px] text-[var(--t2)]">
        불러오는 중...
      </div>
    )
  }

  const hintAllowed = session.config.hintsAllowed
  const hintShown = activeHint
    ? HINT_STAGES.find((s) => s.level === activeHint)?.show(
        currentItem.expectedText,
        currentItem.translation,
      )
    : null
  const targetCount = currentItem.targetWords.length

  return (
    <div
      className={`relative min-h-screen transition-colors duration-300 ${
        focusMode ? 'bg-[var(--bg2)]' : ''
      }`}
    >
      {focusMode && (
        <style jsx global>{`
          aside {
            opacity: 0.25 !important;
            transition: opacity 300ms;
          }
          aside:hover {
            opacity: 1 !important;
          }
        `}</style>
      )}

      {/* PC xl: 가운데 문항 칼럼 · 왼쪽 문항 지도(바깥 폭 1350) */}
      <div className="mx-auto xl:grid xl:max-w-[1350px] xl:grid-cols-[minmax(0,1fr)_minmax(0,768px)_minmax(0,1fr)] xl:items-start xl:gap-10 xl:px-6">
      <DictationItemMap
        total={session.items.length}
        current={session.currentIndex}
        contexts={session.items.map((it) => it.contextLabel ?? null)}
      />
      <div data-slot="dictation-column" className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-8 md:px-6 md:py-10 xl:px-0">
        {/* ─── Header ─── */}
        {/* 나가기는 세션 틀 오른쪽 위 「세션 닫기」가 맡는다(다른 세션과 같은 자리 · ?from= 또는 /dictate 복귀 — 2026-10-19).
            예전 화면 안 「나가기」(router.back)는 같은 일을 하는 두 번째 출구였다. 답안은 문항마다 이미 저장된다(persist.ts). */}
        <header className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate font-body text-[12px] text-[var(--t2)]">
              {currentItem.contextLabel ?? session.resourceTitle}
            </p>
            <div className="mt-1 flex items-center gap-2">
              <div className="h-1 flex-1 overflow-hidden rounded-full bg-[var(--bg3)]">
                <div
                  className="h-full rounded-full transition-[width] duration-300"
                  style={{
                    width: `${progress * 100}%`,
                    background: `linear-gradient(90deg, ${DICTATION_ACCENT}, var(--p-dark))`,
                  }}
                />
              </div>
              <span className="font-mono text-[11px] font-[700] tabular-nums text-[var(--t2)]">
                {session.currentIndex + 1} / {session.items.length}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setFocusMode((v) => !v)}
            aria-pressed={focusMode}
            className={`inline-flex h-11 items-center gap-1 rounded-[var(--r-md)] border px-3 font-display text-[12px] font-[600] transition-colors ${FOCUS_RING} ${
              focusMode
                ? 'border-[var(--p)] bg-[var(--p-light)] text-[var(--on-p-tint)]'
                : 'border-[var(--bd)] text-[var(--t2)] hover:bg-[var(--bg2)]'
            }`}
            title="Focus Mode (F)"
          >
            <Focus size={14} />
            Focus
          </button>
        </header>

        {restoredNotice}

        {/* ─── Audio Player ─── */}
        <section className="rounded-[var(--r-lg)] border border-[var(--bd)] bg-gradient-to-br from-[var(--bg)] to-[var(--bg2)] p-5 shadow-[var(--sh-sm)]">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                className="font-display text-[11px] font-[600] tracking-[0.04em]"
                style={{ color: DICTATION_ACCENT }}
              >
                듣고 받아쓰기
              </span>
              {currentItem.reason && (
                <span className="rounded-full bg-[var(--bg3)] px-2 py-1 font-body text-[10px] font-[600] text-[var(--t2)]">
                  {REASON_LABEL[currentItem.reason] ?? currentItem.reason}
                </span>
              )}
            </div>
            <span className="font-mono text-[11px] text-[var(--t2)]">
              {audio.preparing
                ? '음성 준비 중'
                : audio.isPlaying
                  ? `재생 중 ${audio.iteration}/${autoRepeat}`
                  : '대기'}
            </span>
          </div>

          {/* 영어 음성이 없는 기기 — 예전엔 여기서 안내만 하고 끝났다(무음).
              이제 해결책을 한 번 물어본다. 데이터 소모를 숨기지 않고 크기를 밝힌다. */}
          {/* 신경망 음성 내려받기에 실패하면 engine 은 neural 로 남은 채 시스템 음성으로 되돌아간다(neuralFailed) —
              그때도 영어 음성이 없으면 같은 무음이므로 같은 안내를 보인다(예전엔 engine==='system' 만 보여 숨겨졌다). */}
          {audio.englishVoiceAvailable === false && (audio.engine === 'system' || audio.neuralFailed) && (
            <div
              className="mb-3 rounded-[var(--r-md)] border border-[color-mix(in_srgb,var(--warning)_30%,transparent)] bg-[var(--warning-light)] px-3 py-3"
              role="status"
              data-dictation-no-english-voice={audio.neuralFailed ? 'neural-failed' : 'system'}
            >
              <p className="font-body text-[12px] leading-relaxed text-[var(--t2)]">
                {audio.neuralFailed
                  ? '읽어 줄 음성을 내려받지 못했고 이 기기에는 영어 음성이 없어 소리가 나지 않아요. 연결을 확인한 뒤 아래에서 다시 내려받거나, 기기의 음성(TTS) 설정에서 영어 음성을 추가해 주세요.'
                  : '이 기기에 영어 음성이 없어 소리가 나지 않아요. 기기의 음성(TTS) 설정에서 영어 음성을 추가하거나, 아래에서 읽어 줄 음성을 한 번 내려받을 수 있어요.'}
              </p>
              {audio.neuralSupported && (
                <button
                  type="button"
                  onClick={() => audio.chooseEngine('neural')}
                  className={`mt-2 inline-flex min-h-[44px] items-center gap-2 rounded-[var(--r-sm)] border border-[var(--bd)] bg-[var(--bg)] px-3 py-2 font-display text-[12px] font-[600] text-[var(--t1)] transition-colors hover:border-[var(--p)] hover:bg-[var(--p-light)] ${FOCUS_RING}`}
                >
                  <Download size={12} />
                  음성 내려받아 사용하기 (약 17MB · 한 번만)
                </button>
              )}
            </div>
          )}

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={audio.isPlaying ? stopAudio : playAudio}
              className={`inline-flex h-14 w-14 items-center justify-center rounded-full text-[var(--ti)] shadow-[var(--sh-md)] transition-transform active:scale-95 ${FOCUS_RING}`}
              style={{ background: `linear-gradient(135deg, ${DICTATION_ACCENT}, var(--p-dark))` }}
              aria-label={audio.isPlaying ? '정지' : '재생'}
            >
              {audio.isPlaying ? <Pause size={22} /> : <Play size={22} className="ml-1" />}
            </button>

            <button
              type="button"
              onClick={playOnce}
              className={`inline-flex h-11 items-center gap-2 rounded-[var(--r-md)] border border-[var(--bd)] px-3 font-display text-[12px] font-[600] text-[var(--t2)] transition-colors hover:bg-[var(--bg2)] ${FOCUS_RING}`}
              title="한 번만 재생 (Space)"
            >
              <RotateCw size={14} />
              1회
            </button>

            <div className="ml-auto flex items-center gap-1 rounded-[var(--r-md)] border border-[var(--bd)] p-1">
              {[0.5, 0.75, 0.85, 1.0, 1.25].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSpeed(s)}
                  aria-pressed={Math.abs(speed - s) < 0.01}
                  aria-label={`재생 속도 ${s}배`}
                  className={`min-h-[44px] min-w-[44px] rounded-[var(--r-sm)] px-2 py-1 font-mono text-[11px] font-[700] transition-colors ${FOCUS_RING} ${
                    Math.abs(speed - s) < 0.01
                      ? 'bg-[var(--p)] text-[var(--on-p)]'
                      : 'text-[var(--t2)] hover:bg-[var(--bg2)]'
                  }`}
                >
                  {s}x
                </button>
              ))}
            </div>
          </div>

          {audio.speechFailed && !audio.isPlaying && (
            <p
              role="status"
              data-testid="dictation-speech-failed"
              className="mt-2 break-keep font-body text-[12px] text-[var(--t2)]"
            >
              이 기기 음성으로 문장을 읽지 못했어요. 재생 버튼이나 Space 를 눌러 다시 들어 보세요.
            </p>
          )}

          {/* 목소리 선택 — 기본은 시스템 음성(속도를 낮춰도 음높이가 보존된다).
              신경망 음성은 기기에 영어 음성이 없거나, 늘 같은 목소리로 듣고 싶을 때. */}
          {audio.neuralSupported && (
            <div className="mt-3 flex items-center gap-2">
              <span className="font-body text-[11px] text-[var(--t2)]">목소리</span>
              {(
                [
                  { id: 'system' as const, label: '기기 음성' },
                  { id: 'neural' as const, label: '내려받은 음성' },
                ]
              ).map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => {
                    audio.stop()
                    audio.chooseEngine(v.id)
                  }}
                  aria-pressed={audio.engine === v.id}
                  className={`min-h-[44px] rounded-[var(--r-sm)] border px-3 py-1 font-display text-[11px] font-[600] transition-colors duration-[var(--dur-normal)] ${FOCUS_RING} ${
                    audio.engine === v.id
                      ? 'border-[var(--p)] bg-[var(--p-light)] text-[var(--on-p-tint)]'
                      : 'border-[var(--bd)] text-[var(--t2)] hover:bg-[var(--bg2)]'
                  }`}
                >
                  {v.label}
                </button>
              ))}
              {audio.neuralFailed && (
                <span className="font-body text-[11px] italic text-[var(--t2)]">
                  내려받기에 실패해 기기 음성으로 읽고 있어요
                </span>
              )}
            </div>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[var(--t2)]">
            <kbd className="rounded bg-[var(--bg3)] px-2 py-1 font-mono">Space</kbd>
            <span>재생</span>
            <span className="opacity-50">·</span>
            <kbd className="rounded bg-[var(--bg3)] px-2 py-1 font-mono">1-5</kbd>
            <span>속도</span>
            <span className="opacity-50">·</span>
            <kbd className="rounded bg-[var(--bg3)] px-2 py-1 font-mono">F</kbd>
            <span>Focus</span>
            <span className="opacity-50">·</span>
            <kbd className="rounded bg-[var(--bg3)] px-2 py-1 font-mono">Enter</kbd>
            <span>제출</span>
          </div>
        </section>

        {/* ─── 입력 / 피드백 ─── */}
        {!outcome ? (
          <section className="rounded-[var(--r-lg)] border border-[var(--bd)] bg-[var(--bg)] p-5 shadow-[var(--sh-sm)]">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="font-display text-[14px] font-[700] text-[var(--t1)]">
                들은 내용을 받아써 보세요
              </h3>
              {/* 어떤 단어인지는 알려주지 않는다 — 개수만으로 주의를 모은다 */}
              {targetCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--p-light)] px-3 py-1 font-body text-[11px] font-[600] text-[var(--on-p-tint)]">
                  <Gwonjeom size={11} />내 단어 {targetCount}개 포함
                </span>
              )}
            </div>

            {hintShown && (
              <div className="mb-3 rounded-[var(--r-md)] bg-[var(--active-light)] px-4 py-3">
                <p className="mb-1 flex items-center gap-1 font-display text-[11px] font-[700] uppercase tracking-wider text-[var(--active)]">
                  <Lightbulb size={11} />
                  Hint Level {activeHint}
                </p>
                <p
                  className={`font-body ${
                    activeHint === 3
                      ? 'text-[14px] text-[var(--t1)]'
                      : 'font-mono text-[16px] tracking-wider text-[var(--t1)]'
                  }`}
                >
                  {hintShown}
                </p>
                {/* 정답을 연 순간 인출은 없었다 — 그 사실을 숨기지 않는다(targets.ts 등급 규칙) */}
                {activeHint === 4 && targetCount > 0 && (
                  <p className="mt-1.5 font-body text-[11px] italic text-[var(--t2)]">
                    정답을 봤으니 이 문장의 단어는 복습 큐에 그대로 남겨둘게요.
                  </p>
                )}
              </div>
            )}

            <textarea
              ref={inputRef}
              value={userInput}
              onChange={(e) => setUserInput(e.target.value)}
              placeholder="듣고 영어로 받아써보세요..."
              aria-label="받아쓴 내용"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              rows={3}
              className="w-full resize-none rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] px-4 py-3 font-english text-[18px] leading-relaxed text-[var(--t1)] focus:border-[var(--bdf)] focus:outline-none focus:ring-2 focus:ring-[color-mix(in_srgb,var(--p)_20%,transparent)]"
              style={{ fontFamily: 'Lora, serif' }}
            />

            {hintAllowed && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="font-body text-[11px] text-[var(--t2)]">힌트:</span>
                {HINT_STAGES.map((stage) => {
                  const used = usedHints.includes(stage.level)
                  return (
                    <button
                      key={stage.level}
                      type="button"
                      onClick={() => handleHint(stage.level)}
                      aria-pressed={activeHint === stage.level}
                      className={`min-h-[44px] rounded-[var(--r-sm)] border px-3 py-1 font-display text-[11px] font-[600] transition-colors ${FOCUS_RING} ${
                        activeHint === stage.level
                          ? 'border-[var(--active)] bg-[var(--active-light)] text-[var(--active)]'
                          : used
                            ? 'border-[var(--bd)] bg-[var(--bg2)] text-[var(--t2)]'
                            : 'border-[var(--bd)] text-[var(--t2)] hover:bg-[var(--bg2)]'
                      }`}
                    >
                      {stage.name}
                    </button>
                  )
                })}
              </div>
            )}

            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={handleSubmit}
                disabled={userInput.trim().length === 0}
                className={`flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-[var(--r-md)] py-3 font-display text-[13px] font-[700] text-[var(--ti)] shadow-[var(--sh-sm)] transition-all hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS_RING}`}
                style={{ background: `linear-gradient(135deg, ${DICTATION_ACCENT}, var(--p-dark))` }}
              >
                제출
                <ArrowRight size={14} />
              </button>
              <button
                type="button"
                onClick={handleSkip}
                className={`inline-flex min-h-[44px] items-center gap-1 rounded-[var(--r-md)] border border-[var(--bd)] px-4 font-display text-[12px] font-[600] text-[var(--t2)] transition-colors hover:bg-[var(--bg2)] ${FOCUS_RING}`}
              >
                <SkipForward size={14} />
                건너뛰기
              </button>
            </div>
          </section>
        ) : (
          <FeedbackSection
            outcome={outcome}
            expected={currentItem.expectedText}
            previousAccuracy={currentItem.previousAccuracy}
            translation={currentItem.translation}
            showTranslation={showTranslation}
            onToggleTranslation={() => setShowTranslation((v) => !v)}
            onNext={handleNext}
            onPlayAgain={playOnce}
            isLast={session.currentIndex >= session.items.length - 1}
          />
        )}
      </div>
      </div>
    </div>
  )
}

// ── 피드백 ────────────────────────────────────────────────────────

function FeedbackSection({
  outcome,
  expected,
  previousAccuracy,
  translation,
  showTranslation,
  onToggleTranslation,
  onNext,
  onPlayAgain,
  isLast,
}: {
  outcome: SubmitOutcome
  expected: string
  previousAccuracy?: number
  translation?: string
  showTranslation: boolean
  onToggleTranslation: () => void
  onNext: () => void
  onPlayAgain: () => void
  isLast: boolean
}) {
  const { result, targetHits, targetMisses } = outcome
  const accColor =
    result.accuracy >= 90
      ? 'var(--success)'
      : result.accuracy >= 70
        ? 'var(--p)'
        : 'var(--warning)'

  return (
    // 제출하면 이 섹션이 입력창을 **대체**한다. 라이브 리전이 없으면 화면 판독기 사용자에게는
    // 아무 일도 일어나지 않은 것과 같다 — 정확도도, 어떤 단어를 놓쳤는지도 전달되지 않는다.
    // `polite` 인 이유: 채점은 학습자가 방금 한 행동의 결과라 끼어들 필요가 없다.
    <section
      role="status"
      aria-live="polite"
      className="rounded-[var(--r-lg)] border border-[var(--bd)] bg-[var(--bg)] p-5 shadow-[var(--sh-sm)]"
    >
      {/* 숫자·색만으로 결과를 말하지 않는다 — 판독기에는 한 문장으로 요약해 준다 */}
      <p className="sr-only">
        정확도 {Math.round(result.accuracy)}퍼센트.
        {targetHits.length > 0 && ` 내 단어 ${targetHits.length}개를 잡았어요.`}
        {targetMisses.length > 0 && ` ${targetMisses.length}개는 놓쳤어요.`}
      </p>
      <header className="mb-3 flex items-center justify-between">
        <h3 className="font-display text-[14px] font-[700] text-[var(--t1)]">결과</h3>
        <span
          className="font-mono text-[24px] font-[800] tabular-nums"
          style={{ color: accColor }}
        >
          {Math.round(result.accuracy)}%
        </span>
      </header>

      <p className="mb-3 font-body text-[13px] italic text-[var(--t2)]">{result.feedback}</p>

      {/* 재도전 문장 — 숫자 두 개가 나란히 놓일 때만 성장이 눈에 보인다 */}
      {previousAccuracy != null && (
        <div className="mb-3 flex items-center gap-2 rounded-[var(--r-md)] bg-[var(--bg2)] px-3 py-2">
          <span className="font-mono text-[13px] font-[700] tabular-nums text-[var(--t3)]">
            {Math.round(previousAccuracy)}%
          </span>
          <ArrowRight size={13} className="text-[var(--t3)]" />
          <span
            className="font-mono text-[15px] font-[800] tabular-nums"
            style={{ color: result.accuracy >= previousAccuracy ? 'var(--success)' : 'var(--t2)' }}
          >
            {Math.round(result.accuracy)}%
          </span>
          <span className="font-body text-[11px] text-[var(--t2)]">
            {result.accuracy >= previousAccuracy + 10
              ? '지난번보다 또렷하게 들었어요'
              : result.accuracy >= previousAccuracy
                ? '지난번만큼 들었어요'
                : '이 문장은 조금 더 만나야겠어요'}
          </span>
        </div>
      )}

      {/* 타깃 단어 결과 — 이 문장이 무엇을 훈련했는지 지금 밝힌다 */}
      {(targetHits.length > 0 || targetMisses.length > 0) && (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-[var(--r-md)] bg-[var(--bg2)] px-3 py-3">
          <span className="mr-1 font-body text-[11px] font-[600] text-[var(--t2)]">
            이 문장의 내 단어
          </span>
          {targetHits.map((w) => (
            <span
              key={`hit-${w}`}
              className="inline-flex items-center gap-1 rounded-full bg-[var(--success-light)] px-3 py-1 font-english text-[12px] font-[600] text-[var(--success)]"
            >
              ✓ {w}
            </span>
          ))}
          {targetMisses.map((w) => (
            <span
              key={`miss-${w}`}
              className="inline-flex items-center gap-1 rounded-full bg-[var(--warning-light)] px-3 py-1 font-english text-[12px] font-[600] text-[var(--warning-ink)]"
            >
              ↻ {w}
            </span>
          ))}
        </div>
      )}

      {/* 단어별 시각 피드백 */}
      <div className="mb-3 rounded-[var(--r-md)] bg-[var(--bg2)] p-3 font-english text-[16px] leading-relaxed">
        {result.wordResults.map((w, idx) => (
          <WordChip key={idx} word={w} />
        ))}
      </div>

      <WordStatusLegend statuses={new Set(result.wordResults.map((w) => w.status))} />

      <div className="mb-3 rounded-[var(--r-md)] border border-[var(--success-light)] bg-[color-mix(in_srgb,var(--success-light)_30%,transparent)] px-3 py-2">
        <p className="mb-1 font-display text-[10px] font-[700] uppercase tracking-wider text-[var(--success)]">
          정답
        </p>
        <p className="font-english text-[15px] text-[var(--t1)]">{expected}</p>
      </div>

      {translation && (
        <div className="mb-3">
          <button
            type="button"
            onClick={onToggleTranslation}
            className={`inline-flex min-h-[44px] items-center gap-1 rounded-[var(--r-sm)] font-body text-[11px] text-[var(--p)] hover:underline ${FOCUS_RING}`}
          >
            {showTranslation ? <EyeOff size={12} /> : <Eye size={12} />}
            {showTranslation ? '번역 숨기기' : '한국어 번역 보기'}
          </button>
          {showTranslation && (
            <p className="mt-1 font-body text-[13px] italic text-[var(--t2)]">{translation}</p>
          )}
        </div>
      )}

      {result.errorPatterns.length > 0 && (
        <div className="mb-4">
          <h4 className="mb-2 font-display text-[11px] font-[700] uppercase tracking-wider text-[var(--t2)]">
            발견된 패턴
          </h4>
          <ul className="space-y-1.5">
            {result.errorPatterns.slice(0, 3).map((p, i) => (
              <li
                key={i}
                className="rounded-[var(--r-sm)] border border-[var(--bd)] bg-[var(--bg2)] px-3 py-2"
              >
                <p className="font-body text-[12px] font-[600] text-[var(--t1)]">
                  {p.description} ({p.frequency}회)
                </p>
                <p className="font-body text-[11px] text-[var(--t2)]">{p.suggestion}</p>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex gap-2">
        <button
          type="button"
          onClick={onPlayAgain}
          className={`inline-flex min-h-[44px] items-center gap-1 rounded-[var(--r-md)] border border-[var(--bd)] px-3 py-2 font-display text-[12px] font-[600] text-[var(--t2)] transition-colors hover:bg-[var(--bg2)] ${FOCUS_RING}`}
        >
          <RotateCw size={12} />
          다시 듣기
        </button>
        <button
          type="button"
          onClick={onNext}
          className={`flex flex-1 items-center justify-center gap-2 rounded-[var(--r-md)] py-2 font-display text-[13px] font-[700] text-[var(--ti)] shadow-[var(--sh-sm)] transition-transform hover:-translate-y-0.5 ${FOCUS_RING}`}
          style={{ background: `linear-gradient(135deg, ${DICTATION_ACCENT}, var(--p-dark))` }}
        >
          {isLast ? '마치기' : '다음'}
          <ArrowRight size={14} />
        </button>
      </div>
    </section>
  )
}

// 단어 채점 상태별 스타일 — 색 + 밑줄/취소선/테두리로 색맹 대응 (색상 단독 전달 금지)
const WORD_STATUS_STYLES: Record<WordResult['status'], string> = {
  correct: 'text-[var(--success)] bg-[color-mix(in_srgb,var(--success-light)_40%,transparent)]',
  misspelled: 'text-[var(--warning)] bg-[color-mix(in_srgb,var(--warning-light)_40%,transparent)] underline decoration-wavy',
  wrong: 'text-[var(--error-ink)] bg-[color-mix(in_srgb,var(--error-light)_40%,transparent)] line-through',
  missing: 'text-[var(--error-ink)] border border-dashed border-[var(--error)]',
  extra: 'text-[var(--warning)] line-through opacity-60',
}

const WORD_STATUS_LABELS: Record<WordResult['status'], string> = {
  correct: '정답',
  misspelled: '철자',
  wrong: '오답',
  missing: '누락',
  extra: '불필요',
}

const WORD_STATUS_ORDER: WordResult['status'][] = [
  'correct',
  'misspelled',
  'wrong',
  'missing',
  'extra',
]

function WordStatusLegend({ statuses }: { statuses: Set<WordResult['status']> }) {
  const items = WORD_STATUS_ORDER.filter((s) => statuses.has(s))
  if (items.length === 0) return null
  return (
    <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2">
      {items.map((s) => (
        <span key={s} className="inline-flex items-center gap-2">
          <span
            aria-hidden="true"
            className={`inline-block rounded px-2 py-1 font-english text-[11px] ${WORD_STATUS_STYLES[s]}`}
          >
            Aa
          </span>
          <span className="font-body text-[11px] text-[var(--t2)]">{WORD_STATUS_LABELS[s]}</span>
        </span>
      ))}
    </div>
  )
}

function WordChip({ word }: { word: WordResult }) {
  const display = word.status === 'missing' ? word.expected : word.actual

  return (
    <span
      className={`mr-1 inline-block rounded px-2 py-1 font-english ${WORD_STATUS_STYLES[word.status]}`}
      title={
        word.status === 'misspelled' || word.status === 'wrong'
          ? `정답: ${word.expected}`
          : undefined
      }
    >
      {display || '—'}
    </span>
  )
}
