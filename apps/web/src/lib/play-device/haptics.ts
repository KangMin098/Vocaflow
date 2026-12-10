// apps/web/src/lib/play-device/haptics.ts
// 패드에서 손끝으로 느끼는 놀이: 효과음과 같은 순간에 짧은 진동을 준다.
// 웹(안드로이드 크롬)은 navigator.vibrate, 패드 앱은 configureHaptics 로 네이티브 진동(Capacitor Haptics)을 꽂는다.
// iPad 웹처럼 진동이 없는 기기는 조용히 넘어간다. 보호자가 이 기기에서 끌 수 있다.
import type { SfxName } from '@/lib/play-content/sfx'

export const PLAY_HAPTIC_KEY = 'everyen-play-haptics'

/** 진동 무늬(ms: 울림·쉼·울림…). 맞힘은 또렷하게, 다시 하기는 부드럽게 한 번, 축하는 두근두근. 300ms 안에 끝난다. */
export const HAPTIC: Partial<Record<SfxName, number[]>> = {
  tap: [6],
  flip: [8],
  open: [8],
  star: [10],
  burst: [12],
  correct: [14, 50, 22],
  retry: [28],
  combo: [10, 30, 10],
  'combo-hot': [10, 25, 10, 25, 18],
  stamp: [30],
  mail: [10, 30, 14],
  gift: [15, 40, 15, 40, 40],
  best: [20, 40, 20, 40, 60],
  finish: [20, 40, 20, 40, 60],
}

export type HapticDriver = (pattern: number[]) => void

let driver: HapticDriver | null = null
/** 패드 앱 셸이 네이티브 진동을 꽂는다(웹에서는 부르지 않는다). null 이면 웹 진동으로 돌아간다. */
export function configureHaptics(next: HapticDriver | null): void { driver = next }

export function hapticsEnabled(): boolean {
  try { return localStorage.getItem(PLAY_HAPTIC_KEY) !== 'off' } catch { return true }
}

export function setHapticsEnabled(on: boolean): boolean {
  try { localStorage.setItem(PLAY_HAPTIC_KEY, on ? 'on' : 'off'); return true } catch { return false }
}

/** 이 기기가 진동을 낼 수 있는지(보호자 설정에서 「이 기기는 진동이 없어요」를 정직하게 알린다). */
export function hapticsSupported(): boolean {
  return !!driver || (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function')
}

/** 효과음 이름에 맞는 진동을 한 번 낸다. 끔·미지원·오류는 아이에게 보이지 않는다. */
export function haptic(name: SfxName): void {
  const pattern = HAPTIC[name]
  if (!pattern || !hapticsEnabled()) return
  try {
    if (driver) driver(pattern)
    else if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate(pattern)
  } catch { /* 진동이 막힌 기기 — 조용히 넘어간다 */ }
}
