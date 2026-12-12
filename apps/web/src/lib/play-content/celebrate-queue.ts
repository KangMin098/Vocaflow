// apps/web/src/lib/play-content/celebrate-queue.ts
// 축하 연출 차례표 — 진화·도장·상자 같은 큰 연출이 한 순간에 겹치면 우선순위대로 하나씩 보여 준다.
// 낮은 숫자가 먼저(진화 1 → 도장 2 → 상자 3). 한 연출이 끝나면(done) 다음 차례가 시작된다.

import { useEffect, useSyncExternalStore } from 'react'

interface Entry { key: string; priority: number; order: number }

let waiting: Entry[] = []
let counter = 0
const listeners = new Set<() => void>()
const emit = () => { for (const listener of listeners) listener() }

export function enqueue(key: string, priority: number): void {
  if (waiting.some(entry => entry.key === key)) return
  waiting = [...waiting, { key, priority, order: counter++ }]
  emit()
}

export function finish(key: string): void {
  const next = waiting.filter(entry => entry.key !== key)
  if (next.length === waiting.length) return
  waiting = next
  emit()
}

/** 지금 차례인 연출 키(없으면 null) */
export function current(): string | null {
  const sorted = [...waiting].sort((a, b) => a.priority - b.priority || a.order - b.order)
  return sorted[0]?.key ?? null
}

export function resetQueue(): void { waiting = []; counter = 0; emit() }

function subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener) } }

/** want 가 참이면 차례표에 줄을 서고, 자기 차례일 때만 true 를 돌려준다. 끝나면 finish(key). */
export function useCelebrationTurn(key: string, want: boolean, priority: number): boolean {
  useEffect(() => {
    if (!want) return
    enqueue(key, priority)
    return () => finish(key)
  }, [key, want, priority])
  const now = useSyncExternalStore(subscribe, current, () => null)
  return want && now === key
}
