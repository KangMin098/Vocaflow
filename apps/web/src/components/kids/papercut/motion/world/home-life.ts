// apps/web/src/components/kids/papercut/motion/world/home-life.ts
// 살아 있는 홈 — 아이가 가만히 있어도 주인공과 곁 친구가 스스로 산다: 쉬기 · 둘러보기 · 서로 보기 · 때와 날씨에 반응하기 · 저만의 버릇.
// 아이를 재촉하지 않는다: 부르거나 손짓으로 끌지 않고, 오래 있어도 심심해하지 않는다. 얼마나 있었는지 · 몇 번 눌렀는지 세지 않는다.
// 무리의 수준: 첫째는 몸 통째로 하는 큰 짓 · 둘째는 저마다의 탐험가 버릇 · 셋째는 무게를 옮기고 눈으로 먼저 하는 조용한 짓.
import type { PipRig } from '../rig/pip-rig'
import type { Who } from '../grow/cast'
import { clamp, ease, hump, moveArm, moveReach, rest, sitting, step, type Off } from '../grow/stances'
import type { HomeTime, HomeWeather } from './home-plan'

export type LiveAct = 'look' | 'pair' | 'sit' | 'stretch' | 'yawn' | 'stars' | 'palm' | 'cover' | 'catch' | 'brace' | 'own' | 'rest'
/** 저만의 버릇은 열둘이 모두 다르다(own). 나머지는 결과 무리에 따라 같은 짓도 다르게 보인다 */
export const ACTS_OF = { any: ['look', 'pair', 'own', 'rest', 'sit'], morning: ['stretch'], day: [], evening: ['look'], night: ['yawn', 'stars'], clear: [], breeze: ['brace'], rain: ['palm', 'cover'], snow: ['catch', 'palm'] } as const satisfies Record<string, readonly LiveAct[]>
/** 한 짓의 길이(초). 사이사이 쉰다 */
export const ACT_S = 4.2, GAP_S = 2.6, TURN_S = ACT_S + GAP_S

/** 몇 번째 차례에 무엇을 하나. 때와 날씨의 짓이 셋에 한 번은 온다. 서로 보기는 모두가 같은 차례에 한다 */
export function actAt(turn: number, i: number, time: HomeTime, weather: HomeWeather, many: boolean): LiveAct {
  if (many && turn % 4 === 1) return 'pair'
  const own = [...ACTS_OF[time], ...ACTS_OF[weather]] as LiveAct[], seed = Math.abs((turn * 7 + i * 5 + 3) * 31) % 97
  if (own.length && (turn + i) % 2 === 0) return own[seed % own.length]
  const any: LiveAct[] = weather === 'rain' || weather === 'snow' ? ['look', 'own', 'rest'] : ['look', 'own', 'sit', 'rest']
  return any[(Math.floor(turn / 2) + i * 3) % any.length] // 홀수 차례의 절반은 서로 보기라, 그냥 나누면 늘 같은 짓이 걸린다
}

type Pose = Off & { sx?: number; sy?: number }
type Own = (P: PipRig, on: number, t: number, o: Pose) => void
const up = (P: PipRig, ...s: ('l' | 'r')[]) => s.forEach(q => P.front(`arm-upper-${q}`, true))
/** 열둘의 버릇 */
const OWN: Record<Who, Own> = {
  // 첫째: 몸 통째로
  pip: (P, on, t, o) => { P.joint('body').rotation += 0.12 * on; P.joint('head').rotation += 0.2 * on; P.turn(0.9 * on); o.x += 30 * on; P.face(on > 0.5 ? 'oh' : 'smile'); void t }, // 몸을 기울여 기웃
  tug: (P, on, t, o) => { const j = Math.abs(Math.sin(t * 4.4)) * on; o.y -= 90 * j; up(P, 'l', 'r'); moveArm(P, 'l', 0.9, 0.3, j); moveArm(P, 'r', -0.9, -0.3, j); P.face('happy') }, // 제자리에서 콩콩
  fen: (P, on, t) => { P.joint('head').rotation += 0.06 * Math.sin(t * 1.3) * on; P.joint('head').y += 6 * on; if (on > 0.4) P.face('sleepy') }, // 눈을 감고 잎이 햇볕을 쬔다
  zig: (P, on, t) => { P.joint('body').rotation += 0.13 * Math.sin(t * 5) * on; P.joint('head').rotation -= 0.2 * Math.sin(t * 5) * on; P.joint('tail').rotation += 0.4 * Math.sin(t * 7) * on; P.face('happy') }, // 바람개비가 돌게 몸을 흔든다
  // 둘째: 탐험가의 버릇
  bix: (P, on, t, o) => { up(P, 'l'); moveReach(P, 'l', 606, 640, on); P.openHand('l', on > 0.6); P.joint('body').rotation += 0.05 * on; P.turn(Math.sin(t * 0.9) * on); o.x += 10 * on }, // 이마에 손을 얹고 멀리 본다
  rok: (P, on, t) => { up(P, 'l', 'r'); moveArm(P, 'l', 1.9, 0.1, on); moveArm(P, 'r', -1.9, -0.1, on); P.joint('body').rotation += 0.12 * Math.sin(t * 1.6) * on; P.joint('head').rotation -= 0.08 * Math.sin(t * 1.6) * on; if (on > 0.5) P.face('sleepy') }, // 산에 오르기 전 옆구리 늘이기
  kol: (P, on, t) => { up(P, 'l', 'r'); moveReach(P, 'l', 860, 1230, on, 1); moveReach(P, 'r', 1010 + 26 * Math.sin(t * 9) * on, 1196, on, -1); P.joint('head').rotation += 0.06 * on; if (on > 0.4) P.eyes(true, 0, 14) }, // 손바닥에 적는다
  jot: (P, on, t, o) => { up(P, 'l', 'r'); moveArm(P, 'l', 1.4, 0.05, on); moveArm(P, 'r', -1.4, -0.05, on); P.openHand('l', on > 0.5); P.openHand('r', on > 0.5); P.joint('body').rotation += 0.14 * Math.sin(t * 2.2) * on; o.y -= 26 * on * (1 + Math.sin(t * 2.2)); P.face('happy') }, // 팔을 펴고 활강 흉내
  // 셋째: 눈이 먼저, 작게, 끝까지
  ren: (P, on, t) => { up(P, 'l', 'r'); moveReach(P, 'l', 850, 1180, on, 1); moveReach(P, 'r', 1090, 1160, on, -1); P.hand('l', on > 0.5 ? 'soft' : null); P.hand('r', on > 0.5 ? 'point' : null); P.joint('head').rotation += 0.05 * on; P.joint('head').y += 8 * on; if (on > 0.3) P.eyes(true, 0, 10); void t }, // 펼친 손바닥에서 별자리를 짚는다
  lum: (P, on, t) => { up(P, 'r'); moveReach(P, 'r', 1240, 960 + 10 * Math.sin(t * 2), on, 1); P.hand('r', on > 0.5 ? 'soft' : null); P.joint('head').rotation += 0.1 * on; if (on > 0.3) P.eyes(true, 12, 0); if (on > 0.7) P.face('happy') }, // 손끝에 앉은 빛을 들여다본다
  vox: (P, on, t, o) => { up(P, 'r'); moveReach(P, 'r', 900, 1130, on, -1); P.hand('r', on > 0.5 ? 'fist' : null); P.joint('head').rotation -= 0.06 * on; P.joint('body').rotation -= 0.02 * on; o.y -= 6 * on; if (on > 0.5) P.face('proud'); void t }, // 가슴에 주먹을 얹고 선다
  wim: (P, on, t, o) => { const s = Math.sin(t * 2.4) * on; up(P, 'l', 'r'); moveArm(P, 'l', 1.45 + 0.2 * s, 0.1, on); moveArm(P, 'r', -1.45 + 0.2 * s, -0.1, on); P.openHand('l', on > 0.5); P.openHand('r', on > 0.5); P.joint('leg-upper-r').rotation -= 0.5 * on; P.joint('leg-lower-r').rotation += 1.1 * on; P.joint('body').rotation += 0.06 * s; P.joint('head').rotation -= 0.09 * s; o.x += 14 * s; P.face('happy') }, // 한 발로 서서 균형
}

/** k 0 → 1 = 한 짓의 처음과 끝. toward = 서로 보기에서 볼 쪽(-1 왼쪽 · 1 오른쪽) */
export function liveAct(P: PipRig, act: LiveAct, k: number, t: number, toward: -1 | 0 | 1 = 1): Pose {
  const g = P.stage(), J = P.joint, on = ease(k / 0.16) * (1 - ease((k - 0.82) / 0.18)), ready = g === 1 ? 0 : hump(k / 0.14)
  if (act === 'sit') { // 웅크렸다가 앉고, 다시 웅크렸다가 일어선다
    if (k <= 0.03 || k >= 0.97) return rest(P, t); if (k < 0.08 || k > 0.92) return step(P, k < 0.055 || k > 0.945 ? 14 : 13)
    const o: Pose = sitting(P), b = Math.sin(t * 1.9); J('head').rotation = 0.05 * Math.sin(t * 0.8); J('head').y += 3 * b; J('tail').rotation += 0.12 * Math.sin(t * 1.7); if ((t % 4) > 3.8) P.eyes(false); if (k > 0.4 && k < 0.7) P.turn(Math.sin((k - 0.4) * 10)); return o
  }
  const o: Pose = { ...rest(P, t) }; if (on <= 0 || act === 'rest') return o
  if (ready) { J('head').rotation -= 0.05 * ready; o.y += 8 * ready }
  const L = Math.sin((clamp((k - 0.16) / 0.66)) * 2 * Math.PI)
  switch (act) {
    case 'look': // 오른쪽, 왼쪽. 셋째는 눈이 먼저 가고 고개가 따라간다
      if (g === 3) P.eyes(true, 14 * Math.sin((clamp((k - 0.1) / 0.66)) * 2 * Math.PI) * on, 0); P.turn((g === 1 ? 1 : 0.8) * L * on); J('head').rotation += 0.08 * L * on; J('body').rotation += (g === 1 ? 0.05 : 0.03) * L * on; break
    case 'pair': { // 서로 본다. 가운데에서 저마다의 결로 아는 체
      const nod = hump((k - 0.34) / 0.3), d = toward || 1, s = d > 0 ? 'r' : 'l'; P.turn(0.9 * d * on); J('head').rotation += 0.08 * d * on; if (nod > 0.2) P.face('happy')
      if (g === 3) J('head').y += 22 * nod; else { up(P, s); moveArm(P, s, (d > 0 ? -1 : 1) * (g === 1 ? 1.3 : 1.6), (d > 0 ? -1 : 1) * (0.3 + 0.25 * Math.sin(t * 13)), nod); P.openHand(s, nod > 0.4) } break }
    case 'stretch': up(P, 'l', 'r'); moveArm(P, 'l', g === 1 ? 1.75 : g === 2 ? 1.9 : 2.6, 0.1, on); moveArm(P, 'r', g === 1 ? -1.75 : g === 2 ? -1.9 : -2.6, -0.1, on); o.y -= 14 * on; o.sy = 1 + 0.035 * hump((k - 0.2) / 0.5); J('head').rotation += 0.05 * L; if (on > 0.4) P.face(k < 0.6 ? 'sleepy' : 'happy'); break
    case 'yawn': up(P, 'r'); moveReach(P, 'r', 1010, 900, on, -1); P.openHand('r', on > 0.6); J('head').rotation += 0.1 * on; J('head').y += (k < 0.45 ? -10 : 12) * on; if (on > 0.3) P.face('sleepy'); if (on > 0.3 && k < 0.5) P.mouth('mouthOpen'); break
    case 'stars': J('head').y -= 6 * on; J('head').rotation -= 0.12 * on; if (on > 0.3) { P.face('oh'); P.eyes(true, 6, -14) } up(P, 'r'); moveArm(P, 'r', -2.1, -0.1, on); if (g === 1) P.openHand('r', on > 0.6); else P.hand('r', on > 0.6 ? 'point' : null); break
    case 'palm': up(P, 'r'); moveArm(P, 'r', g === 3 ? -0.8 : -1.05, g === 3 ? -0.75 : -0.35, on); P.openHand('r', on > 0.5); J('head').rotation += 0.06 * on; if (on > 0.3) P.eyes(true, 9, k < 0.5 ? -12 : 10); break
    case 'cover': // 비를 가린다: 두 손 · 한 손 · 셋째는 고개를 들고 맞는다
      if (g === 3) { J('head').rotation -= 0.08 * on; if (on > 0.4) P.face('calm') } else if (g === 2) { up(P, 'l'); moveReach(P, 'l', 612, 560, on); P.openHand('l', on > 0.5) } else { up(P, 'l', 'r'); moveArm(P, 'l', 1.72, 0.55, on); moveArm(P, 'r', -1.72, -0.55, on); P.openHand('l', on > 0.5); P.openHand('r', on > 0.5); o.y += 12 * on; P.face('oh') } break
    case 'catch': { const c = hump((k - 0.4) / 0.2); up(P, 'l', 'r'); moveArm(P, 'l', 1.2 + 0.5 * c, 0.3, on); if (g < 3) moveArm(P, 'r', -1.2 - 0.5 * c, -0.3, on); P.openHand('l', on > 0.5); if (g < 3) P.openHand('r', on > 0.5); o.y -= (g === 1 ? 60 : 24) * c; if (on > 0.3) { P.face(k > 0.5 ? 'happy' : 'oh'); if (k <= 0.5) P.eyes(true, 0, -13) } break }
    case 'brace': J('body').rotation += 0.1 * on; J('head').rotation -= 0.04 * on; up(P, 'l'); moveReach(P, 'l', g === 3 ? 700 : 600, 560, on); P.openHand('l', on > 0.6); if (on > 0.5) P.eyes(true, 10, 0); break
    case 'own': OWN[P.who()](P, on, t, o); break
  }
  return o
}
/** 지금(초) 무엇을 얼마나 하고 있나. i = 0 주인공, 1… 곁 친구. 서로 어긋나게 시작한다 */
export function lifeNow(t: number, i: number, time: HomeTime, weather: HomeWeather, many: boolean): { act: LiveAct; k: number } {
  const at = Math.max(0, t - 1.2), turn = Math.floor(at / TURN_S), act = actAt(turn, i, time, weather, many), late = act === 'pair' ? 0.35 * i : 0.9 * i, k = (at - turn * TURN_S - late) / ACT_S
  return { act, k: clamp(k) }
}
