// apps/web/src/components/kids/papercut/motion/cast/hero-pose.ts
// 앱 화면(홈 · 고르기 · 책 · 마침 · 지도)에 멈춘 그림으로 서는 핍을 지금의 「나」로 바꾼다. 자세 이름은 핍의 것 그대로 — 부르는 쪽은 달라지지 않는다.
// 그림은 관절 주인공을 자세마다 구운 것(scripts/play-world/grow/make_poses.py). 핍이면, 또 없는 자세면 핍의 그림 그대로.
import { useEffect, useState, useSyncExternalStore } from 'react'
import { craftNow, watchCraft } from '../craft/craft-state'
import type { Who } from '../grow/cast'
import { growthNow, leadNow, watchGrowth, wornKeepsakes } from '../grow/growth'
import { layeredOf } from '../rig/layered-art'

export const HERO_POSES = ['idle', 'mouth-a', 'mouth-e', 'mouth-o', 'point', 'wave', 'cheer', 'nope', 'think', 'listen', 'walk-a', 'walk-b', 'sleepy', 'read', 'blink'] as const
export type HeroPose = (typeof HERO_POSES)[number]
export const HERO_SIZE = { w: 480, h: 640 } as const
/** 핍의 그림 이름 */
const pipKey = (p: HeroPose) => (p === 'blink' ? 'pip-eyes-closed' : p.startsWith('mouth') ? `pip-${p}` : `pip-pose-${p}`)
const poseOf = (key: string): HeroPose | undefined => HERO_POSES.find(p => key === pipKey(p))
/** 새 그림의 멈춘 자세(scripts/play-world/layered/hero/make-stills.py). 아직 새 그림이 없는 아이면 null */
export const newPoseUrl = (who: Who, pose: HeroPose | 'sit'): string | null => { const s = layeredOf(who)?.sheet; return s?.includes('/anime/hero/') ? s.replace('/hero/', '/still/').replace('.webp', `-${pose}.webp`) : null }
export const heroPoseUrl = (who: Who, pose: HeroPose): string => newPoseUrl(who, pose) ?? `/kids/papercut/${who === 'pip' ? pipKey(pose) : `hero/${who}-${pose}`}.webp`
/** 그림 이름표(pip-pose-idle · pip-mouth-a)의 핍 그림 한 장 → 그 주인공의 같은 자세 */
export function heroArt<T extends { key: string; src: string; w: number; h: number }>(art: T | null, who: Who = leadNow()): T | null {
  const pose = art && (who !== 'pip' || layeredOf(who)) ? poseOf(art.key) : undefined
  return art && pose ? { ...art, ...HERO_SIZE, src: heroPoseUrl(who, pose) } : art
}
/** 섬 지도에 서는 주인공. 핍이면 넘어온 그대로(걷기 시트까지), 아니면 그 주인공의 자세 다섯 — 걷기는 두 장을 번갈아. 지닌 것을 입은 그림이 이미 구워져 있으면 그것으로 */
export function heroMapPip<T extends { idle: string; walkA: string; walkB: string; blink?: string; point?: string; sheet?: unknown }>(pip: T, who: Who = leadNow()): T {
  if (who === 'pip' && !layeredOf(who)) return pip
  const key = layeredOf(who) ? '' : dressKey(), at = (p: HeroPose) => (key && bakery?.heroReady(who, p, key)) || heroPoseUrl(who, p)
  return { ...pip, idle: at('idle'), walkA: at('walk-a'), walkB: at('walk-b'), blink: at('blink'), point: at('point'), sheet: undefined }
}
/** 지금의 「나」. 자라거나 고르면 다시 그린다 */
export const useLeadWho = (): Who => useSyncExternalStore(watchGrowth, leadNow, () => 'pip')

/** 지닌 것과 지은 말을 한 줄로. 빈 글이면 벗은 그림 그대로다 */
const dressKey = (): string => { const c = JSON.stringify(craftNow().look), w = wornKeepsakes(growthNow().islandsDone).join(); return w || c !== '{"things":[]}' ? `${w}|${c}` : '' }
type Art = { key: string; src: string; w: number; h: number }
/** 멈춘 핍 그림들 → 지금 「나」의 같은 자세, 지닌 것까지 입고. 처음에는 벗은 그림이 서고, 이 기기에서 다 구우면 같은 자리에서 갈아입는다. 첫 장(지금 보이는 자세)부터 굽는다.
 *  on 이 false 면 아무것도 하지 않는다(핍 그림이 아닌 원화) */
export function useHeroArt<T extends Art>(arts: readonly (T | null)[], on: boolean): (T | null)[] {
  const who = useLeadWho(), a = useSyncExternalStore(watchGrowth, dressKey, () => ''), b = useSyncExternalStore(watchCraft, dressKey, () => ''), key = on && !layeredOf(who) ? a || b : '' /* 새 그림은 제 차림이 있어 종이 물건을 덧입지 않는다 */, [, seen] = useState(0), names = on ? arts.map(x => x?.key ?? '').join() : ''
  useEffect(() => {
    if (!key || typeof document === 'undefined') return
    let live = true; const list = names.split(',').map(poseOf).filter((p): p is HeroPose => !!p)
    void import('../grow/lead-picture').then(m => { bakery = m; if (live) seen(n => n + 1); list.forEach((p, i) => { if (!m.heroReady(who, p, key)) void m.heroPicture(who, p, key, heroPoseUrl(who, p), i === 0).then(u => { if (live && u) seen(n => n + 1) }) }) }).catch(() => undefined)
    return () => { live = false }
  }, [key, names, who])
  if (!on) return arts as (T | null)[]
  return arts.map(x => { const still = heroArt(x, who), p = x && key ? poseOf(x.key) : undefined, url = p ? bakery?.heroReady(who, p, key) : undefined; return still && url ? { ...still, src: url } : still })
}
let bakery: typeof import('../grow/lead-picture') | null = null
