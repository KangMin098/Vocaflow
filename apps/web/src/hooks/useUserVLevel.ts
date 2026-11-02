// apps/web/src/hooks/useUserVLevel.ts
//
// 현재 사용자의 V레벨 (user_profiles.current_v_level) — i+1 레벨 권장 표시용.
// 미진단 시 0 (배지/판정 미표시). RLS 로 본인 행만 조회.

'use client'

import { useCallback, useRef } from 'react'
import useSWR from 'swr'

import { createClient } from '@/lib/supabase/client'

async function fetchUserVLevel(): Promise<number> {
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return 0
  const { data } = await supabase
    .from('user_profiles')
    .select('current_v_level')
    .eq('user_id', user.id)
    .maybeSingle()
  return (data as { current_v_level: number | null } | null)?.current_v_level ?? 0
}

const SWR_OPTS = { dedupingInterval: 60_000, revalidateOnFocus: false } as const

export function useUserVLevel(): number {
  const swr = useSWR('user-v-level', fetchUserVLevel, SWR_OPTS)
  return swr.data ?? 0
}

/** 같은 프로필 조회를 오류를 접지 않고 — 조회 오류는 던져 SWR error 로 둔다(숫자 훅의 fetcher 는 건드리지 않는다) */
async function fetchUserVLevelStrict(): Promise<number> {
  const supabase = createClient()
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()
  // 세션이 없을 뿐(AuthSessionMissingError)이면 비로그인 = 미진단 0. 그 밖의 인증 오류는 누구인지 모르는 것이다.
  if (!user) {
    if (authError && (authError as { name?: unknown }).name !== 'AuthSessionMissingError') throw authError
    return 0
  }
  const { data, error } = await supabase
    .from('user_profiles')
    .select('current_v_level')
    .eq('user_id', user.id)
    .maybeSingle()
  if (error) throw error
  return (data as { current_v_level: number | null } | null)?.current_v_level ?? 0
}

/**
 * 레벨 읽기 상태 — 읽는 중 · 확인됨(0 = 미진단 확정, 비로그인 포함) · 읽지 못함을 가른다.
 * ⚠️ 숫자 훅은 오류 · 예외 · 로딩을 모두 0 으로 접어, 진단한 학습자에게 「미진단 · 3분 진단」을 보였다.
 * retry 는 같은 조회를 **학습자가 누를 때만** 한 번 다시 한다(진행 중이면 무시). 자동 재시도는 없다.
 */
export type UserVLevelRead =
  | { status: 'loading' }
  | { status: 'ok'; level: number }
  | { status: 'unavailable'; retrying: boolean; retry: () => void }

export function useUserVLevelRead(): UserVLevelRead {
  const swr = useSWR('user-v-level-read', fetchUserVLevelStrict, { ...SWR_OPTS, shouldRetryOnError: false })
  const busy = useRef(false)
  const { mutate } = swr
  const retry = useCallback(() => {
    if (busy.current) return
    busy.current = true
    void mutate().finally(() => {
      busy.current = false
    })
  }, [mutate])
  if (swr.data !== undefined && !swr.error) return { status: 'ok', level: swr.data }
  if (swr.error) return { status: 'unavailable', retrying: swr.isValidating, retry }
  return { status: 'loading' }
}
