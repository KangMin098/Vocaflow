// apps/web/src/components/kids/useGrowthFloor.ts
'use client'
// 「기억한 낱말」이 화면에서 줄어 보이지 않게 하는 기기 바닥값.
// 서버 계산은 코스·옛 판을 잠시 못 읽으면(degraded) 실제보다 작게 나올 수 있다. 기억한 낱말은 쉬어도 줄지 않는 누적 값이므로,
// 이 기기에서 본 가장 큰 수와 낱말 합집합을 아이별로 남겨 두고 화면에는 max(서버, 바닥값)을 넘긴다. 바닥값은 절대 줄지 않는다.
// 저장 실패·저장소 없음은 무시하고 서버 값을 그대로 쓴다.
import { useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { applyGrowthFloor, mergeGrowthFloor, parseGrowthFloor, type GrowthFloor, type PlayGrowth } from '@/lib/play-content/growth'

export const growthFloorKey = (childId: string) => `everyen-play-growth-floor:${childId}`

type FloorStorage = Pick<Storage, 'getItem' | 'setItem'>
export interface GrowthFloorDeps {
  /** 테스트·다른 저장소 주입용. 없으면 window.localStorage(읽을 수 없으면 바닥값 없이 서버 값). */
  storage?: FloorStorage | null
}

// 첫 렌더는 서버 값 그대로(하이드레이션 일치), 그린 직후·칠하기 전에 바닥값을 반영한다 — 서버에서는 효과가 돌지 않는다.
const useFloorEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect

function defaultStorage(): FloorStorage | null {
  try { return typeof window === 'undefined' ? null : window.localStorage } catch { return null }
}

export function useGrowthFloor<T extends PlayGrowth | null | undefined>(growth: T, childId?: string | null, deps: GrowthFloorDeps = {}): T {
  const [state, setState] = useState<{ key: string; floor: GrowthFloor } | null>(null)
  const injected = deps.storage
  useFloorEffect(() => {
    if (!growth || !childId) return
    const storage = injected === undefined ? defaultStorage() : injected
    if (!storage) return
    const key = growthFloorKey(childId)
    let raw: string | null
    try { raw = storage.getItem(key) } catch { return }
    let stored: GrowthFloor | null = null
    try { stored = raw ? parseGrowthFloor(JSON.parse(raw)) : null } catch { stored = null } // 깨진 값은 없는 것으로 보고 새로 쓴다
    const next = mergeGrowthFloor(stored, growth as PlayGrowth)
    if (!stored || next.learned !== stored.learned || next.words.length !== stored.words.length) {
      try { storage.setItem(key, JSON.stringify(next)) } catch { /* 저장 못 해도 이번 화면은 바닥값으로 그린다 */ }
    }
    setState(previous => previous && previous.key === key && previous.floor.learned === next.learned && previous.floor.words.length === next.words.length ? previous : { key, floor: next })
  }, [growth, childId, injected])
  return useMemo(() => {
    if (!growth || !childId || !state || state.key !== growthFloorKey(childId)) return growth
    return applyGrowthFloor(growth as PlayGrowth, state.floor) as T
  }, [growth, childId, state])
}
