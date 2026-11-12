// apps/web/src/hooks/useSubscribedSets.ts
//
// 사용자가 구독한 공용 단어장 fetch — /text 허브 my library carousel 의 '단어장' 탭.
//
// 노출 분리 정책 (lib/library/vocab/queries.ts 와 정합):
//   도서 챕터 단어장(category='library_book')은 단어장 카탈로그에 노출하지 않는다.
//   enroll 시 자동 구독되지만(도서 상세의 챕터별 구독상태 표시용), "단어장"은 사용자가
//   의도적으로 고른 독립 큐레이션(수능·TOEIC 등) 전용. 도서 vocab 은 도서 컨텍스트
//   (/library/books/[id]) + WordVault(import된 단어)로만 접근.
//
// 읽기 상태(LIBRARY-SUBSCRIPTION-READ-STATE-20261102): 조회 실패(Supabase error · 거절 · 계정 확인 실패)는 「구독 0개」가 아니다.
//   status 'pending' | 'error' | 'ready' 를 따로 내고, ready 일 때만 sets 가 확정값이다. retry 는 같은 읽기를 다시 한다(쓰기 없음).
//   sets · isLoading 은 기존 호출부를 위해 그대로 둔다.

'use client'

import { useCallback, useEffect, useState } from 'react'
import useSWR from 'swr'

import { createClient } from '@/lib/supabase/client'
import { partitionByEmbed } from '@/lib/library/withdrawn'

export interface SubscribedSet {
  id: string
  title: string
  description: string | null
  category: string
  cefrLevel: string | null
  coverEmoji: string | null
  wordCount: number
  subscribedAt: string
}

/** 회수된(발행 해제로 RLS 가 숨긴) 단어장 구독 — 원본 제목은 읽을 수 없어 내 구독 행만 쓴다(WP-A) */
export interface WithdrawnSubscription {
  setId: string
  subscribedAt: string
}

interface SubscribedSetsData {
  sets: SubscribedSet[]
  withdrawn: WithdrawnSubscription[]
}

function useAuthUserId() {
  const [userId, setUserId] = useState<string | null>(null)
  const [authReady, setAuthReady] = useState(false)
  // 계정을 확인하지 못함(거절 · 세션 없음 외의 오류) — 로그아웃(확정)과 구분한다
  const [authFailed, setAuthFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const supabase = createClient()
    let mounted = true
    // 계정 세대 — 인증 이벤트가 오면 올린다. 그 전에 보낸 getUser 의 늦은 응답은 지금 계정을 덮지 않는다
    let gen = 0
    const asked = gen

    supabase.auth.getUser().then(
      ({ data, error }) => {
        if (!mounted || asked !== gen) return
        const user = data.user ?? null
        // 세션 없음은 「로그아웃」으로 확정된 상태다. 그 밖의 오류로 사용자를 못 얻었으면 확인 실패
        const failed = !user && !!error && error.name !== 'AuthSessionMissingError'
        setUserId(user?.id ?? null)
        setAuthFailed(failed)
        setAuthReady(true)
      },
      () => {
        if (!mounted || asked !== gen) return
        setUserId(null)
        setAuthFailed(true)
        setAuthReady(true)
      },
    )

    // useTexts 와 같은 규칙 — 명시적 SIGNED_OUT 만 계정을 비우고, session 이 있는 이벤트는 그 계정으로 바꾼다
    // (INITIAL_SESSION 직후 TOKEN_REFRESHED 등 session=null 이 잠깐 오는 이벤트로 키를 깜빡이지 않는다)
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return
      const next = event === 'SIGNED_OUT' ? null : session?.user?.id
      if (next === undefined) return
      gen += 1
      setUserId(next)
      setAuthFailed(false)
      setAuthReady(true)
    })

    return () => {
      mounted = false
      sub.subscription.unsubscribe()
    }
  }, [attempt])

  const retryAuth = useCallback(() => {
    setAuthReady(false)
    setAttempt((n) => n + 1)
  }, [])

  return { userId, authReady, authFailed, retryAuth }
}

async function fetchSubscribedSets(userId: string): Promise<SubscribedSetsData> {
  const supabase = createClient()
  const { data, error } = await supabase
    .from('user_word_set_subscriptions')
    .select(
      // inner 조인은 회수된 세트를 말없이 지운다 — 바깥 조인으로 받아 null 임베드를 「회수됨」으로 가른다
      `set_id,
       subscribed_at,
       shared_word_sets (
         id, title, description, category, cefr_level, cover_emoji, word_count, is_published
       )`,
    )
    .eq('user_id', userId)
    .order('subscribed_at', { ascending: false })

  if (error) {
    // eslint-disable-next-line no-console
    console.error('[useSubscribedSets] fetch error:', error)
    // 빈 목록으로 바꾸지 않는다 — 「구독한 단어장이 없다」는 거짓 확정이 된다
    throw new Error('subscribed sets lookup failed')
  }

  type Row = {
    set_id: string
    subscribed_at: string
    shared_word_sets: {
      id: string
      title: string
      description: string | null
      category: string
      cefr_level: string | null
      cover_emoji: string | null
      word_count: number | null
      is_published: boolean
    } | null
  }

  const { live, withdrawn } = partitionByEmbed((data ?? []) as unknown as Row[], (r) =>
    r.shared_word_sets && r.shared_word_sets.is_published ? r.shared_word_sets : null,
  )
  const sets = live
    // 노출 분리 — 도서 챕터 단어장은 단어장 카탈로그에서 제외 (도서 컨텍스트 전용)
    .filter(({ embed }) => embed.category !== 'library_book')
    .map(({ row, embed }) => ({
      id: embed.id,
      title: embed.title,
      description: embed.description,
      category: embed.category,
      cefrLevel: embed.cefr_level,
      coverEmoji: embed.cover_emoji,
      wordCount: embed.word_count ?? 0,
      subscribedAt: row.subscribed_at,
    }))
  return {
    sets,
    withdrawn: withdrawn.map((r) => ({ setId: r.set_id, subscribedAt: r.subscribed_at })),
  }
}

export type SubscribedSetsStatus = 'pending' | 'error' | 'ready'

export interface UseSubscribedSetsResult {
  /** status 'ready' 일 때만 확정값. 그 밖에는 [] 지만 「0개」라는 뜻이 아니다 */
  sets: SubscribedSet[]
  /** status 'ready' 일 때만 확정값 — 회수된 단어장 구독(제목 없음) */
  withdrawn: WithdrawnSubscription[]
  isLoading: boolean
  /** 'pending' 확인 중 · 'error' 확인 못 함(조회 · 계정) · 'ready' 확정(빈 목록 포함) */
  status: SubscribedSetsStatus
  /** 오류 상태에서 다시 읽는 중 */
  isRetrying: boolean
  /** 같은 읽기를 다시 한다 — 계정 확인이 실패했으면 계정부터, 아니면 지금 키의 조회를(SWR mutate) */
  retry: () => void
}

export function useSubscribedSets(): UseSubscribedSetsResult {
  const { userId, authReady, authFailed, retryAuth } = useAuthUserId()
  const swr = useSWR(
    userId ? ['subscribed-sets', userId] : null,
    ([, id]: [string, string]) => fetchSubscribedSets(id),
    // 오류 뒤 자동 재시도 없음 — 다시 읽기는 학습자가 누르는 retry(같은 읽기)뿐. 포커스 재검증은 기존 정책 그대로
    { dedupingInterval: 5_000, revalidateOnFocus: true, shouldRetryOnError: false },
  )
  const { mutate } = swr
  // 지금 키의 결과만 본다 — SWR 은 키별 상태라 이전 계정의 늦은 응답이 이 값을 덮지 않는다
  const status: SubscribedSetsStatus = !authReady
    ? 'pending'
    : authFailed
      ? 'error'
      : !userId
        ? 'ready'
        : // 이 키로 한 번 확정된 목록은 이후 재검증이 실패해도 그대로 쓴다(빈 목록으로 바뀌지 않는다)
          swr.data !== undefined
          ? 'ready'
          : swr.error
            ? 'error'
            : 'pending'
  const retry = useCallback(() => {
    if (authFailed) retryAuth()
    else if (userId) void mutate()
  }, [authFailed, retryAuth, userId, mutate])
  return {
    sets: status === 'ready' ? swr.data?.sets ?? [] : [],
    withdrawn: status === 'ready' ? swr.data?.withdrawn ?? [] : [],
    isLoading: status === 'pending',
    status,
    isRetrying: status === 'error' && swr.isValidating,
    retry,
  }
}
