// apps/web/src/components/kids/papercut/motion/grow/finale.ts
// 유닛 마침 · 섬 마침의 몸짓. 조각이 붙은 때부터 장면이 끝날 때까지 — 길이는 무리와 상관없이 같다. 무엇을 얼마나 했는지 말하지 않고, 지어진 것을 같이 본다.
//   첫째: 폴짝 — 온몸으로 뛴다(유닛 한 번 · 레벨 세 번 · 섬은 마지막에 한 바퀴)
//   둘째: 발견 — 이마에 손을 얹고 멈칫, 눈이 커지고, 새로 붙은 것을 가리키며 돌아본다
//   셋째: 이야기 한 줄 — 두 손에 작은 것을 모으고, 한 손으로 그것이 자란 높이를 그리고, 활짝 펴서 건넨다
import { arrive, keepVolume, leap, twirl } from '../principles'
import type { PipRig } from '../rig/pip-rig'
import { TEMPER } from './cast'
import { clamp, ease, hump, moveArm, moveReach, rest } from './stances'

export type Ending = 'unit' | 'level' | 'island'
/** 몸짓의 길이(초). 장면의 시간표(symbol-sequences)에서 기뻐함이 시작한 뒤 남는 시간 안이다 */
export const ENDING_S: Readonly<Record<Ending, number>> = { unit: 1.05, level: 2.45, island: 2.45 }
export type FinalePose = { x: number; y: number; r: number; sx: number; sy: number }
const both = (f: (s: 'l' | 'r', d: 1 | -1) => void) => { f('l', 1); f('r', -1) }
const part = (k: number, a: number, b: number) => ease((k - a) / (b - a))

/** t = 시작한 뒤 초, now = 쉬는 숨의 시계. still 이면 가장 잘 읽히는 한 자세 */
export function finale(P: PipRig, what: Ending, t: number, now: number, still = false): FinalePose {
  const g = P.stage(), k = still ? (g === 1 ? 0.5 : g === 2 ? 0.7 : 0.84) : clamp(t / ENDING_S[what]), J = P.joint, o = rest(P, now, still), q: FinalePose = { x: o.x, y: o.y, r: o.r, sx: 1, sy: 1 }, temper = TEMPER[P.who()]
  both(s => P.front(`arm-upper-${s}`, true))
  if (g === 1) {
    const hops = what === 'unit' ? 1 : 3, h = k * hops, i = Math.min(hops - 1, Math.floor(h)), u = h - i, high = (temper === 'brave' ? 250 : temper === 'calm' ? 150 : 200) * (what === 'unit' ? 0.85 : 1), L = leap(u, 0.24, 0.76), air = still ? 1 : L.air, up = still ? 1 : clamp((u - 0.1) / 0.2) * (1 - part(u, 0.72, 0.95) * (i < hops - 1 ? 0.7 : 0.35))
    if (!still) { q.y += -high * L.air + 34 * L.bend; q.sy = L.sy; q.sx = L.sx; J('head').y += 14 * L.bend } // 웅크림 → 늘어남 → 모음 → 눌림 → 되튐
    both((s, d) => { moveArm(P, s, d * (1.75 - 0.5 * L.bend), d * 0.3, up); J(`leg-upper-${s}`).rotation += d * (0.34 * (still ? 1 : L.tuck) + 0.26 * L.bend); J(`leg-lower-${s}`).rotation -= d * (0.5 * (still ? 1 : L.tuck) + 0.36 * L.bend); P.openHand(s, up > 0.5) })
    if (temper === 'playful') q.r = 0.12 * (i % 2 ? -1 : 1) * air
    const W = what === 'island' && i === hops - 1 && !still ? twirl((u - 0.24) / 0.5) : { sx: 1, turn: 0 }; q.sx *= W.sx // 공중에서 휙 한 바퀴
    P.turn(W.turn || (temper === 'curious' ? 0.6 : 0.2)); P.face(air > 0.15 || still ? 'laugh' : 'happy'); return q
  }
  if (g === 2) {
    const peer = arrive(k / 0.17) * (1 - part(k, 0.34, 0.46)), jolt = hump((k - 0.34) / 0.16), show = still ? 1 : arrive((k - 0.44) / 0.15), coil = still ? 0 : hump((k - 0.27) / 0.1), J2 = still ? null : leap(k, 0.36, 0.5, 0.7), call = what === 'unit' ? 0 : hump((k - 0.72) / 0.28)
    J('body').rotation += 0.09 * peer - 0.05 * jolt; J('head').rotation += 0.07 * peer; q.x += 26 * peer - 14 * coil; if (J2) { q.y += -70 * J2.air + 16 * J2.bend; q.sy = J2.sy; q.sx = J2.sx }
    moveReach(P, 'l', 606, 640, peer); P.openHand('l', peer > 0.5 || call > 0.3); moveArm(P, 'r', -1.36, -0.12, show); P.hand('r', show > 0.5 ? 'point' : null)
    if (call > 0) moveArm(P, 'l', 1.75 + 0.3 * Math.sin(k * 40), 0.4, call) // 와서 봐
    P.turn(show > 0.6 && k > 0.62 ? -0.5 * hump((k - 0.62) / 0.3) + 0.4 : 0.8); P.face(jolt > 0.1 ? 'surprised' : show > 0.4 ? 'happy' : 'oh'); if (peer > 0.6 && jolt < 0.1) P.eyes(true, 14, -4)
    if (what === 'island' && !still) { const V = leap(k, 0.64, 0.8, 0.8); q.y += -90 * V.air + 18 * V.bend; q.sy *= V.sy; q.sx *= V.sx } return q
  }
  const hold = part(k, 0, 0.18) * (1 - part(k, 0.3, 0.44)), rise = part(k, 0.3, 0.62), dip = still ? 0 : hump((k - 0.6) / 0.12) /* 건네기 앞의 예비 */, give = still ? 1 : arrive((k - 0.68) / 0.16), nod = hump((k - 0.84) / 0.16)
  moveReach(P, 'l', 880, 1236, Math.max(hold, 0), 1); moveReach(P, 'r', 1046, 1236, hold, -1); P.hand('l', hold > 0.4 ? 'soft' : null)
  if (rise > 0) { moveArm(P, 'r', -0.5 - 1.95 * rise, -0.2 + 0.1 * rise, clamp(rise * 4) * (1 - give)); moveArm(P, 'r', -1.42, -0.2, give); P.hand('r', give > 0.4 ? 'open' : 'point') } else P.hand('r', hold > 0.4 ? 'soft' : null)
  moveReach(P, 'l', 900, 1176, give, 1); if (give > 0.4) P.hand('l', 'soft')
  J('body').rotation += 0.03 * hold - 0.05 * rise * (1 - give) + 0.03 * give; J('head').rotation += 0.07 * hold - 0.12 * rise * (1 - give) + 0.05 * give; J('head').y += 12 * hold + 16 * nod; q.y -= (what === 'island' ? 34 : 18) * rise * (1 - give); if (!still) { const V = keepVolume(1 - 0.05 * hump(k / 0.12) + 0.03 * rise * (1 - give) - 0.05 * dip - 0.03 * nod); q.sy = V.sy; q.sx = V.sx; q.y += 12 * dip }
  if (give > 0.3) P.face(what === 'unit' ? 'happy' : 'proud'); else if (rise > 0.15) { P.face('oh'); P.eyes(true, 12, -13 * rise) } else if (hold > 0.3) P.eyes(true, 4, 13)
  if (what === 'island' && give > 0.6) P.face('laugh'); return q
}
/** 곁 친구: 첫째는 같이 뛰고, 둘째 때는 불리면 돌아보고 뛰고, 셋째 때는 이야기를 따라 올려다본 뒤 기뻐한다. 0~1 의 기쁨과 올려다봄 */
export function finaleMates(stage: 1 | 2 | 3, what: Ending, t: number): { joy: number; gaze: number } {
  const k = clamp(t / ENDING_S[what]); return stage === 1 ? { joy: ease(k / 0.12), gaze: 0 } : stage === 2 ? { joy: ease((k - 0.55) / 0.15), gaze: ease((k - 0.4) / 0.1) } : { joy: ease((k - 0.74) / 0.14), gaze: ease((k - 0.3) / 0.2) }
}
