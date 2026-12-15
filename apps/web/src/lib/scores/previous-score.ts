// apps/web/src/lib/scores/previous-score.ts
//
// 완료 화면 「지난번 대비」 — 같은 모듈의 직전 세션 정확도를 읽어(읽기 전용) 이번 결과와 비교한다.
// 이번 세션 적재(useRecordGameScore)와 경합하지 않도록 화면이 열린 시각 이전 행만 본다.
'use client'

import { useEffect, useState } from 'react'

import { createClient } from '@/lib/supabase/client'
import type { ScoreModule } from '@/lib/scores/record-score'

export interface PreviousComparison {
  previous: number
  current: number
  delta: number
  tone: 'up' | 'same' | 'down'
}

/** 0~100 정확도 둘을 비교한다. 이전 값이 없으면 null(첫 세션은 비교하지 않는다). */
export function compareToPrevious(current: number, previous: number | null | undefined): PreviousComparison | null {
  if (previous === null || previous === undefined || !Number.isFinite(previous) || !Number.isFinite(current)) return null
  const p = Math.round(previous)
  const c = Math.round(current)
  const delta = c - p
  return { previous: p, current: c, delta, tone: delta > 0 ? 'up' : delta < 0 ? 'down' : 'same' }
}

/** 직전 세션 정확도(0~100). 비로그인·없음·오류는 null — 비교 줄을 숨긴다. */
export function usePreviousAccuracy(module: ScoreModule, openedAt: Date | null | undefined): number | null {
  const [value, setValue] = useState<number | null>(null)
  const before = openedAt instanceof Date ? openedAt.toISOString() : null
  useEffect(() => {
    if (!before) return
    let alive = true
    ;(async () => {
      try {
        const client = createClient()
        const { data: { user } } = await client.auth.getUser()
        if (!user) return
        const { data, error } = await client
          .from('scores')
          .select('accuracy')
          .eq('user_id', user.id)
          .eq('module', module as never)
          .lt('created_at', before)
          .not('accuracy', 'is', null)
          .order('created_at', { ascending: false })
          .limit(1)
        if (error || !alive) return
        const acc = (data as { accuracy: number | null }[] | null)?.[0]?.accuracy
        if (typeof acc === 'number') setValue(acc)
      } catch {
        // 비교는 보조 정보 — 실패하면 줄을 숨긴다
      }
    })()
    return () => { alive = false }
  }, [module, before])
  return value
}
