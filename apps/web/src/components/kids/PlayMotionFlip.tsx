// apps/web/src/components/kids/PlayMotionFlip.tsx
// 63차 3 — PLAY_FRIENDS 화면의 가벼운 움직임. 둘 다 그림 한 겹(img)이라 Pixi 장면이 없는 자리(홈 칸 · 등대지기)에 놓는다.
//  - HeroFlip: 주인공의 멈춘 자세 그림을 넘긴다(쉬기 ↔ 눈 감기 · 인사 · 기쁨). 판 주소는 hero-pose(heroPoseUrl) 그대로 — 켜지면 Storage 판.
//  - FriendWarp: 말벗 그림 한 장을 휘어 다섯 몸짓(hop · wave · nod · sway · peek)을 만든다. 그림을 더 받지 않는다.
// 움직임 줄이기: 넘기기는 눈 감기만 남기고, 휘기는 옅게 나타나기만(이동 · 회전 · 크기 없음). 아이 화면에 글이 없다.
'use client'
import { useEffect, useState } from 'react'
import { heroPoseUrl, type HeroPose } from './papercut/motion/cast/hero-pose'
import type { Who } from './papercut/motion/grow/cast'

export type FlipMood = 'idle' | 'greet' | 'cheer'
/** 몸짓마다 넘기는 차례(자세 · 머무는 ms). 쉬기는 눈만 감는다 */
export const FLIP_STEPS: Readonly<Record<FlipMood, readonly (readonly [HeroPose, number])[]>> = {
  idle: [['idle', 3000], ['blink', 140]],
  greet: [['wave', 420], ['idle', 260], ['wave', 420], ['idle', 1800], ['blink', 140]],
  cheer: [['cheer', 520], ['idle', 300], ['cheer', 520], ['idle', 1600], ['blink', 140]],
}
/** 움직임 줄이기: 눈 감기만 */
export const flipSteps = (mood: FlipMood, reduced: boolean): readonly (readonly [HeroPose, number])[] => (reduced ? FLIP_STEPS.idle : FLIP_STEPS[mood])

export function HeroFlip({ who, mood = 'idle', size = 160, reduced = false }: { who: Who; mood?: FlipMood; size?: number; reduced?: boolean }) {
  const steps = flipSteps(mood, reduced), [at, setAt] = useState(0)
  useEffect(() => { setAt(0) }, [mood, reduced, who])
  useEffect(() => { const id = window.setTimeout(() => setAt(i => (i + 1) % steps.length), steps[at % steps.length][1]); return () => window.clearTimeout(id) }, [at, steps])
  // 모든 자세를 한 번 올려 두어 넘길 때 비지 않게(숨긴 img)
  const poses = [...new Set(steps.map(s => s[0]))], pose = steps[at % steps.length][0]
  return <span data-slot="hero-flip" data-pose={pose} style={{ position: 'relative', display: 'inline-block', width: size, height: size * 4 / 3 }}>
    {poses.map(p => <img key={p} src={heroPoseUrl(who, p)} alt="" aria-hidden="true" width={size} height={size * 4 / 3} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain', visibility: p === pose ? 'visible' : 'hidden' }} />)}
  </span>
}

export const WARP_GESTURES = ['hop', 'wave', 'nod', 'sway', 'peek'] as const
export type WarpGesture = (typeof WARP_GESTURES)[number]
/** 말벗마다 몸짓 하나(레벨로 고른다 · 늘 같다) */
export const gestureOf = (level: number): WarpGesture => WARP_GESTURES[(Math.max(1, level) - 1) % WARP_GESTURES.length]
const KEYS = `
@keyframes vf-warp-hop{0%,100%{transform:translateY(0) scale(1,1)}18%{transform:translateY(0) scale(1.08,.9)}45%{transform:translateY(-14%) scale(.95,1.06)}70%{transform:translateY(0) scale(1.06,.93)}}
@keyframes vf-warp-wave{0%,100%{transform:rotate(0) skewX(0)}25%{transform:rotate(-7deg) skewX(4deg)}75%{transform:rotate(7deg) skewX(-4deg)}}
@keyframes vf-warp-nod{0%,100%{transform:scale(1,1) skewY(0)}40%{transform:scale(1.03,.94) skewY(3deg)}60%{transform:scale(1,1) skewY(-1deg)}}
@keyframes vf-warp-sway{0%,100%{transform:skewX(0)}50%{transform:skewX(-6deg) translateX(3%)}}
@keyframes vf-warp-peek{0%,100%{transform:scale(1,1)}30%{transform:scale(.86,1.1)}55%{transform:scale(1.08,.95)}}
@keyframes vf-warp-fade{from{opacity:.4}to{opacity:1}}
@media (prefers-reduced-motion: reduce){[data-slot="friend-warp"] img{animation:vf-warp-fade var(--dur-slow,600ms) ease-out 1 !important;transform:none !important}}`

export function FriendWarp({ image, name, gesture, size = 96, reduced = false }: { image: string; name: string; gesture: WarpGesture; size?: number; reduced?: boolean }) {
  const anim = reduced ? 'vf-warp-fade 600ms ease-out 1' : `vf-warp-${gesture} ${gesture === 'sway' ? 2400 : 1600}ms ease-in-out infinite`
  return <span data-slot="friend-warp" data-gesture={gesture} style={{ display: 'inline-block', width: size, height: size }}>
    <style>{KEYS}</style>
    <img src={image} alt={name} width={size} height={size} style={{ width: '100%', height: '100%', objectFit: 'contain', transformOrigin: '50% 100%', animation: anim }} />
  </span>
}
