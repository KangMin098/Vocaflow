// apps/web/src/components/kids/papercut/motion/cast/hero-pose.ts
// 앱 화면(홈 · 고르기 · 책 · 마침 · 지도)에 멈춘 그림으로 서는 핍을 지금의 「나」로 바꾼다. 자세 이름은 핍의 것 그대로 — 부르는 쪽은 달라지지 않는다.
// 그림은 관절 주인공을 자세마다 구운 것(scripts/play-world/grow/make_poses.py). 핍이면, 또 없는 자세면 핍의 그림 그대로.
import { useSyncExternalStore } from 'react'
import type { Who } from '../grow/cast'
import { leadNow, watchGrowth } from '../grow/growth'

export const HERO_POSES = ['idle', 'mouth-a', 'mouth-e', 'mouth-o', 'point', 'wave', 'cheer', 'nope', 'think', 'listen', 'walk-a', 'walk-b', 'sleepy', 'read'] as const
export type HeroPose = (typeof HERO_POSES)[number]
export const HERO_SIZE = { w: 480, h: 640 } as const
export const heroPoseUrl = (who: Who, pose: HeroPose): string => (who === 'pip' ? `/kids/papercut/${pose.startsWith('mouth') ? 'pip' : 'pip-pose'}-${pose}.webp` : `/kids/papercut/hero/${who}-${pose}.webp`)
/** 그림 이름표(pip-pose-idle · pip-mouth-a)의 핍 그림 한 장 → 그 주인공의 같은 자세 */
export function heroArt<T extends { key: string; src: string; w: number; h: number }>(art: T | null, who: Who = leadNow()): T | null {
  const pose = art && who !== 'pip' ? HERO_POSES.find(p => art.key === (p.startsWith('mouth') ? `pip-${p}` : `pip-pose-${p}`)) : undefined
  return art && pose ? { ...art, ...HERO_SIZE, src: heroPoseUrl(who, pose) } : art
}
/** 지금의 「나」. 자라거나 고르면 다시 그린다 */
export const useLeadWho = (): Who => useSyncExternalStore(watchGrowth, leadNow, () => 'pip')
