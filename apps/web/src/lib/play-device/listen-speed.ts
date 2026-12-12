// apps/web/src/lib/play-device/listen-speed.ts
// 거북이 듣기: 영어 소리를 천천히(0.75배) 듣는 켜고 끄기 + 같은 소리를 다시 들으면 저절로 조금 느리게(0.85배).
// 처음 듣는 아이가 소리를 놓쳐도 「한 번 더」가 곧 「더 또렷하게」가 되게 한다. 음높이는 그대로(preservesPitch 기본값).
import { useSyncExternalStore } from 'react'

export const LISTEN_SLOW_KEY = 'everyen-play-listen-slow'
export const SLOW_RATE = 0.75
export const AGAIN_RATE = 0.85

const listeners = new Set<() => void>()
let slow: boolean | null = null

function read(): boolean {
  if (slow === null) { try { slow = localStorage.getItem(LISTEN_SLOW_KEY) === '1' } catch { slow = false } }
  return slow
}

export function isListenSlow(): boolean { return read() }

export function setListenSlow(next: boolean): void {
  slow = next
  try { if (next) localStorage.setItem(LISTEN_SLOW_KEY, '1'); else localStorage.removeItem(LISTEN_SLOW_KEY) } catch { /* 이번 실행에서만 기억 */ }
  listeners.forEach(listener => listener())
}

export function useListenSlow(): [boolean, (next: boolean) => void] {
  const value = useSyncExternalStore(listener => { listeners.add(listener); return () => { listeners.delete(listener) } }, read, () => false)
  return [value, setListenSlow]
}

/** 이번 재생 속도: 거북이가 켜져 있으면 가장 느리게, 아니면 방금 들은 소리를 다시 들을 때만 조금 느리게. */
export function listenRate(src: string, previous: string | null, slowMode: boolean): number {
  if (slowMode) return SLOW_RATE
  return previous === src ? AGAIN_RATE : 1
}
