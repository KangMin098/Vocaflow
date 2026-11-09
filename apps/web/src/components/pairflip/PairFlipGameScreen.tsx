// apps/web/src/components/pairflip/PairFlipGameScreen.tsx
// 게임 화면 통합 — HUD + Grid + Feedback + Mascot + Progress
// 라우트가 */play 패턴이라 SessionFrame 의 isFullScreenRoute 도 적용됨 (사이드바·FlowNav 자동 숨김).

'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useRef, useState } from 'react'

import { useSessionProgress } from '@/components/layout/SessionFrame'
import { usePairFlipSession } from '@/hooks/usePairFlipSession'
import type { ContentRef } from '@/lib/content/content-ref'
import { recordGameScore } from '@/lib/scores/record-score'
import { flushOnLeave, flushPendingSession } from '@/lib/srs/flush-session'
import { useSrsFlushOnLeave } from '@/hooks/useSrsFlushOnLeave'
import { pushOwnedResult } from '@/lib/srs/push-owned'
import { useStoryAuthGuard, type StoryAuthSource } from '@/components/library/story/use-story-auth-guard'
import { GameIdentityNotice } from '@/components/game/GameIdentityNotice'

import type { PairFlipMockWord } from './mock-data'
import { PAIRFLIP_LEVELS, STORAGE_KEYS } from './constants'
import { PairFlipFeedback } from './PairFlipFeedback'
import { PairFlipGrid } from './PairFlipGrid'
import { PairFlipHUD } from './PairFlipHUD'
import { PairFlipMascot } from './PairFlipMascot'
import { PairFlipProgress } from './PairFlipProgress'
import type {
  PairFlipConfig,
  PairFlipResultData,
} from './types'

interface GameScreenProps {
  config: PairFlipConfig
  /** 실 단어 페어 (SRS 큐). 부족하면 hook 이 mock 폴백 — 그 경우 영속화 skip. */
  pairs?: PairFlipMockWord[]
  /**
   * 무엇으로 학습했나 — `?set=`/`?text=` 계획 launch 면 그 자료, 없으면 내 복습 큐.
   * mock 폴백 판에는 실리지 않는다(아래 onComplete 참조).
   */
  content?: ContentRef
  /**
   * 이 판의 주인 — 짝 단어를 **실제로 읽은** 사용자(로그인 없음 = null). 화면 · 기록 경계가 여기에 결속한다
   * (게임 판과 같은 규칙: lib/game/use-session-recorder). 권한 증명이 아니다(서버 getUser · RLS 유지).
   */
  viewerId: string | null
  /** 시험 · 하네스 주입(없으면 실제 브라우저 세션) */
  authSource?: StoryAuthSource
  /** 시험 · 하네스 주입 — 점수 기록 대역(없으면 실제 recordGameScore) */
  recordScoreImpl?: typeof recordGameScore
}

export function PairFlipGameScreen({ config, pairs, content, viewerId, authSource, recordScoreImpl }: GameScreenProps) {
  const writeScore = recordScoreImpl ?? recordGameScore
  const router = useRouter()
  // ── 판 주인 결속 ── 다른 탭 로그인 · 로그아웃 · 재확인 중(checking)에는 카드 · 힌트 · 완료 기록 · 이동 · 중도 점수를 하지 않는다.
  //   전역 대기열 주인(queueOwner)은 계정 전환을 따라가므로, 주인이 바뀐 뒤 push 하면 A 의 평가가 B 의 큐가 된다 — 그래서 push 전에도 본다.
  const { guard, status: authStatus } = useStoryAuthGuard(viewerId, authSource)
  const guardRef = useRef(guard)
  guardRef.current = guard
  const usable = () => guardRef.current.status === 'same'
  const [feedback, setFeedback] = useState<{ type: 'success' | 'fail' | null; combo: number }>({
    type: null,
    combo: 0,
  })

  // 판을 다 못 맞추고 떠나도 그때까지 맞춘 짝의 평가는 남는다 — 서버가 멱등하다.
  const preparationBlockedRef = useRef(false)

  /** 완주로 점수를 남겼는가 — 아래 언마운트 기록이 같은 판을 두 번 적지 않게 한다. */
  const completedRef = useRef(false)

  // 확인 중에 끝난 판(이미 진행 중이던 짝 전이 등)은 붙잡아 두었다가 같은 사람으로 다시 확인되면 처리한다 · 바뀌면 버린다
  const pendingCompleteRef = useRef<PairFlipResultData | null>(null)
  // 맞춘 짝의 FSRS 평가를 판 주인 몫으로 대기열에 넣는다 — 완주와 중도 이탈이 같은 경로를 쓴다
  const pushPairResults = (pairResults: PairFlipResultData['pairResults']) => {
    for (const pr of pairResults) {
      pushOwnedResult({
        cardId: pr.pairId, // = vocabularies.id
        word: pr.word,
        cardUpdate: {}, // flush 가 서버에서 재계산 — cardUpdate 미사용
        rating: pr.fsrsRating,
        reviewedAt: new Date(pr.matchedAt).toISOString(),
        module: 'pairflip',
      }, viewerId, () => guardRef.current.status === 'same')
    }
  }
  const onComplete = useRef((result: PairFlipResultData) => {
    if (preparationBlockedRef.current) return
    // 바뀐 · 확인 중인 판의 완료는 기록하지 않고 결과 화면으로도 옮기지 않는다(저장 성공으로 치지 않는다)
    if (!usable()) {
      if (guardRef.current.status === 'checking') pendingCompleteRef.current = result
      return
    }
    completedRef.current = true
    // 실 페어(레벨 pairCount 이상) 사용 시에만 매칭 결과를 FSRS 큐에 적재 → flush(서버 권위 재계산).
    // mock 폴백이면 word lookup 이 사용자 vocab 과 매칭되지 않아 skip 되므로 push 자체를 생략.
    const levelPairCount = PAIRFLIP_LEVELS.find((l) => l.id === config.level)?.pairCount ?? 0
    const usingReal = !!pairs && pairs.length >= levelPairCount
    // 대기열 주인이 판 주인과 같을 때만 넣는다 · 아직 미정이면 정해진 뒤 같을 때(push-owned) — 다르면 넣지 않는다
    if (usingReal) {
      pushPairResults(result.pairResults)
      void flushPendingSession()
    }

    // 게임 점수 기록 (scores) — 실/mock 페어 무관 게임 성과. fire-and-forget(흐름 비차단).
    //
    // 예전엔 여기서 supabase 로 **직접 INSERT** 했다. 그래서 recordGameScore 가 중앙에서 붙여주는
    // content_ref 3컬럼을 못 받았고, PairFlip 세션은 "어떤 자료로 했는지 모르는 기록" 으로만
    // 남았다(실측: pairflip 2행 모두 content_type NULL). 다른 6개 경로가 다 중앙 헬퍼를
    // 쓰는데 이 하나만 우회하고 있었다 — 새 컬럼이 생길 때 조용히 빠지는 건 언제나 이 경로다.
    void writeScore({
      expectedUserId: viewerId,
      module: 'pairflip',
      score: result.score,
      totalQuestions: result.totalPairs,
      correctCount: result.matchedPairs,
      accuracy:
        result.totalPairs > 0 ? Math.round((result.matchedPairs / result.totalPairs) * 100) : 0,
      durationSeconds: Math.round(result.durationMs / 1000),
      // mock 폴백이면 귀속시키지 않는다 — 그 판은 그 자료의 단어로 한 것이 아니다.
      // (아케이드가 demo 스코프를 귀속에서 빼는 것과 같은 규칙. 귀속시키면 "이 도서로
      //  학습했다" 는 집계가 실제로 만난 적 없는 단어까지 세게 된다.)
      ...(usingReal && content ? { content } : {}),
      metadata: {
        maxCombo: result.maxCombo,
        hintsUsed: result.hintsUsed,
        totalAttempts: result.totalAttempts,
        level: result.level,
        mode: result.mode,
        phase: result.phase,
        // 귀속을 뺀 이유를 남긴다 — 나중에 "왜 이 행만 자료 미상인가" 를 답할 수 있게.
        mockFallback: !usingReal,
      },
    })

    try {
      // 결과(학습한 단어 · 뜻 포함)에 판의 주인을 붙인다 — 결과 화면은 지금 브라우저 신원이 이 주인일 때만 보인다
      sessionStorage.setItem(STORAGE_KEYS.result, JSON.stringify({ ...result, owner: viewerId }))
    } catch {
      /* noop */
    }
    // 약간의 지연으로 마지막 매칭 애니메이션 완료 후 이동
    setTimeout(() => {
      // 그 사이 계정이 바뀌었으면 옮기지 않는다(안내 화면이 남는다)
      if (usable() && !preparationBlockedRef.current) router.replace('/pairflip/results')
    }, 1400)
  }).current

  const { session, preparationBlocked, config: levelConfig, remainingTime, handleCardClick: rawCardClick, useHint: rawUseHint } =
    usePairFlipSession({
      level: config.level,
      mode: config.mode,
      pairs,
      onComplete,
      // 같은 사람으로 확인되지 않은 동안(checking · changed) 시간을 쓰지 않는다
      paused: authStatus !== 'same',
    })
  preparationBlockedRef.current = preparationBlocked
  useSrsFlushOnLeave(!preparationBlocked)
  // 입력은 **실행 시점**에 경계를 읽는다 — 화면이 안내로 바뀐 뒤 남은 옛 콜백(이미 잡힌 이벤트)이 판을 바꾸지 않게
  //   (Codex 반례 2026-10-27: checking 중 옛 카드 콜백 두 번 → 같은 A 확인 뒤 매칭 0→2)
  const handleCardClick: typeof rawCardClick = (...args) => {
    if (usable()) rawCardClick(...args)
  }
  const useHint: typeof rawUseHint = (...args) => (usable() ? rawUseHint(...args) : undefined) as ReturnType<typeof rawUseHint>
  useEffect(() => {
    if (preparationBlocked) { pendingCompleteRef.current = null; return }
    if (authStatus === 'same' && pendingCompleteRef.current) {
      const r = pendingCompleteRef.current
      pendingCompleteRef.current = null
      onComplete(r)
    } else if (authStatus === 'changed') pendingCompleteRef.current = null
  }, [authStatus, onComplete, preparationBlocked])

  // ── 리소스 컨텍스트 + 진행도를 SessionFrame 셸에 주입 ─────────
  // Phase 2: WordVault 컬렉션 연동 시 resource label/position 동적 반영
  // ── 중도 이탈 점수 (2026-09-05) ────────────────────────────────────
  // `onComplete` 는 **판을 다 맞췄을 때만** 불린다. 8쌍 중 5쌍을 맞추고 ✕·Esc·뒤로가기로
  // 나가면 그 판의 `scores` 행이 남지 않았다(FSRS 평가도 이 언마운트 정리에서 넣는다).
  // 아케이드 19종은 `useGameSessionRecorder` 가 언마운트에서 flush 하는데, PairFlip 만 셸 밖
  // 형제라 그 훅을 안 거친다 — 같은 규칙을 여기서 지킨다: 화면이 사라지면 그때까지를 남긴다.
  // 완주한 판은 `onComplete` 가 이미 남겼으므로 두 번 적지 않는다.
  const sessionRef = useRef(session)
  sessionRef.current = session
  useEffect(
    () => () => {
      const s = sessionRef.current
      if (preparationBlockedRef.current || completedRef.current || s.matchedPairs === 0 || !usable()) return
      const levelPairCount = PAIRFLIP_LEVELS.find((l) => l.id === config.level)?.pairCount ?? 0
      const usingReal = !!pairs && pairs.length >= levelPairCount
      // 중도 이탈 판의 맞춘 짝도 FSRS 에 남긴다 — 예전엔 완주(onComplete)에서만 넣어 이탈 시 평가가 사라졌다.
      //   useSrsFlushOnLeave 의 언마운트 flush 는 이 정리보다 먼저 돌므로 넣은 뒤 한 번 더 보낸다(서버 멱등).
      if (usingReal && s.pairResults.length > 0) {
        pushPairResults(s.pairResults)
        flushOnLeave()
      }
      void writeScore({
        expectedUserId: viewerId,
        module: 'pairflip',
        score: s.score,
        totalQuestions: levelPairCount,
        correctCount: s.matchedPairs,
        accuracy: levelPairCount > 0 ? Math.round((s.matchedPairs / levelPairCount) * 100) : 0,
        durationSeconds: Math.round((Date.now() - s.startedAt) / 1000),
        ...(usingReal && content ? { content } : {}),
        metadata: {
          maxCombo: s.maxCombo,
          hintsUsed: s.hintsUsed,
          totalAttempts: s.totalAttempts,
          level: config.level,
          mode: config.mode,
          partial: true,
          mockFallback: !usingReal,
        },
      })
    },
    // 언마운트 한 번만 — 값은 ref 로 읽는다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )

  const { setProgress } = useSessionProgress()
  useEffect(() => {
    const lvl = PAIRFLIP_LEVELS.find((l) => l.id === config.level)
    setProgress({
      current: session.matchedPairs,
      total: levelConfig.pairCount,
      resource: {
        type: 'vocab',
        label: '내 단어 자산',
        position: lvl ? `${lvl.label} · ${lvl.cardCount}장` : undefined,
        href: '/wordvault',
      },
    })
    return () => setProgress(null)
  }, [config.level, session.matchedPairs, levelConfig.pairCount, setProgress])

  // phase 변화에 따른 feedback 트리거
  const prevPhaseRef = useRef(session.phase)
  useEffect(() => {
    const prev = prevPhaseRef.current
    if (prev !== 'matched' && session.phase === 'matched') {
      setFeedback({ type: 'success', combo: session.combo })
    } else if (prev !== 'mismatched' && session.phase === 'mismatched') {
      setFeedback({ type: 'fail', combo: 0 })
    }
    prevPhaseRef.current = session.phase
  }, [session.phase, session.combo])

  // feedback 자동 reset
  useEffect(() => {
    if (feedback.type) {
      const t = setTimeout(() => setFeedback({ type: null, combo: 0 }), 1100)
      return () => clearTimeout(t)
    }
  }, [feedback.type])

  const mascotMood = useMemo(() => {
    if (session.phase === 'matched' && session.combo >= 5) return 'cheer' as const
    if (session.phase === 'matched') return 'happy' as const
    return 'idle' as const
  }, [session.phase, session.combo])

  // 계정 경계 — 같은 사람으로 긍정 확인될 때만 카드 · 힌트 · 입력을 그린다
  if (authStatus !== 'same') return <GameIdentityNotice status={authStatus} />
  if (preparationBlocked) return (
    <main data-testid="pairflip-cue-preparation" className="flex min-h-screen flex-col items-center justify-center gap-5 px-6 text-center break-keep">
      <h1 className="text-xl font-semibold">뜻으로 구별할 수 있는 카드가 부족해요</h1>
      <p className="text-[var(--t2)]">다른 단어 모음을 선택해 다시 준비해 주세요.</p>
      <button type="button" onClick={() => router.push('/pairflip')} className="min-h-11 rounded-lg border px-5 py-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4">단어 모음으로 돌아가기</button>
    </main>
  )

  return (
    <div
      className="flex min-h-screen flex-col"
      style={{
        background:
          'linear-gradient(180deg, #FFFBF5 0%, #FEF6E1 55%, #FDE9C2 100%)',
      }}
    >
      <PairFlipHUD
        remainingTime={remainingTime}
        totalTime={levelConfig.timeLimit}
        score={session.score}
        combo={session.combo}
        hintsUsed={session.hintsUsed}
        onUseHint={useHint}
      />

      <main className="flex-1 px-3 py-6 md:px-6 md:py-10">
        <PairFlipGrid
          cards={session.cards}
          gridCols={levelConfig.gridCols}
          onCardClick={handleCardClick}
        />
      </main>

      {/* 우하단 마스코트 */}
      <div className="pointer-events-none fixed bottom-16 right-4 z-20">
        <PairFlipMascot mood={mascotMood} size={72} />
      </div>

      <PairFlipFeedback type={feedback.type} combo={feedback.combo} />

      <PairFlipProgress
        matchedPairs={session.matchedPairs}
        totalPairs={levelConfig.pairCount}
      />
    </div>
  )
}
