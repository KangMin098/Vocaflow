// apps/web/src/lib/play-device/stay-awake.ts
// 이야기·따라 읽기처럼 손을 떼고 듣는 동안 패드 화면이 꺼지지 않게 한다(Screen Wake Lock).
// 앱이 뒤로 갔다 돌아오면 잠금이 풀리므로 다시 잡는다. 지원하지 않는 기기는 조용히 넘어간다.
import { useEffect } from 'react'

type Sentinel = { release: () => Promise<void>; addEventListener?: (type: 'release', fn: () => void) => void }
type WakeLockNavigator = Navigator & { wakeLock?: { request: (type: 'screen') => Promise<Sentinel> } }

export function useStayAwake(active: boolean): void {
  useEffect(() => {
    if (!active || typeof navigator === 'undefined') return
    const lock = (navigator as WakeLockNavigator).wakeLock
    if (!lock) return
    let alive = true
    let held: Sentinel | null = null
    const acquire = async () => {
      if (!alive || held || document.visibilityState !== 'visible') return
      try {
        const sentinel = await lock.request('screen')
        if (!alive) { void sentinel.release().catch(() => {}); return }
        held = sentinel
        sentinel.addEventListener?.('release', () => { if (held === sentinel) held = null })
      } catch { /* 배터리 절약 모드 등 — 화면은 평소처럼 꺼질 수 있다 */ }
    }
    const visibility = () => { if (document.visibilityState === 'visible') void acquire() }
    void acquire()
    document.addEventListener('visibilitychange', visibility)
    return () => {
      alive = false
      document.removeEventListener('visibilitychange', visibility)
      if (held) void held.release().catch(() => {})
      held = null
    }
  }, [active])
}
