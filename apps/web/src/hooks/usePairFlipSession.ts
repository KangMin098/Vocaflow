// apps/web/src/hooks/usePairFlipSession.ts
// PairFlip 세션 상태 머신 — 카드 클릭, 매칭 검증, 콤보, 점수, 타이머

'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import {
  PAIRFLIP_LEVELS,
  PAIRFLIP_SCORE,
  getComboMultiplier,
  pairAttemptsToFSRSRating,
} from '@/components/pairflip/constants'
import { buildPairFlipCards, MOCK_PAIRS, type PairFlipMockWord } from '@/components/pairflip/mock-data'
import { pairFlipPoolIdentity, selectCueSafePairs } from '@/components/pairflip/cue-safe-board'
import { PF_DIMS } from '@/components/pairflip/theme'
import type {
  PairFlipLevel,
  PairFlipMode,
  PairFlipPairResult,
  PairFlipPhase,
  PairFlipResultData,
  PairFlipSession,
} from '@/components/pairflip/types'

interface UsePairFlipSessionOptions {
  level: PairFlipLevel
  mode: PairFlipMode
  /**
   * 실 단어 페어 (사용자 SRS 큐). 미지정 또는 부족하면 MOCK_PAIRS 폴백.
   * pairId = vocabularies.id → onComplete 영속화 lookup 에 사용.
   */
  pairs?: PairFlipMockWord[]
  onComplete?: (result: PairFlipResultData) => void
  /** true 면 남은 시간이 줄지 않는다 — 계정 재확인 중(checking)처럼 판을 보여 주지 않는 동안 판을 소모하지 않게 */
  paused?: boolean
}

export function usePairFlipSession({ level, mode, pairs, onComplete, paused = false }: UsePairFlipSessionOptions) {
  const config = useMemo(
    () => PAIRFLIP_LEVELS.find((l) => l.id === level) ?? PAIRFLIP_LEVELS[1],
    [level],
  )

  // 초기 카드 — pair 수만큼 추출 후 셔플.
  // 실 페어가 레벨 pairCount 이상이면 실데이터, 아니면 mock 폴백(win-condition 보존).
  const source = pairs && pairs.length >= config.pairCount ? pairs : MOCK_PAIRS
  const poolIdentity = pairFlipPoolIdentity(source, level, mode)
  const preparedPairs = useMemo(() => selectCueSafePairs(source, config.pairCount),
    // Value identity intentionally catches mutated pools and preserves equivalent rerenders.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [poolIdentity, config.pairCount])
  const initialCards = useMemo(() => buildPairFlipCards(preparedPairs), [preparedPairs])

  const [session, setSession] = useState<PairFlipSession>(() => ({
    level,
    mode,
    cards: initialCards,
    startedAt: Date.now(),
    matchedPairs: 0,
    totalAttempts: 0,
    combo: 0,
    maxCombo: 0,
    hintsUsed: 0,
    score: 0,
    phase: 'idle',
    selectedCardIds: [],
    pairResults: [],
  }))

  const [remainingTime, setRemainingTime] = useState(config.timeLimit)
  const completedRef = useRef(false)
  const boundPool = useRef(poolIdentity)
  const invalidated = useRef(false)
  if (boundPool.current !== poolIdentity) invalidated.current = true
  const preparationBlocked = preparedPairs.length !== config.pairCount || invalidated.current
  const activeRef = useRef(!preparationBlocked && !paused)
  activeRef.current = !preparationBlocked && !paused
  useEffect(() => {
    activeRef.current = !preparationBlocked && !paused
    return () => { activeRef.current = false }
  }, [preparationBlocked, paused])
  // A temporary account check blocks new input, not expiry of this board's own hint.
  const lifetimeRef = useRef(!preparationBlocked)
  lifetimeRef.current = !preparationBlocked
  useEffect(() => {
    lifetimeRef.current = !preparationBlocked
    return () => { lifetimeRef.current = false }
  }, [preparationBlocked])

  // ── 타이머 ───────────────────────────────────────────────────
  // 카드 선택·정오 피드백 전환은 같은 판의 시간이다 — 단계마다 1초를 새로 시작하지 않는다.
  const sessionEnded = session.phase === 'won' || session.phase === 'lost'
  useEffect(() => {
    if (sessionEnded) return
    if (preparationBlocked || paused) return
    const interval = setInterval(() => {
      setRemainingTime((t) => {
        if (!activeRef.current) return t
        if (t <= 1) {
          clearInterval(interval)
          setSession((s) =>
            s.phase === 'won' || s.phase === 'lost'
              ? s
              : { ...s, phase: 'lost', endedAt: Date.now() },
          )
          return 0
        }
        return t - 1
      })
    }, 1000)
    return () => clearInterval(interval)
  }, [sessionEnded, paused, preparationBlocked])

  // ── 종료 시 onComplete 호출 ───────────────────────────────────
  useEffect(() => {
    if (preparationBlocked) return
    if (session.phase !== 'won' && session.phase !== 'lost') return
    if (completedRef.current) return
    completedRef.current = true

    const finalScore = (() => {
      let s = session.score
      if (session.phase === 'won') {
        s += remainingTime * PAIRFLIP_SCORE.timeBonus
        if (
          session.totalAttempts === session.matchedPairs &&
          session.hintsUsed === 0
        ) {
          s += PAIRFLIP_SCORE.perfectBonus
        }
      }
      return Math.max(0, s)
    })()

    const result: PairFlipResultData = {
      level,
      mode,
      totalPairs: config.pairCount,
      matchedPairs: session.matchedPairs,
      totalAttempts: session.totalAttempts,
      maxCombo: session.maxCombo,
      hintsUsed: session.hintsUsed,
      score: finalScore,
      durationMs: (session.endedAt ?? Date.now()) - session.startedAt,
      pairResults: session.pairResults,
      phase: session.phase,
    }
    onComplete?.(result)
  }, [session, level, mode, config.pairCount, remainingTime, onComplete, preparationBlocked])

  // ── 카드 클릭 핸들러 ─────────────────────────────────────────
  const handleCardClick = useCallback(
    (cardId: string) => {
      if (!activeRef.current) return
      setSession((s) => {
        if (!activeRef.current) return s
        if (s.phase === 'won' || s.phase === 'lost') return s
        if (s.phase === 'matched' || s.phase === 'mismatched') return s

        const card = s.cards.find((c) => c.id === cardId)
        if (!card) return s
        if (card.state !== 'covered') return s

        // 첫 카드 클릭
        if (s.phase === 'idle') {
          return {
            ...s,
            phase: 'reveal_first',
            selectedCardIds: [cardId],
            cards: s.cards.map((c) =>
              c.id === cardId ? { ...c, state: 'flipped', attempts: c.attempts + 1 } : c,
            ),
          }
        }

        // 두 번째 카드 클릭
        if (s.phase === 'reveal_first') {
          const firstId = s.selectedCardIds[0]
          if (firstId === cardId) return s
          const first = s.cards.find((c) => c.id === firstId)
          if (!first) return s

          const flippedCards = s.cards.map((c) =>
            c.id === cardId ? { ...c, state: 'flipped' as const, attempts: c.attempts + 1 } : c,
          )

          const isMatch = first.pairId === card.pairId
          const newAttempts = s.totalAttempts + 1

          if (isMatch) {
            const newCombo = s.combo + 1
            const multiplier = getComboMultiplier(newCombo)
            const gain = Math.round(PAIRFLIP_SCORE.matchBase * multiplier)
            const newMatchedPairs = s.matchedPairs + 1

            const wordCard = first.type === 'word' ? first : card
            const meaningCard = first.type === 'meaning' ? first : card
            const pairResult: PairFlipPairResult = {
              pairId: card.pairId,
              word: wordCard.content,
              meaning: meaningCard.content,
              attempts: Math.max(first.attempts + 1, card.attempts + 1),
              matchedAt: Date.now(),
              fsrsRating: pairAttemptsToFSRSRating(
                Math.max(first.attempts + 1, card.attempts + 1),
                true,
              ),
            }

            const isWon = newMatchedPairs >= config.pairCount

            return {
              ...s,
              phase: isWon ? 'matched' : 'matched',
              cards: flippedCards.map((c) =>
                c.id === firstId || c.id === cardId
                  ? { ...c, state: 'matched' as const }
                  : c,
              ),
              matchedPairs: newMatchedPairs,
              totalAttempts: newAttempts,
              combo: newCombo,
              maxCombo: Math.max(s.maxCombo, newCombo),
              score: s.score + gain,
              selectedCardIds: [],
              pairResults: [...s.pairResults, pairResult],
            }
          }

          return {
            ...s,
            phase: 'mismatched',
            cards: flippedCards.map((c) =>
              c.id === firstId || c.id === cardId ? { ...c, state: 'shaking' as const } : c,
            ),
            totalAttempts: newAttempts,
            combo: 0,
            selectedCardIds: [firstId, cardId],
          }
        }

        return s
      })
    },
    [config.pairCount],
  )

  // ── matched / mismatched 자동 전환 ──────────────────────────
  useEffect(() => {
    if (preparationBlocked) return
    if (session.phase === 'matched') {
      const t = setTimeout(() => {
        setSession((s) => {
          if (!activeRef.current) return s
          if (s.phase !== 'matched') return s
          const allMatched = s.matchedPairs >= config.pairCount
          return {
            ...s,
            // v06.17.2: 매칭된 카드는 사라지지 않고 그대로 유지 (state='matched' 유지).
            // phase 만 idle 로 돌려 다음 클릭 가능하게.
            phase: allMatched ? 'won' : 'idle',
            endedAt: allMatched ? Date.now() : s.endedAt,
          }
        })
      }, PF_DIMS.matchedCelebrateDuration ?? PF_DIMS.matchedDuration)
      return () => clearTimeout(t)
    }

    if (session.phase === 'mismatched') {
      const t = setTimeout(() => {
        setSession((s) => {
          if (!activeRef.current) return s
          if (s.phase !== 'mismatched') return s
          return {
            ...s,
            phase: 'idle',
            cards: s.cards.map((c) =>
              c.state === 'shaking' ? { ...c, state: 'covered' } : c,
            ),
            selectedCardIds: [],
          }
        })
      }, PF_DIMS.mismatchHoldDuration)
      return () => clearTimeout(t)
    }
  }, [session.phase, config.pairCount, preparationBlocked, paused])

  // ── 힌트 사용 — 무작위 매칭 안 된 쌍 1초 reveal ─────────────
  const useHint = useCallback(() => {
    if (!activeRef.current) return
    // 콜백마다 고정한 토큰을 카드에 붙인다. React가 updater를 재평가해도 다른 힌트와 섞이지 않는다.
    const hintToken = Symbol('pairflip-hint')
    setSession((s) => {
      if (!activeRef.current) return s
      if (s.hintsUsed >= 2) return s
      if (s.phase !== 'idle' && s.phase !== 'reveal_first') return s

      const remainingPairs = Array.from(
        new Set(
          s.cards.filter((c) => c.state === 'covered').map((c) => c.pairId),
        ),
      )
      if (remainingPairs.length === 0) return s
      const pickedPairId = remainingPairs[Math.floor(Math.random() * remainingPairs.length)]
      const pickedCardIds = s.cards
        .filter((c) => c.pairId === pickedPairId && c.state === 'covered')
        .map((c) => c.id)

      return {
        ...s,
        hintsUsed: s.hintsUsed + 1,
        score: Math.max(0, s.score + PAIRFLIP_SCORE.hintPenalty),
        cards: s.cards.map((c) =>
          pickedCardIds.includes(c.id) ? { ...c, state: 'flipped', hintToken } : c,
        ),
      }
    })
    setTimeout(() => {
      if (!lifetimeRef.current) return
      setSession((s) => ({
        ...s,
        cards: s.cards.map((c) => {
          // 이 힌트가 노출한 카드만 덮는다. 다른 힌트의 1초 노출과 선택·매칭은 보존한다.
          if ((c as typeof c & { hintToken?: symbol }).hintToken === hintToken && c.state === 'flipped' && !s.selectedCardIds.includes(c.id)) {
            return { ...c, state: 'covered' as const }
          }
          return c
        }),
      }))
    }, 1000)
  }, [])

  // ── 헬퍼: 현재 phase 가 카드 클릭 가능한지 ─────────────────
  const canClick: PairFlipPhase[] = ['idle', 'reveal_first']
  const isClickable = !preparationBlocked && canClick.includes(session.phase)

  return {
    session: preparationBlocked ? { ...session, cards: [], selectedCardIds: [] } : session,
    preparationBlocked,
    config,
    remainingTime,
    handleCardClick,
    useHint,
    isClickable,
  }
}
