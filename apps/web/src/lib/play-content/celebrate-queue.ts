// apps/web/src/lib/play-content/celebrate-queue.ts
// 축하 연출 차례표 — 진화·도장·상자 같은 큰 연출이 한 순간에 겹치면 우선순위대로 하나씩 보여 준다.
// 낮은 숫자가 먼저(진화 1 → 도장 2 → 상자 3). 한 연출이 끝나면(done) 다음 차례가 시작된다.
// 안전장치: 차례를 쥔 연출이 제한 시간 안에 finish 하지 않으면 자동으로 차례를 놓고,
// 쥔 컴포넌트가 사라지면 차례를 놓으며, 경로가 바뀌면 차례표를 비운다.

import { useEffect, useSyncExternalStore } from 'react'

interface Entry { key: string; priority: number; order: number }

export interface CelebrationTimers {
  setTimeout: (fn: () => void, ms: number) => unknown
  clearTimeout: (handle: unknown) => void
}

export const DEFAULT_TURN_TIMEOUT_MS = 8000

const realTimers: CelebrationTimers = {
  setTimeout: (fn, ms) => globalThis.setTimeout(fn, ms),
  clearTimeout: handle => globalThis.clearTimeout(handle as ReturnType<typeof globalThis.setTimeout>),
}
const realPath = (): string | null => (typeof window === 'undefined' ? null : window.location.pathname)

let timers: CelebrationTimers = realTimers
let timeoutMs = DEFAULT_TURN_TIMEOUT_MS
let readPath: () => string | null = realPath

let waiting: Entry[] = []
let counter = 0
let armedKey: string | null = null
let armedHandle: unknown = null
let lastPath: string | null = null
const listeners = new Set<() => void>()
const emit = () => { for (const listener of listeners) listener() }

/** 테스트·특수 환경용 — 타이머·제한 시간·경로 읽기를 바꾼다. 인자 없이 부르면 기본값으로 되돌린다. */
export function configureCelebrations(options: { timers?: CelebrationTimers; timeoutMs?: number; readPath?: () => string | null } = {}): void {
  disarm()
  timers = options.timers ?? realTimers
  timeoutMs = options.timeoutMs ?? DEFAULT_TURN_TIMEOUT_MS
  readPath = options.readPath ?? realPath
  arm()
}

function disarm(): void {
  if (armedHandle !== null) timers.clearTimeout(armedHandle)
  armedHandle = null
  armedKey = null
}

/** 맨 앞 차례가 바뀌었으면 제한 시간 타이머를 새로 건다. */
function arm(): void {
  const head = current()
  if (head === armedKey) return
  disarm()
  if (head === null) return
  armedKey = head
  armedHandle = timers.setTimeout(() => {
    armedHandle = null
    armedKey = null
    finish(head)
  }, timeoutMs)
}

/** 경로가 바뀌었으면 이전 화면의 차례표를 비운다. */
function checkRoute(): void {
  const path = readPath()
  if (path === null) return
  if (lastPath !== null && path !== lastPath) clearAll()
  lastPath = path
}

function clearAll(): boolean {
  disarm()
  const had = waiting.length > 0
  waiting = []
  counter = 0
  return had
}

export function enqueue(key: string, priority: number): void {
  checkRoute()
  if (waiting.some(entry => entry.key === key)) return
  waiting = [...waiting, { key, priority, order: counter++ }]
  arm()
  emit()
}

export function finish(key: string): void {
  const next = waiting.filter(entry => entry.key !== key)
  if (next.length === waiting.length) return
  waiting = next
  arm()
  emit()
}

/** 지금 차례인 연출 키(없으면 null) */
export function current(): string | null {
  let best: Entry | undefined
  for (const entry of waiting) {
    if (!best || entry.priority < best.priority || (entry.priority === best.priority && entry.order < best.order)) best = entry
  }
  return best?.key ?? null
}

/** 경로 전환 등에서 차례표 전체를 비운다. */
export function resetCelebrations(): void {
  clearAll()
  lastPath = readPath()
  emit()
}

/** 예전 이름 — resetCelebrations 와 같다. */
export const resetQueue = resetCelebrations

function subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener) } }

/** want 가 참이면 차례표에 줄을 서고, 자기 차례일 때만 true 를 돌려준다. 끝나면 finish(key).
 *  컴포넌트가 사라지거나 want 가 거짓이 되면 차례를 놓는다. */
export function useCelebrationTurn(key: string, want: boolean, priority: number): boolean {
  useEffect(() => {
    if (!want) return
    enqueue(key, priority)
    return () => finish(key)
  }, [key, want, priority])
  const now = useSyncExternalStore(subscribe, current, () => null)
  return want && now === key
}
