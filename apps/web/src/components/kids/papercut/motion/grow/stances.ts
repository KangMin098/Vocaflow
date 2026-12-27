// apps/web/src/components/kids/papercut/motion/grow/stances.ts
// 멈춘 자세와 걸음 — 관절 주인공이 한 장 그림과 걷기 시트의 자리에 설 때 쓴다. 누구든 같은 함수, 결(TEMPER)만 다르다.
import type { PipRig } from '../rig/pip-rig'
import { TEMPER } from './cast'

/** 앱의 멈춘 그림 이름(pip-pose-*) */
export const STANCES = ['idle', 'point', 'wave', 'cheer', 'nope', 'think', 'listen', 'read', 'sleepy', 'sit'] as const
export type Stance = (typeof STANCES)[number]
type Off = { x: number; y: number; r: number }
const both = (f: (s: 'l' | 'r', d: 1 | -1) => void) => { f('l', 1); f('r', -1) }
/** 결마다 선 모습이 조금 다르다: 기웃(고개) · 가슴을 폄 · 가만히 · 삐딱 */
const LEAN = { curious: { head: 0.09, body: 0.02, arm: 0.06 }, brave: { head: -0.03, body: 0, arm: 0.3 }, calm: { head: 0.02, body: 0, arm: 0 }, playful: { head: -0.12, body: -0.05, arm: 0.16 } } as const

export function stance(P: PipRig, n: Stance): Off {
  const J = P.joint, L = LEAN[TEMPER[P.who()]], up = (s: 'l' | 'r') => P.front(`arm-upper-${s}`, true), off: Off = { x: 0, y: 0, r: 0 }
  P.reset(); J('head').rotation = L.head; J('body').rotation = L.body; both((s, d) => { J(`arm-upper-${s}`).rotation = d * L.arm * 0.5; J(`arm-lower-${s}`).rotation = d * L.arm * -0.5; J(`leg-upper-${s}`).rotation = -L.body })
  switch (n) {
    case 'point': up('r'); J('arm-upper-r').rotation = -1.3; J('arm-lower-r').rotation = -0.16; P.turn(0.7); P.face('oh'); break
    case 'wave': up('l'); J('arm-upper-l').rotation = P.stage() === 1 ? 1.62 : 1.95; J('arm-lower-l').rotation = 0.36; P.openHand('l', true); P.face('happy'); break
    case 'cheer': both((s, d) => { up(s); J(`arm-upper-${s}`).rotation = d * (P.stage() === 1 ? 1.75 : 2.15); J(`arm-lower-${s}`).rotation = d * 0.3; P.openHand(s, true); J(`leg-upper-${s}`).rotation = d * 0.24; J(`leg-lower-${s}`).rotation = -d * 0.3 }); off.y = -70; P.face('laugh'); break
    case 'nope': P.reach('l', 900, 1230, 1); P.reach('r', 1026, 1230, -1); up('l'); up('r'); J('head').rotation = -0.1; P.face('sad'); break
    case 'think': up('r'); P.reach('r', 1060, 972, 1); J('head').rotation = 0.1; P.face('think'); break
    case 'listen': up('r'); P.reach('r', 1330, 800, 1); P.openHand('r', true); J('head').rotation = 0.14; P.turn(0.4); P.face('oh'); break
    case 'read': up('l'); up('r'); P.reach('l', 770, 1268, 1); P.reach('r', 1156, 1268, -1); P.eyes(true, 0, 12); break
    case 'sleepy': J('head').rotation = 0.16; J('head').y += 14; P.face('sleepy'); break
    case 'sit': return sitting(P)
    case 'idle': break
  }
  return off
}
/** 땅에 앉기: 두 다리를 앞으로 */
export function sitting(P: PipRig): Off { P.reset(); both((s, d) => { P.joint(`leg-upper-${s}`).rotation = d * 1.3; P.joint(`leg-lower-${s}`).rotation = -d * 0.12; P.reach(s, 963 - d * 150, 1400, s === 'l' ? -1 : 1) }); P.joint('tail').rotation = 0.2; P.tuck(0.56); return { x: 0, y: P.seat(), r: 0 } }

/** 걷기 시트의 열여섯 칸을 관절로. 0~7 걸음 · 8 움츠림 · 9~12 뛰어오름과 내려옴 · 13 · 14 내려앉음 · 15 서기. fast = 달리기 */
export function step(P: PipRig, cell: number, fast = false): Off {
  const J = P.joint, i = Math.max(0, Math.min(15, cell)), off: Off = { x: 0, y: 0, r: 0 }, g = P.stage()
  P.reset(); P.turn(0.9)
  if (i < 8) {
    // 한 걸음: 엉덩이 → 무릎 → 발, 팔은 반대로, 머리는 반 박자 늦게. 앞을 보고 선 조각이라 두 다리를 가운데로 모아 옆걸음처럼 보이게 한다
    const a = (i / 8) * 2 * Math.PI, big = (fast ? 0.86 : 0.6) * (TEMPER[P.who()] === 'brave' ? 1.15 : TEMPER[P.who()] === 'calm' ? 0.82 : 1)
    both((s, d) => { const f = a + (d > 0 ? 0 : Math.PI), swing = Math.sin(f); J(`leg-upper-${s}`).x += d * (g === 1 ? 74 : 58); J(`leg-upper-${s}`).rotation = -big * swing; J(`leg-lower-${s}`).rotation = big * (0.25 + 0.95 * Math.max(0, Math.cos(f))) * (swing < 0.5 ? 1 : 0.6); J(`arm-upper-${s}`).rotation = big * 0.95 * swing; J(`arm-lower-${s}`).rotation = -(fast ? 0.9 : 0.35) * (0.6 + 0.4 * Math.abs(swing)) })
    const rise = Math.abs(Math.cos(a)); off.y = -(fast ? 44 : 26) * rise + 10; J('body').rotation = 0.05 + (fast ? 0.1 : 0); J('head').rotation = -0.04 + 0.035 * Math.sin(2 * a - 0.8); J('head').y += 8 * (1 - rise); J('tail').rotation = 0.16 * Math.sin(2 * a - 1.2)
    return off
  }
  const crouch = (k: number) => { both((s, d) => { J(`leg-upper-${s}`).rotation = d * 0.7 * k; J(`leg-lower-${s}`).rotation = -d * 0.9 * k; J(`arm-upper-${s}`).rotation = d * 0.3 * k }); off.y = 120 * k * (P.seat() / 290); J('head').y += 14 * k }
  if (i === 8) crouch(0.8); else if (i === 13) crouch(1); else if (i === 14) crouch(0.4)
  else if (i < 13) { const open = i === 9 ? 0.7 : i === 10 ? 1.5 : i === 11 ? 1.7 : 0.9; both((s, d) => { P.front(`arm-upper-${s}`, true); J(`arm-upper-${s}`).rotation = d * open; J(`arm-lower-${s}`).rotation = d * 0.2; J(`leg-upper-${s}`).rotation = d * (i === 11 ? 0.55 : 0.2); J(`leg-lower-${s}`).rotation = -d * (i === 11 ? 1 : 0.35) }); if (i === 9) { P.reach('r', 1300, 1080, 1); J('body').rotation = 0.08 } if (i === 11) P.mouth('mouthOpen') }
  else { J('head').rotation = LEAN[TEMPER[P.who()]].head * 0.5 }
  return off
}

const clamp = (v: number) => Math.min(1, Math.max(0, v)), hump = (k: number) => Math.sin(Math.PI * clamp(k)), ease = (k: number) => { const v = clamp(k); return v * v * (3 - 2 * v) }
/** 서서 쉬는 숨. 결마다 다르다: 기웃 · 발끝으로 들썩 · 천천히 · 몸을 까딱. t 초, still = 움직임 줄이기 */
export function rest(P: PipRig, t: number, still = false): Off {
  const o = stance(P, 'idle'); if (still) return o
  const J = P.joint, T = TEMPER[P.who()], b = Math.sin(t * (T === 'calm' ? 1.7 : 2.3))
  J('tail').rotation += 0.09 * Math.sin(t * 1.8); for (const i of [1, 2, 3]) { J(`gill-l${i}`).rotation = 0.03 * Math.sin(t * 2.6 + i); J(`gill-r${i}`).rotation = -0.03 * Math.sin(t * 2.6 + i + 0.4) }
  J('head').rotation += 0.02 * b; J('head').y += 3 * b
  if (T === 'curious') { const k = hump(((t % 5.2) - 3.4) / 1.4); J('head').rotation += 0.13 * k; J('body').rotation += 0.05 * k; P.turn(0.8 * k) } // 가끔 기웃
  else if (T === 'brave') { const k = Math.abs(Math.sin(t * 2.6)) * hump(((t % 4.6) - 3) / 1.2); o.y -= 26 * k; both((s, d) => { J(`arm-upper-${s}`).rotation += d * 0.16 * k }) } // 발끝으로 들썩
  else if (T === 'playful') { const k = 0.06 * Math.sin(t * 3.4); J('body').rotation += k; both(s => { J(`leg-upper-${s}`).rotation -= k }); J('head').rotation -= 1.6 * k } // 몸을 까딱
  if ((t + 0.7) % (T === 'calm' ? 4.6 : 3.7) > (T === 'calm' ? 4.36 : 3.56)) P.eyes(false)
  return o
}
/** 인사: 처음 만날 때와 고를 때(k 0 → 1). 결마다 다른 인사 — 다가와 손 흔들기 · 크게 뛰어오르기 · 가슴에 손 얹고 고개 숙이기 · 한 바퀴 돌고 짠. sx = 좌우 눌림(돌기) */
export function hello(P: PipRig, k: number, t: number): Off & { sx: number } {
  const T = TEMPER[P.who()], J = P.joint, on = ease(k / 0.25) * (1 - ease((k - 0.8) / 0.2)), o = { ...rest(P, t), sx: 1 }, up = (s: 'l' | 'r') => P.front(`arm-upper-${s}`, true)
  if (on <= 0) return o
  if (T === 'curious') { up('l'); P.openHand('l', on > 0.5); J('arm-upper-l').rotation = (P.stage() === 1 ? 1.6 : 1.95) * on; J('arm-lower-l').rotation = on * (0.3 + 0.32 * Math.sin(t * 13)); J('body').rotation = 0.07 * on; J('head').rotation = 0.12 * on; o.x = 26 * on; P.face('happy') }
  else if (T === 'brave') { const j = hump((k - 0.18) / 0.42), dip = hump(k / 0.2) + 0.7 * hump((k - 0.58) / 0.2); o.y = -230 * j + 46 * dip; both((s, d) => { up(s); J(`arm-upper-${s}`).rotation = d * (P.stage() === 1 ? 1.75 : 2.1) * on * (1 - 0.6 * dip); J(`arm-lower-${s}`).rotation = d * 0.35 * on; J(`leg-upper-${s}`).rotation = d * (0.4 * j + 0.35 * dip); J(`leg-lower-${s}`).rotation = -d * (0.8 * j + 0.5 * dip) }); P.face('laugh') }
  else if (T === 'calm') { up('r'); P.reach('r', 1214 - (1214 - 1010) * on, 1344 - (1344 - 1200) * on, -1); J('head').rotation = 0.05 * on; J('head').y += 26 * on; J('body').rotation = 0.02 * on; P.face(k > 0.3 && k < 0.7 ? 'proud' : 'calm') }
  else { const spin = ease((k - 0.1) / 0.5); o.sx = k > 0.1 && k < 0.6 ? Math.cos(spin * 2 * Math.PI) : 1; o.y = -90 * hump((k - 0.1) / 0.5); if (Math.abs(o.sx) < 0.08) o.sx = 0.08 * Math.sign(o.sx || 1); const ta = ease((k - 0.56) / 0.1) * (1 - ease((k - 0.86) / 0.14)); both((s, d) => { up(s); P.openHand(s, ta > 0.5); J(`arm-upper-${s}`).rotation = d * (0.5 * on + 1.1 * ta); J(`arm-lower-${s}`).rotation = d * 0.3 * ta }); J('body').rotation = -0.08 * ta; J('head').rotation = 0.16 * ta; P.face(ta > 0.3 ? 'laugh' : 'happy') }
  return o
}
/** 재주에 결을 얹는다: 같은 동사, 같은 뜻, 다른 몸버릇. poseTrick 다음에 부른다 */
export function flavour(P: PipRig, k: number, q: { x: number; y: number; r: number; sx: number; sy: number }): typeof q {
  const T = TEMPER[P.who()], J = P.joint, out = 1 - hump(k)
  if (T === 'brave') { J('head').rotation -= 0.05 * hump(k); return { ...q, y: q.y * 1.16, sy: q.sy * (1 + 0.04 * hump((k - 0.1) / 0.5)) } }
  if (T === 'calm') { J('head').rotation += 0.05 * hump(k); return { ...q, y: q.y * 0.88 } } // 작고 꼼꼼하게
  if (T === 'playful') { J('head').rotation += 0.12 * Math.sin(k * 4 * Math.PI) * (0.4 + 0.6 * out); return { ...q, r: q.r + 0.05 * Math.sin(k * 4 * Math.PI) } }
  const peek = hump(k / 0.22); J('head').rotation += 0.1 * peek; return { ...q, x: q.x + 18 * peek } // 먼저 기웃하고 한다
}
