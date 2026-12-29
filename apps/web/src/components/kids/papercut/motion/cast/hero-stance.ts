// apps/web/src/components/kids/papercut/motion/cast/hero-stance.ts
// 멈춘 그림의 자세 열넷(cast/hero-pose)을 관절로. 미리 굽는 쪽(scripts/play-world/grow/bake-poses)과 이 기기에서 굽는 쪽(grow/lead-picture)이 같은 것을 쓴다.
import type { PipRig } from '../rig/pip-rig'
import { sitting, stance, step, type Off, type Stance } from '../grow/stances'
import type { HeroPose } from './hero-pose'

export function heroStance(P: PipRig, pose: HeroPose): Off {
  switch (pose) {
    case 'mouth-a': case 'mouth-e': case 'mouth-o': { const o = stance(P, 'idle'); if (pose === 'mouth-o') P.face('oh'); else P.mouth(pose === 'mouth-a' ? 'mouthOpen' : 'mouthChew'); return o }
    case 'blink': { const o = stance(P, 'idle'); P.eyes(false); P.mouth('mouthSmile'); return o }
    case 'walk-a': return step(P, 2)
    case 'walk-b': return step(P, 6)
    case 'sleepy': { const o = sitting(P); P.joint('head').rotation = 0.14; P.face('sleepy'); return o }
    case 'read': { const o = sitting(P); for (const s of ['l', 'r'] as const) { P.front(`arm-upper-${s}`, true); P.reach(s, s === 'l' ? 800 : 1130, 1290, s === 'l' ? 1 : -1) } P.eyes(true, 0, 12); return o }
    default: return stance(P, pose as Stance)
  }
}
/** 읽는 책: view 안의 자리와 너비(조립 판 단위) */
export const heroBook = (P: PipRig) => ({ ...P.board(963, 1270), w: P.stage() === 3 ? 400 : 470 })
