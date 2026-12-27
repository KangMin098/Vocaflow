// apps/web/src/components/kids/papercut/game-art/active-scene.ts
// 지금 활동 틀 안에 떠 있는 게임 그림 화면(듣고 고르기·책·그 시작 화면) — 같은 틀의 이웃(안내 핍 PaperCourseGuide)이 같은 그림 출처를 따르게 한다.
// 이웃은 부모-자식이 아니라서 context 로는 닿지 않는다 — 작은 외부 저장소(useSyncExternalStore). 화면이 붙을 때 이름을 걸고 떨어질 때 지운다.
'use client'
import { useEffect, useSyncExternalStore } from 'react'
import type { ArtSceneName } from './scenes'

let current: ArtSceneName | null = null
const listeners = new Set<() => void>()
const emit = () => { for (const l of listeners) l() }

export function setActiveScene(name: ArtSceneName | null): void {
  if (current === name) return
  current = name
  emit()
}

/** 화면이 떠 있는 동안 이름을 건다 */
export function useRegisterActiveScene(name: ArtSceneName | null): void {
  useEffect(() => {
    if (!name) return
    setActiveScene(name)
    return () => { if (current === name) setActiveScene(null) }
  }, [name])
}

/** 이웃이 읽는다 — 떠 있는 게임 그림 화면이 없으면 null */
export function useActiveScene(): ArtSceneName | null {
  return useSyncExternalStore(
    cb => { listeners.add(cb); return () => { listeners.delete(cb) } },
    () => current,
    () => null,
  )
}
