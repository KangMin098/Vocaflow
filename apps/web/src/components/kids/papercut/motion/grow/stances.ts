// apps/web/src/components/kids/papercut/motion/grow/stances.ts
// 멈춘 자세와 걸음 — 관절 주인공이 한 장 그림과 걷기 시트의 자리에 설 때 쓴다. 누구든 같은 함수, 결(TEMPER)만 다르다.
import { arrive, beat, bowed, leap, twirl } from '../principles'
import type { PipRig } from '../rig/pip-rig'
import { TEMPER, type Who } from './cast'

/** 앱의 멈춘 그림 이름(pip-pose-*) */
export const STANCES = ['idle', 'point', 'wave', 'cheer', 'nope', 'think', 'listen', 'read', 'sleepy', 'sit'] as const
export type Stance = (typeof STANCES)[number]
export type Off = { x: number; y: number; r: number }
const both = (f: (s: 'l' | 'r', d: 1 | -1) => void) => { f('l', 1); f('r', -1) }
/** 결마다 선 모습이 조금 다르다: 기웃(고개) · 가슴을 폄 · 가만히 · 삐딱 */
const LEAN = { curious: { head: 0.09, body: 0.02, arm: 0.06 }, brave: { head: -0.03, body: 0, arm: 0.3 }, calm: { head: 0.02, body: 0, arm: 0 }, playful: { head: -0.12, body: -0.05, arm: 0.16 } } as const

/** 셋째 무리는 두 발에 똑같이 서지 않는다: 한 다리에 무게를 싣고, 골반과 어깨가 반대로 기울고, 두 손이 저마다 할 일이 있다. side = 무게를 싣는 다리, sway = 숨에 따라 조금 옮겨 싣는 만큼 */
const WEIGHT: Partial<Record<Who, { side: 1 | -1; hold: (P: PipRig, b: number) => void }>> = {
  ren: { side: 1, hold: (P, b) => { P.front('arm-upper-l', true); P.reach('l', 900, 1262 + 4 * b, 1); P.hand('l', 'soft'); P.joint('arm-upper-r').rotation = -0.1; P.joint('arm-lower-r').rotation = 0.16 } }, // 한 손은 띠 위에
  lum: { side: -1, hold: (P, b) => { P.front('arm-upper-r', true); P.reach('r', 1296, 1140 - 6 * b, 1); P.hand('r', 'soft'); P.joint('arm-upper-l').rotation = 0.12; P.joint('arm-lower-l').rotation = -0.2 } }, // 한 손을 옆으로 가볍게 들고
  vox: { side: 1, hold: (P, b) => { for (const s of ['l', 'r'] as const) { P.front(`arm-upper-${s}`, true); P.reach(s, s === 'l' ? 782 : 1146, 1372 + 3 * b); P.hand(s, 'fist') } } }, // 두 주먹을 허리에
  wim: { side: -1, hold: (P, b) => { P.front('arm-upper-l', true); P.reach('l', 790, 1376 + 3 * b); P.hand('l', 'fist'); P.joint('arm-upper-r').rotation = -0.34; P.joint('arm-lower-r').rotation = -0.3; P.hand('r', 'soft') } }, // 한 손은 허리, 한 손은 활짝
}
/** 무게 싣기. arms = 두 손까지. 다른 짓이 손을 쓰면 끈다 */
export function weigh(P: PipRig, b = 0, amount = 1, arms = true): number {
  const w = WEIGHT[P.who()]; if (!w || amount <= 0) return 0
  const J = P.joint, d = w.side, k = amount * (1 + 0.12 * b), free = d > 0 ? 'l' : 'r'
  J('body').rotation += 0.045 * d * k; J('head').rotation -= 0.085 * d * k; both(s => { J(`leg-upper-${s}`).rotation -= 0.045 * d * k })
  J(`leg-upper-${free}`).rotation += d * 0.13 * k; J(`leg-lower-${free}`).rotation -= d * 0.1 * k; J(`leg-upper-${free}`).y -= 12 * k
  if (arms) w.hold(P, b)
  return 20 * d * k
}

/** 셋째 무리의 기쁨: 두 팔을 다 들지 않는다. 무게를 한 다리에 싣고 저마다 하나로 말한다 */
function cheerOne(P: PipRig, off: Off): void {
  const J = P.joint, w = P.who(); off.x += weigh(P, 0, 1.5, false); P.face(w === 'ren' ? 'proud' : 'laugh')
  if (w === 'vox') { P.front('arm-upper-r', true); J('arm-upper-r').rotation = -2.55; J('arm-lower-r').rotation = -0.1; P.hand('r', 'fist'); P.front('arm-upper-l', true); P.reach('l', 782, 1372); P.hand('l', 'fist'); J('head').rotation -= 0.08 } // 주먹 하나를 높이
  else if (w === 'ren') { P.front('arm-upper-l', true); P.reach('l', 940, 1180, 1); P.hand('l', 'soft'); P.front('arm-upper-r', true); J('arm-upper-r').rotation = -1.9; J('arm-lower-r').rotation = -0.45; P.openHand('r', true); J('head').rotation += 0.1 } // 가슴에 손을 얹고 한 손을 편다
  else if (w === 'lum') { P.front('arm-upper-l', true); P.reach('l', 900, 1130, 1); P.hand('l', 'fist'); P.front('arm-upper-r', true); J('arm-upper-r').rotation = -1.95; J('arm-lower-r').rotation = -0.3; P.openHand('r', true); J('head').rotation += 0.14; off.y = -30 } // 한 손은 가슴에 쥐고 한 손을 활짝, 까치발
  else { P.front('arm-upper-l', true); J('arm-upper-l').rotation = 2.3; J('arm-lower-l').rotation = 0.2; P.openHand('l', true); P.front('arm-upper-r', true); J('arm-upper-r').rotation = -1.15; J('arm-lower-r').rotation = -0.2; P.openHand('r', true); J('leg-lower-r').rotation -= 0.5; J('leg-upper-r').rotation -= 0.35; off.y = -40 } // 한 발로 서서 짠
}

export function stance(P: PipRig, n: Stance): Off {
  const J = P.joint, L = LEAN[TEMPER[P.who()]], up = (s: 'l' | 'r') => P.front(`arm-upper-${s}`, true), off: Off = { x: 0, y: 0, r: 0 }
  P.reset(); J('head').rotation = L.head; J('body').rotation = L.body; both((s, d) => { J(`arm-upper-${s}`).rotation = d * L.arm * 0.5; J(`arm-lower-${s}`).rotation = d * L.arm * -0.5; J(`leg-upper-${s}`).rotation = -L.body })
  const act = ({ point: 'point', wave: 'wave', think: 'curious', listen: 'listen', read: 'read' } as Partial<Record<Stance, string>>)[n]; if (act) P.act(act)
  switch (n) {
    case 'point': up('r'); P.hand('r', 'point'); weigh(P, 0, 1, false); J('arm-upper-r').rotation = -1.3; J('arm-lower-r').rotation = -0.16; P.turn(0.7); P.face('oh'); break
    case 'wave': up('l'); J('arm-upper-l').rotation = P.stage() === 1 ? 1.62 : 1.95; J('arm-lower-l').rotation = 0.36; P.openHand('l', true); P.face('happy'); break
    case 'cheer': if (P.stage() === 3) { cheerOne(P, off); break } both((s, d) => { up(s); J(`arm-upper-${s}`).rotation = d * (P.stage() === 1 ? 1.75 : 1.86); J(`arm-lower-${s}`).rotation = d * (P.stage() === 1 ? 0.3 : 0.12); P.openHand(s, true); J(`leg-upper-${s}`).rotation = d * 0.24; J(`leg-lower-${s}`).rotation = -d * 0.3 }); off.y = -70; P.face('laugh'); break
    case 'nope': P.reach('l', 900, 1230, 1); P.reach('r', 1026, 1230, -1); up('l'); up('r'); J('head').rotation = -0.1; P.face('think'); break // 틀려도 실망한 얼굴을 하지 않는다(12-28)
    case 'think': up('r'); if (P.stage() === 3) { P.reach('r', 1064, 1046, -1); P.hand('r', 'soft'); P.reach('l', 1090, 1236, 1); up('l'); P.hand('l', 'soft') } else P.reach('r', 1060, 972, 1); weigh(P, 0, 1, false); J('head').rotation = 0.1; P.face('think'); break
    case 'listen': up('r'); P.reach('r', P.stage() === 3 ? 1372 : 1330, 800, P.stage() === 3 ? -1 : 1); P.openHand('r', true); J('head').rotation = 0.14; P.turn(0.4); P.face('oh'); break
    case 'read': up('l'); up('r'); P.reach('l', 770, 1268, 1); P.reach('r', 1156, 1268, -1); P.eyes(true, 0, 12); break
    case 'sleepy': J('head').rotation = 0.16; J('head').y += 14; P.face('sleepy'); break
    case 'sit': return sitting(P)
    case 'idle': off.x += weigh(P); break
  }
  return off
}
/** 땅에 앉기: 두 다리를 앞으로 */
export function sitting(P: PipRig): Off { P.reset(); const cross = P.stage() === 3 /* 다리가 긴 무리는 벌리지 않고 포갠다 */; both((s, d) => { P.joint(`leg-upper-${s}`).rotation = d * (cross ? 1.22 : 1.3); P.joint(`leg-lower-${s}`).rotation = -d * (cross ? 2.62 : 0.12); P.reach(s, 963 - d * (cross ? 250 : 150), 1400, s === 'l' ? -1 : 1); if (cross) P.hand(s, 'soft') }); P.joint('tail').rotation = 0.2; P.tuck(0.56); return { x: 0, y: P.seat(), r: 0 } }

/** 걷기 시트의 열여섯 칸을 관절로. 0~7 걸음 · 8 움츠림 · 9~12 뛰어오름과 내려옴 · 13 · 14 내려앉음 · 15 서기. fast = 달리기 */
export function step(P: PipRig, cell: number, fast = false): Off {
  const J = P.joint, i = Math.max(0, Math.min(15, cell)), off: Off = { x: 0, y: 0, r: 0 }, g = P.stage()
  P.reset(); P.turn(0.9)
  if (i < 8) {
    // 한 걸음: 엉덩이 → 무릎 → 발, 팔은 반대로, 머리는 반 박자 늦게. 앞을 보고 선 조각이라 두 다리를 가운데로 모아 옆걸음처럼 보이게 한다
    const a = (i / 8) * 2 * Math.PI, big = (fast ? 0.86 : 0.6) * (TEMPER[P.who()] === 'brave' ? 1.15 : TEMPER[P.who()] === 'calm' ? 0.82 : 1)
    both((s, d) => { const f = a + (d > 0 ? 0 : Math.PI), swing = Math.sin(f); J(`leg-upper-${s}`).x += d * (g === 1 ? 74 : 58); J(`leg-upper-${s}`).rotation = -big * swing; J(`leg-lower-${s}`).rotation = big * (0.25 + 0.95 * Math.max(0, Math.cos(f))) * (swing < 0.5 ? 1 : 0.6); J(`arm-upper-${s}`).rotation = big * 0.95 * swing; J(`arm-lower-${s}`).rotation = -(fast ? 0.9 : 0.35) * (0.6 + 0.4 * Math.abs(swing)) })
    const rise = Math.abs(Math.cos(a)); off.y = P.treads?.() ? 0 /* 그린 자세는 발이 땅에 붙는다(rig/pose-body 의 걸음) */ : -(fast ? 44 : 26) * rise + 10; J('body').rotation = 0.05 + (fast ? 0.1 : 0); J('head').rotation = -0.04 + 0.035 * Math.sin(2 * a - 0.8); J('head').y += 8 * (1 - rise); J('tail').rotation = 0.16 * Math.sin(2 * a - 1.2)
    return off
  }
  const crouch = (k: number) => { both((s, d) => { J(`leg-upper-${s}`).rotation = d * 0.7 * k; J(`leg-lower-${s}`).rotation = -d * 0.9 * k; J(`arm-upper-${s}`).rotation = d * 0.3 * k }); off.y = 120 * k * (P.seat() / 290); J('head').y += 14 * k }
  if (i === 8) crouch(0.8); else if (i === 13) crouch(1); else if (i === 14) crouch(0.4)
  else if (i < 13) { const open = i === 9 ? 0.7 : i === 10 ? 1.5 : i === 11 ? 1.7 : 0.9; both((s, d) => { P.front(`arm-upper-${s}`, true); J(`arm-upper-${s}`).rotation = d * open; J(`arm-lower-${s}`).rotation = d * 0.2; J(`leg-upper-${s}`).rotation = d * (i === 11 ? 0.55 : 0.2); J(`leg-lower-${s}`).rotation = -d * (i === 11 ? 1 : 0.35) }); if (i === 9) { P.reach('r', 1300, 1080, 1); J('body').rotation = 0.08 } if (i === 11) P.mouth('mouthOpen') }
  else { J('head').rotation = LEAN[TEMPER[P.who()]].head * 0.5 }
  return off
}

export const clamp = (v: number) => Math.min(1, Math.max(0, v)), hump = (k: number) => Math.sin(Math.PI * clamp(k)), ease = (k: number) => { const v = clamp(k); return v * v * (3 - 2 * v) }
/** 팔을 지금 각에서 갈 각으로 on 만큼 옮긴다. 0 이면 그대로 */
export function moveArm(P: PipRig, s: 'l' | 'r', upper: number, lower: number, on: number): void { const a = P.joint(`arm-upper-${s}`), b = P.joint(`arm-lower-${s}`), k = clamp(on); a.rotation += (upper - a.rotation) * k; b.rotation += (lower - b.rotation) * k }
/** 손을 판 위의 (x, y) 로 on 만큼 */
export function moveReach(P: PipRig, s: 'l' | 'r', x: number, y: number, on: number, bend?: 1 | -1): void { if (on <= 0) return; const a = P.joint(`arm-upper-${s}`), b = P.joint(`arm-lower-${s}`), a0 = a.rotation, b0 = b.rotation; const k = clamp(on), hx = s === 'l' ? 714 : 1214, w = bowed(k) * Math.hypot(x - hx, y - 1345) * (s === 'l' ? -1 : 1) /* 곧은 길이 아니라 바깥으로 부푼 길 */; P.reach(s, hx + (x - hx) * k + w, 1345 + (y - 1345) * k, bend); const a1 = a.rotation, b1 = b.rotation; a.rotation = a0; b.rotation = b0; moveArm(P, s, a1, b1, k * 4) } // 각이 아니라 손이 가는 길을 잇는다: 각을 이으면 팔이 얼굴 앞을 지난다
/** 장면이 끝나고 기뻐함(joy 0~1 · flap -1~1). 어린 무리는 두 팔을 다 들고, 팔이 긴 셋째 무리는 한 손을 들고 한 손은 가슴이나 허리에 — 두 팔을 옆으로 뻗으면 허수아비로 보인다 */
export function glad(P: PipRig, joy: number, flap: number, open = 1.5): void {
  if (joy <= 0) return
  for (const s of ['l', 'r'] as const) P.front(`arm-upper-${s}`, true)
  if (P.stage() === 3) { const w = P.who(), up = w === 'wim' ? 'l' : 'r', d = up === 'l' ? 1 : -1; moveArm(P, up, d * (w === 'vox' ? 2.45 : 2), d * (0.32 + 0.12 * flap), joy); P.hand(up, joy > 0.4 ? (w === 'vox' ? 'fist' : 'open') : null); if (w === 'vox') moveReach(P, 'l', 782, 1372, joy); else moveReach(P, up === 'l' ? 'r' : 'l', up === 'l' ? 1010 : 930, 1190, joy, up === 'l' ? -1 : 1); P.hand(up === 'l' ? 'r' : 'l', joy > 0.4 ? (w === 'vox' ? 'fist' : 'soft') : null) }
  else both((s, d) => { P.joint(`arm-upper-${s}`).rotation = d * open * joy; P.joint(`arm-lower-${s}`).rotation = d * joy * (0.33 + 0.3 * flap) })
  if (joy > 0.5) P.mouth('mouthOpen')
}
/** 가만히 있지 않는 손끝과 꼬리(셋째 무리의 잔움직임) */
export function nudge(P: PipRig, k: number, t: number): void { if (k <= 0) return; P.joint('tail').rotation += 0.12 * k * Math.sin(t * 3.1); P.joint('arm-lower-r').rotation += 0.03 * k * Math.sin(t * 4.3) }

/** 서서 쉬는 숨. 결마다 다르다: 기웃 · 발끝으로 들썩 · 천천히 · 몸을 까딱. t 초, still = 움직임 줄이기 */
export function rest(P: PipRig, t: number, still = false): Off {
  const o = stance(P, 'idle'); if (still) return o
  const J = P.joint, T = TEMPER[P.who()], b = Math.sin(t * (T === 'calm' ? 1.7 : 2.3))
  if (P.stage() === 3) P.face((t % 9) > 6.4 ? 'calm' : 'smile')
  J('tail').rotation += 0.09 * Math.sin(t * 1.8); for (const i of [1, 2, 3]) { J(`gill-l${i}`).rotation = 0.03 * Math.sin(t * 2.6 + i); J(`gill-r${i}`).rotation = -0.03 * Math.sin(t * 2.6 + i + 0.4) }
  J('head').rotation += 0.02 * b; J('head').y += 3 * b
  if (T === 'curious') { const k = hump(((t % 5.2) - 3.4) / 1.4); J('head').rotation += 0.13 * k; J('body').rotation += 0.05 * k; P.turn(0.8 * k) } // 가끔 기웃
  else if (T === 'brave') { const k = Math.abs(Math.sin(t * 2.6)) * hump(((t % 4.6) - 3) / 1.2); o.y -= 26 * k; both((s, d) => { J(`arm-upper-${s}`).rotation += d * 0.16 * k }) } // 발끝으로 들썩
  else if (T === 'playful') { const k = 0.06 * Math.sin(t * 3.4); J('body').rotation += k; both(s => { J(`leg-upper-${s}`).rotation -= k }); J('head').rotation -= 1.6 * k } // 몸을 까딱
  if ((t + 0.7) % (T === 'calm' ? 4.6 : 3.7) > (T === 'calm' ? 4.36 : 3.56)) P.eyes(false)
  return o
}
/** 인사: 처음 만날 때와 고를 때(k 0 → 1). 결마다 다른 인사 — 다가와 손 흔들기 · 크게 뛰어오르기 · 가슴에 손 얹고 고개 숙이기 · 한 바퀴 돌고 짠. sx = 좌우 눌림(돌기) */
export function hello(P: PipRig, k: number, t: number): Off & { sx: number; sy: number } {
  const T = TEMPER[P.who()], J = P.joint, g = P.stage(), B = beat(k, 0.16, 0.8, 0.16), on = Math.max(0, B.on), o = { ...rest(P, t), sx: 1, sy: 1 }, up = (s: 'l' | 'r') => P.front(`arm-upper-${s}`, true)
  if (k <= 0 || k >= 1) return o
  // 하기 전에 반대로 눌리고, 하고 나서 한 번 가라앉는다. 셋째 무리는 무게를 뒤로 싣는다
  const press = (g === 3 ? 0.055 : 0.07) * B.ready + 0.03 * B.settle; o.sy = 1 - press; o.sx = 1 / Math.sqrt(o.sy); J('head').rotation += 0.06 * B.ready - 0.05 * B.settle; J('head').y += 10 * B.ready + 10 * B.settle; if (g === 3) { o.x -= 22 * B.ready; J('body').rotation -= 0.07 * B.ready }
  if (T === 'curious') { // 다가와 손을 흔든다: 팔이 먼저, 손목이 반 박자 늦게, 몸이 같이 까딱
    const w = clamp((k - 0.3) / 0.08) * (1 - ease((k - 0.74) / 0.12)), s = Math.sin(t * 12.5); up('l'); if (on > 0.3) P.act('wave'); P.openHand('l', on > 0.5); J('arm-upper-l').rotation = -0.22 * B.ready + ((g === 1 ? 1.6 : 1.95) + 0.1 * w * s) * on; J('arm-lower-l').rotation = on * (0.3 + 0.36 * w * Math.sin(t * 12.5 - 0.7)); J('body').rotation += 0.07 * on + 0.02 * w * s; J('head').rotation += 0.1 * on - 0.035 * w * Math.sin(t * 12.5 - 1.1); o.x += 26 * on; P.face('happy')
  } else if (T === 'brave') { // 크게 뛰어오른다
    const L = leap(k, 0.24, 0.6), lift = arrive((k - 0.2) / 0.16) * (1 - ease((k - 0.78) / 0.2)); o.y -= 230 * L.air; o.y += 34 * L.bend; o.sy = L.sy; o.sx = L.sx
    both((s, d) => { up(s); J(`arm-upper-${s}`).rotation = d * ((g === 1 ? 1.75 : 2.1) * lift * (1 - 0.35 * L.bend) - 0.4 * (k < 0.24 ? L.bend : 0)); J(`arm-lower-${s}`).rotation = d * 0.35 * lift; J(`leg-upper-${s}`).rotation = d * (0.4 * L.tuck + 0.35 * L.bend); J(`leg-lower-${s}`).rotation = -d * (0.8 * L.tuck + 0.5 * L.bend) }); J('head').y += 16 * L.bend; P.face('laugh')
  } else if (T === 'calm') { up('r'); moveReach(P, 'r', 1010, 1200, clamp(on), -1); const nod = beat(k, 0.3, 0.62, 0.16).on; J('head').rotation += 0.05 * on; J('head').y += 26 * nod; J('body').rotation += 0.02 * on; P.face(k > 0.3 && k < 0.7 ? 'proud' : 'calm') }
  else { // 한 바퀴 돌고 짠, 짠에서 머문다
    const L = leap(k, 0.14, 0.54), W = twirl((k - 0.14) / 0.38), ta = arrive((k - 0.5) / 0.13) * (1 - ease((k - 0.84) / 0.16)); o.y -= 110 * L.air; o.y += 24 * L.bend; o.sy = L.sy; o.sx = L.sx * W.sx; if (W.turn) P.turn(W.turn)
    both((s, d) => { up(s); P.openHand(s, ta > 0.5); J(`arm-upper-${s}`).rotation = d * (0.5 * on * (1 - clamp(ta)) + 1.6 * ta - 0.3 * B.ready); J(`arm-lower-${s}`).rotation = d * 0.3 * ta }); J('body').rotation -= 0.08 * ta; J('head').rotation += 0.16 * ta; P.face(ta > 0.3 ? 'laugh' : 'happy')
  }
  return o
}
/** 재주에 결을 얹는다: 같은 동사, 같은 뜻, 다른 몸버릇. poseTrick 다음에 부른다 */
export function flavour(P: PipRig, k: number, q: { x: number; y: number; r: number; sx: number; sy: number }): typeof q {
  const T = TEMPER[P.who()], J = P.joint, out = 1 - hump(k)
  if (P.stage() === 3) { // 예비와 여운: 반대로 한 번 눌렀다가 하고, 끝나면 무릎이 받아 준다
    const ready = hump(k / 0.18), after = hump((k - 0.8) / 0.2); J('head').rotation += 0.07 * ready; J('head').y += 12 * after; q = { ...q, y: q.y + 26 * ready + 16 * after, sy: q.sy * (1 - 0.045 * ready - 0.03 * after), sx: q.sx * (1 + 0.03 * ready + 0.02 * after) }
  }
  if (T === 'brave') { J('head').rotation -= 0.05 * hump(k); return { ...q, y: q.y * 1.16, sy: q.sy * (1 + 0.04 * hump((k - 0.1) / 0.5)) } }
  if (T === 'calm') { J('head').rotation += 0.05 * hump(k); return { ...q, y: q.y * 0.88 } } // 작고 꼼꼼하게
  if (T === 'playful') { J('head').rotation += 0.12 * Math.sin(k * 4 * Math.PI) * (0.4 + 0.6 * out); return { ...q, r: q.r + 0.05 * Math.sin(k * 4 * Math.PI) } }
  const peek = hump(k / 0.22); J('head').rotation += 0.1 * peek; return { ...q, x: q.x + 18 * peek } // 먼저 기웃하고 한다
}
