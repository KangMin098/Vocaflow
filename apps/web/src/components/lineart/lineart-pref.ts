// apps/web/src/components/lineart/lineart-pref.ts
// 작업 L — 「라인아트 보기」 켬/끔. 기본 끔. 플레이어 칩 · 본문 스위치 · 펼침이 같은 값을 본다(모듈 하나의 저장소).
// localStorage 는 try/catch — 막혀 있으면 이번 방문 동안만 기억한다. 서버 렌더 · 첫 그림은 항상 끔(OFF 화면과 같게).
import { useCallback, useSyncExternalStore } from 'react'

export const LINEART_PREF_KEY = 'vocaflow:lineart:on'

let value = false
let loaded = false
const listeners = new Set<() => void>()

function load() {
  if (loaded) return
  loaded = true
  try {
    value = window.localStorage.getItem(LINEART_PREF_KEY) === '1'
  } catch {
    value = false
  }
}

function subscribe(cb: () => void) {
  listeners.add(cb)
  load()
  if (value) queueMicrotask(cb)
  return () => listeners.delete(cb)
}

export function setLineArtOn(next: boolean) {
  loaded = true
  value = next
  try {
    window.localStorage.setItem(LINEART_PREF_KEY, next ? '1' : '0')
  } catch {
    // 저장이 막혀도 이번 방문 동안은 켠 상태를 유지한다
  }
  listeners.forEach((l) => l())
}

/** [켬 여부, 바꾸기] — 서버 스냅숏은 false */
export function useLineArtPref(): [boolean, (next: boolean) => void] {
  const on = useSyncExternalStore(subscribe, () => value, () => false)
  const set = useCallback((next: boolean) => setLineArtOn(next), [])
  return [on, set]
}

/** 테스트 전용 — 모듈 상태 초기화 */
export function __resetLineArtPrefForTest() {
  value = false
  loaded = false
  listeners.clear()
}
