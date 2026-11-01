// apps/web/src/hooks/dictation/useDictationSession.ts
//
// 받아쓰기 세션 런타임 — 문항 진행 + 채점 + 적재.
//
// v07 구조:
//   생성  createDictationSession(source, config) → DB 세션 INSERT + 로컬 캐시
//   진행  submitAnswer → 채점 · 오류 태깅 · 타깃 판정 → dictation_attempts INSERT(비동기)
//   완주  finish → 세션 통계 UPDATE + scores + 타깃 단어 FSRS flush
//
// 문항마다 즉시 적재하는 이유는 persist.ts 헤더 참조 — 중도 이탈해도 푼 만큼 남는다.

'use client'

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

import { createClient } from '@/lib/supabase/client'
import { deriveErrorTags } from '@/lib/dictation/error-tags'
import {
  completeDictationSession,
  saveDictationAttempt,
  restoreDictationSession,
  startDictationSession,
  type CompleteResult,
} from '@/lib/dictation/persist'
import { scoreSentence } from '@/lib/dictation/scoring'
import { getSession, saveSession } from '@/lib/dictation/storage'
import { evaluateTargets, reduceTargetRatings } from '@/lib/dictation/targets'
import {
  countWords,
  pickBySpan,
  spanBand,
  type DictationSentence,
  type DictationSource,
} from '@/lib/dictation/source'
import type {
  ChunkSize,
  DictationConfig,
  DictationItem,
  DictationSession,
  ScoringResult,
} from '@/lib/dictation/types'

// ── 문항 조립 ─────────────────────────────────────────────────────

/** 연속 문장 N개를 한 문항으로 묶는다. 묶으면 타깃 단어도 합쳐진다. */
function chunkSentences(sentences: DictationSentence[], size: ChunkSize): DictationSentence[] {
  if (size <= 1) return sentences
  const out: DictationSentence[] = []
  for (let i = 0; i < sentences.length; i += size) {
    const group = sentences.slice(i, i + size)
    if (group.length === 0) continue
    const targetForms: Record<string, string[]> = {}
    const targetWords: string[] = []
    for (const g of group) {
      for (const w of g.targetWords) {
        if (!targetWords.includes(w)) targetWords.push(w)
        targetForms[w] = g.targetForms[w] ?? []
      }
    }
    out.push({
      text: group.map((g) => g.text).join(' '),
      targetWords: targetWords.slice(0, 4),
      targetForms,
      contextLabel: group[0].contextLabel,
      reason: group[0].reason,
      previousAccuracy: group[0].previousAccuracy,
      translation: group[0].translation,
    })
  }
  return out
}

function buildItems(
  source: DictationSource,
  config: DictationConfig,
  /** 학습자의 청취 폭 — 문항을 고를 때 길이대를 맞춘다. 없으면 짧은 쪽부터. */
  span?: number | null,
): DictationItem[] {
  // 묶고 나서 섞는다 — 먼저 섞으면 이어지지 않는 문장이 한 문항에 붙는다.
  let chunks = chunkSentences(source.sentences, config.chunkSize)
  if (config.order === 'random') {
    chunks = [...chunks]
    for (let i = chunks.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[chunks[i], chunks[j]] = [chunks[j], chunks[i]]
    }
  }
  if (config.count !== 'all') {
    // 앞에서 N개 자르지 않는다 — 챕터 첫 부분만 반복되고 길이도 학습자와 무관해진다.
    // 청취 폭에 맞는 문항을 고르되 **등장 순서는 그대로**(pickBySpan 이 보존).
    // 오늘의 받아쓰기는 이미 이유별로 골라 온 목록이라 그대로 앞에서 자른다.
    chunks =
      source.kind === 'daily'
        ? chunks.slice(0, config.count)
        : pickBySpan(chunks, config.count, spanBand(span))
  }

  return chunks.map((c, idx) => ({
    index: idx,
    expectedText: c.text,
    translation: c.translation,
    targetWords: c.targetWords,
    targetForms: c.targetForms,
    contextLabel: c.contextLabel,
    reason: c.reason,
    previousAccuracy: c.previousAccuracy,
    attemptCount: 0,
    hintsUsed: 0,
    maxHintLevel: 0,
    replayCount: 0,
  }))
}

/** 시작이 왜 안 됐는가 — 화면이 학습자에게 그대로 말할 수 있어야 한다. */
export type DictationStartFailure = 'no-items' | 'cache-failed' | 'identity-changed'

export class DictationStartError extends Error {
  constructor(readonly reason: DictationStartFailure) {
    super(reason)
    this.name = 'DictationStartError'
  }
}

/**
 * 세션 생성 — DB 행을 먼저 만들고 그 uuid 를 세션 id 로 쓴다.
 * 비로그인이면 `local-*` id 로 degrade (학습은 되고 기록만 이 기기 한정).
 *
 * 실패는 **던진다**. 이전엔 null 을 돌려줬는데, 호출부가 그걸 조용히 삼켜
 * "시작 버튼을 눌렀는데 아무 일도 안 일어나는" 화면이 됐다(사용자 신고 2026-08-15).
 */
export async function createDictationSession(
  source: DictationSource,
  config: DictationConfig,
  /** 학습자 청취 폭(`dictation_overview().span`). 문항 길이 적응에 쓴다. */
  span?: number | null,
  /** 자료를 읽은 사람(로그인 없음 = null) — 주면 시작 시점 사용자와 다를 때 시작하지 않는다(identity-changed) */
  expectedOwner?: string | null,
): Promise<DictationSession> {
  const items = buildItems(source, config, span)
  if (items.length === 0) throw new DictationStartError('no-items')

  const client = createClient()
  const started = await startDictationSession(client, source, config, items.length, items, expectedOwner)
  if (started.identityChanged) throw new DictationStartError('identity-changed')

  const session: DictationSession = {
    id: started.id,
    persisted: started.persisted,
    config,
    resourceTitle: source.title,
    resourceSubtitle: source.subtitle,
    sourceKind: source.kind,
    textId: source.textId,
    libraryBookId: source.libraryBookId,
    chapterIdx: source.chapterIdx,
    sharedSetId: source.sharedSetId,
    items,
    currentIndex: 0,
    startedAt: Date.now(),
    totalHintsUsed: 0,
    owner: started.owner ?? null,
  }
  // 인계가 이 캐시를 지난다 — 여기서 실패하면 **다음 화면이 세션을 못 찾는다.**
  // 조용히 넘기면 학습자는 시작 버튼을 눌렀는데 아무 일도 안 일어난 것처럼 겪는다.
  if (!saveSession(session)) throw new DictationStartError('cache-failed')
  return session
}

/** unavailable = DB 복원을 **읽지 못했다**(오류 · 예외 · 불량 결과) — 못 찾음(not-found)과 다르다. 같은 세션 다시 읽기만 안전하다 */
/** 서버 렌더에서는 layout effect 가 경고만 내므로 effect 로 대신한다(브라우저에서는 layout) */
const useCommitEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect

export type DictationSessionStatus = 'loading' | 'ready' | 'not-found' | 'completed' | 'unavailable'

export interface SubmitOutcome {
  result: ScoringResult
  errorTags: string[]
  targetHits: string[]
  targetMisses: string[]
}

export function useDictationSession(sessionId: string | null) {
  const [sessionState, setSession] = useState<DictationSession | null>(null)
  const [statusState, setStatus] = useState<DictationSessionStatus>('loading')
  /** 지금 상태(세션 · status)가 어느 sessionId 의 것인가 — id 가 바뀐 직후 옛 세션을 내보내지 않는다 */
  const [boundId, setBoundId] = useState<string | null | undefined>(undefined)
  /** 같은 세션 다시 읽기 진행 중(화면의 대기 표시) */
  const [restoring, setRestoring] = useState(false)
  const [finishResult, setFinishResult] = useState<CompleteResult | null>(null)
  // 완주 적재는 정확히 1회 (StrictMode 이중 마운트·재렌더 방어)
  const finishedRef = useRef(false)
  // 복원 요청 세대 — 다시 읽기 · id 변경 · 언마운트마다 올린다. 옛 응답은 상태 · 캐시를 건드리지 못한다
  const requestRef = useRef(0)
  // 한 번에 읽기 하나 — 같은 프레임의 연속 「다시 시도」도 동기적으로 막는다
  const pendingRef = useRef(false)

  const live = boundId === sessionId
  const session = live ? sessionState : null
  const status: DictationSessionStatus = live ? statusState : 'loading'

  const settle = useCallback((id: string | null, next: DictationSessionStatus, s: DictationSession | null) => {
    setSession(s)
    setStatus(next)
    setBoundId(id)
  }, [])

  /** DB 복원 한 번 — 읽기만 한다(세션 생성 · 시작 · 제출 · 완주 없음). 성공한 읽기만 세션 · 캐시를 만든다 */
  const restore = useCallback((id: string) => {
    const token = ++requestRef.current
    pendingRef.current = true
    void (async () => {
      let r: Awaited<ReturnType<typeof restoreDictationSession>>
      try {
        r = await restoreDictationSession(createClient(), id)
      } catch {
        r = { session: null, reason: 'unavailable' }
      }
      // 캐시 쓰기 · 확정 전에 세대를 본다 — 무효가 된 요청은 아무것도 남기지 않는다
      if (token !== requestRef.current) return
      pendingRef.current = false
      setRestoring(false)
      const restored = r.session
      if (!restored || r.reason !== 'ok') {
        settle(id, r.reason === 'done' ? 'completed' : r.reason === 'unavailable' ? 'unavailable' : 'not-found', null)
        return
      }
      // 주인 = 실제로 읽힌 행의 user_id(restore 가 돌려준다). 응답 뒤에 다시 조회한 신원을 붙이면, 그 사이 다른 탭에서
      //   바뀐 B 가 A 의 문항 캐시 주인이 된다(Codex 반례 2026-10-28).
      const revived: DictationSession = {
        ...restored,
        persisted: true,
        resourceSubtitle: '',
      } as DictationSession
      // 복원한 것을 이 기기에도 남긴다 — 다음 문항부터는 왕복이 없다(쓰기 직전 세대 재확인)
      if (token !== requestRef.current) return
      saveSession(revived)
      settle(id, 'ready', revived)
    })()
  }, [settle])

  // ⚠️ 무효화는 **커밋 시점(layout)** 에 한다(Root 반례 2026-11-02). 수동 effect 정리에만 두면, 새 id B 가 커밋된 뒤
  //   B 의 수동 effect 가 돌기 전에 끝난 A 의 복원이 세대 검사를 통과해 A 를 캐시에 쓰고 확정했다.
  //   세대는 단조 증가라 A → B → A 에서도 옛 A 요청은 살아나지 않는다.
  useCommitEffect(() => {
    requestRef.current += 1
    pendingRef.current = false
    return () => {
      requestRef.current += 1
      pendingRef.current = false
    }
  }, [sessionId])

  useEffect(() => {
    // 앞 id 의 요청은 무효 — 늦게 와도 반영하지 않는다(커밋 시점 무효화와 겹쳐도 세대만 더 오른다)
    requestRef.current += 1
    pendingRef.current = false
    setRestoring(false)
    if (!sessionId) {
      settle(null, 'not-found', null)
      return
    }
    // ① 이 기기 캐시 — 있으면 즉시(왕복 없음)
    const cached = getSession(sessionId)
    if (cached) {
      settle(sessionId, 'ready', cached)
      return
    }
    // ② DB 복원 — 다른 기기·시크릿창·캐시 정리 후의 정본 경로.
    //    캐시를 유일한 원본으로 두던 동안, 세션 URL 은 시작한 기기 밖에서 **영영 열리지
    //    않았다**(사용자 신고 2026-08-15). 어디까지 풀었는지는 적재된 시도가 말한다.
    if (sessionId.startsWith('local-')) {
      settle(sessionId, 'not-found', null)
      return
    }
    restore(sessionId)
    return () => {
      requestRef.current += 1
      pendingRef.current = false
    }
  }, [sessionId, restore, settle])

  /**
   * 읽지 못한 복원을 **같은 세션으로** 다시 읽는다 — 사용자가 누를 때만(자동 재시도 없음).
   * 새 세션을 만들거나 시작 · 제출 · 완주하지 않는다. 읽는 중이면 무시한다.
   */
  const retryRestore = useCallback(() => {
    if (!sessionId || !live || statusState !== 'unavailable' || pendingRef.current) return
    setRestoring(true)
    restore(sessionId)
  }, [sessionId, live, statusState, restore])

  const persist = useCallback((next: DictationSession) => {
    setSession(next)
    saveSession(next)
  }, [])

  /** 다시 듣기 1회 — 난이도 판정(FSRS 등급)의 입력이라 세션에 남긴다. */
  const noteReplay = useCallback(() => {
    setSession((prev) => {
      if (!prev) return prev
      const items = prev.items.map((it, idx) =>
        idx === prev.currentIndex ? { ...it, replayCount: it.replayCount + 1 } : it,
      )
      const next = { ...prev, items }
      saveSession(next)
      return next
    })
  }, [])

  const submitAnswer = useCallback(
    (userInput: string, timeMs: number): SubmitOutcome | null => {
      if (!session) return null
      const item = session.items[session.currentIndex]
      if (!item) return null

      const result = scoreSentence(item.expectedText, userInput, session.config.scoring)

      const outcomes = evaluateTargets({
        expected: item.expectedText,
        targetWords: item.targetWords,
        targetForms: item.targetForms,
        wordResults: result.wordResults,
        hintsUsed: item.hintsUsed,
        maxHintLevel: item.maxHintLevel,
        replayCount: item.replayCount,
        skipped: false,
      })
      const targetHits = outcomes.filter((o) => o.hit).map((o) => o.word)
      // 채점이 성립하지 않은 타깃(문장에 그 낱말이 없음)은 놓친 것이 아니다 — 칩에도 안 올린다
      const targetMisses = outcomes.filter((o) => !o.hit && o.graded).map((o) => o.word)

      const errorTags = deriveErrorTags({
        wordResults: result.wordResults,
        expected: item.expectedText,
        actual: userInput,
        missedTargets: targetMisses,
      })

      const updated: DictationItem = {
        ...item,
        userInput,
        result,
        attemptCount: item.attemptCount + 1,
        timeMs,
        errorTags,
        targetHits,
        skipped: false,
      }
      persist({
        ...session,
        items: session.items.map((it, idx) => (idx === session.currentIndex ? updated : it)),
      })

      void saveDictationAttempt(createClient(), {
        expectedOwner: session.owner,
        sessionId: session.id,
        itemIdx: item.index,
        expected: item.expectedText,
        userInput,
        accuracy: result.accuracy,
        hintsUsed: item.hintsUsed,
        replayCount: item.replayCount,
        durationMs: timeMs,
        skipped: false,
        wordResults: result.wordResults,
        errorTags,
        targetWords: item.targetWords,
        targetHits,
      })

      return { result, errorTags, targetHits, targetMisses }
    },
    [session, persist],
  )

  /** 힌트 1회 — 단계(level)를 함께 받는다. 강도가 등급을 가른다(targets.ts 참조). */
  const consumeHint = useCallback(
    (level: number) => {
      if (!session) return
      const items = session.items.map((it, idx) =>
        idx === session.currentIndex
          ? {
              ...it,
              hintsUsed: it.hintsUsed + 1,
              maxHintLevel: Math.max(it.maxHintLevel, level),
            }
          : it,
      )
      persist({ ...session, items, totalHintsUsed: session.totalHintsUsed + 1 })
    },
    [session, persist],
  )

  /** 완주 — 통계 집계 + 3곳 적재. */
  const finish = useCallback(
    async (final: DictationSession) => {
      if (finishedRef.current) return
      finishedRef.current = true

      const answered = final.items.filter((it) => it.result != null || it.skipped)
      const totalAccuracy =
        answered.length > 0
          ? answered.reduce((sum, it) => sum + (it.result?.accuracy ?? 0), 0) / answered.length
          : 0
      const totalTimeMs = Date.now() - final.startedAt

      // 청취 폭 — 힌트 없이 100% 로 받아쓴 문항 중 가장 긴 것의 단어 수
      const span = final.items.reduce((max, it) => {
        if (!it.result || it.hintsUsed > 0 || it.skipped) return max
        if (it.result.accuracy < 100) return max
        return Math.max(max, countWords(it.expectedText))
      }, 0)

      const completed: DictationSession = {
        ...final,
        completedAt: Date.now(),
        totalAccuracy,
        totalTimeMs,
      }
      persist(completed)

      const allOutcomes = final.items.flatMap((it) =>
        it.result
          ? evaluateTargets({
              expected: it.expectedText,
              targetWords: it.targetWords,
              targetForms: it.targetForms,
              wordResults: it.result.wordResults,
              hintsUsed: it.hintsUsed,
              maxHintLevel: it.maxHintLevel,
              replayCount: it.replayCount,
              skipped: !!it.skipped,
            })
          : it.skipped
            // 건너뛴 문항은 **채점된 것이 맞다** — 학습자가 못 쓴 것이므로 Again 이 정당하다.
            // (`graded: false` 는 "문장에 그 낱말이 없다" 는 데이터 불일치에만 쓴다.)
            ? it.targetWords.map((w) => ({
                word: w,
                hit: false,
                partial: false,
                rating: 1 as const,
                graded: true,
              }))
            : [],
      )

      const res = await completeDictationSession(createClient(), {
        expectedOwner: final.owner,
        sessionId: final.id,
        source: {
          kind: final.sourceKind as DictationSource['kind'],
          title: final.resourceTitle,
          subtitle: final.resourceSubtitle,
          sentences: [],
          textId: final.textId,
          libraryBookId: final.libraryBookId,
          chapterIdx: final.chapterIdx,
          sharedSetId: final.sharedSetId,
        },
        completedItems: answered.length,
        totalItems: final.items.length,
        avgAccuracy: totalAccuracy,
        totalHints: final.totalHintsUsed,
        durationMs: totalTimeMs,
        longestPerfectWords: span,
        targetRatings: reduceTargetRatings(allOutcomes),
      })
      setFinishResult(res)
    },
    [persist],
  )

  const next = useCallback(() => {
    if (!session) return
    if (session.currentIndex >= session.items.length - 1) {
      void finish(session)
      return
    }
    persist({ ...session, currentIndex: session.currentIndex + 1 })
  }, [session, persist, finish])

  const skip = useCallback(() => {
    if (!session) return
    const item = session.items[session.currentIndex]
    if (!item) return
    const updated: DictationItem = {
      ...item,
      userInput: item.userInput ?? '',
      attemptCount: item.attemptCount + 1,
      skipped: true,
      errorTags: item.targetWords.length > 0 ? ['missed-target'] : [],
      targetHits: [],
    }
    const nextSession = {
      ...session,
      items: session.items.map((it, idx) => (idx === session.currentIndex ? updated : it)),
    }
    persist(nextSession)

    void saveDictationAttempt(createClient(), {
      expectedOwner: session.owner,
      sessionId: session.id,
      itemIdx: item.index,
      expected: item.expectedText,
      userInput: '',
      accuracy: 0,
      hintsUsed: item.hintsUsed,
      replayCount: item.replayCount,
      durationMs: 0,
      skipped: true,
      wordResults: [],
      errorTags: updated.errorTags ?? [],
      targetWords: item.targetWords,
      targetHits: [],
    })

    if (nextSession.currentIndex >= nextSession.items.length - 1) {
      void finish(nextSession)
      return
    }
    persist({ ...nextSession, currentIndex: nextSession.currentIndex + 1 })
  }, [session, persist, finish])

  const isComplete = !!session?.completedAt
  const currentItem = session?.items[session.currentIndex]
  const progress = session ? (session.currentIndex + 1) / session.items.length : 0

  return {
    session,
    status,
    currentItem,
    progress,
    isComplete,
    finishResult,
    restoring,
    retryRestore,
    submitAnswer,
    consumeHint,
    noteReplay,
    next,
    skip,
  }
}
