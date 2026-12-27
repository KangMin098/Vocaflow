// apps/web/src/components/kids/papercut/motion/grow/react.ts
// 답에 대한 몸짓 셋 — 맞음(right) · 다시 해 보기(again) · 도움 받음(helped). 열둘이 같은 뜻을 저마다의 결로 한다.
// 지키는 것: 틀려도 실망하거나 꾸짖지 않는다(sad 표정과 고개 떨굼 · 고개 젓기 · 팔짱을 쓰지 않는다). 다시 해 보기는 「궁리 → 같이 해 보자」 이고, 도움 받음은 「아하 → 고마워」 이다.
// 무리의 수준: 첫째는 한 동작 · 둘째는 준비가 붙은 두 동작 · 셋째는 무게를 옮기고, 하고, 가라앉는다. 길이는 셋 다 같다.
import type { PipRig } from '../rig/pip-rig'
import { TEMPER } from './cast'
import { clamp, ease, hump, moveArm, moveReach, nudge, rest, weigh, type Off } from './stances'

export type Answer = 'right' | 'again' | 'helped'
export const ANSWERS: readonly Answer[] = ['right', 'again', 'helped']
/** 한 번의 길이(초). 다음 물음을 늦추지 않게 모두 1.6초 안 */
export const ANSWER_S: Readonly<Record<Answer, number>> = { right: 1.3, again: 1.5, helped: 1.5 }
export type Pose = Off & { sx: number; sy: number }

/** k 0 → 1. t 는 숨 쉬는 시계. still = 움직임 줄이기(가운데 자세 한 장) */
export function react(P: PipRig, kind: Answer, k: number, t: number, still = false): Pose {
  const g = P.stage(), T = TEMPER[P.who()], J = P.joint, v = still ? 0.5 : clamp(k), o: Pose = { ...rest(P, t, still), sx: 1, sy: 1 }, up = (s: 'l' | 'r') => P.front(`arm-upper-${s}`, true)
  if (!still && (k <= 0 || k >= 1)) return o
  const ready = still || g === 1 ? 0 : hump(v / 0.2), on = still ? 1 : ease((v - (g === 1 ? 0 : 0.1)) / 0.2) * (1 - ease((v - 0.8) / 0.2)), after = still || g < 3 ? 0 : hump((v - 0.78) / 0.22)
  // 준비: 하려는 쪽의 반대로 한 번 눌린다. 여운: 다 하고 무릎이 받아 준다
  o.sy -= 0.05 * ready + 0.025 * after; o.sx += 0.035 * ready + 0.015 * after; J('head').rotation += 0.06 * ready * (kind === 'again' ? -1 : 1); J('head').y += 10 * after
  if (kind === 'right') {
    P.face(on > 0.4 ? (g === 3 && T === 'calm' ? 'proud' : 'laugh') : 'happy')
    if (T === 'brave') { // 씩씩: 뛰거나 주먹을 든다
      if (g === 3) { up('r'); moveArm(P, 'r', -2.5, -0.1, on); up('l'); moveReach(P, 'l', 782, 1372, on); if (on > 0.5) { P.hand('r', 'fist'); P.hand('l', 'fist') } o.x += weigh(P, 0, on, false) } else { for (const [s, d] of [['l', 1], ['r', -1]] as const) { up(s); moveArm(P, s, d * 1.8, d * 0.2, on); P.openHand(s, on > 0.5) } }
      o.y -= (g === 1 ? 170 : g === 2 ? 130 : 60) * hump((v - 0.16) / 0.5)
    } else if (T === 'calm') { // 차분: 작게 끄덕이고 손뼉 한 번 · 가슴에 손
      if (g === 1) { const c = hump((v - 0.3) / 0.16) + hump((v - 0.5) / 0.16); for (const s of ['l', 'r'] as const) { up(s); moveReach(P, s, 963 + (s === 'l' ? -1 : 1) * (70 - 46 * c), 1190, on, s === 'l' ? 1 : -1) } }
      else { up('r'); moveReach(P, 'r', 1010, 1190, on, -1); if (g === 3) { P.hand('r', on > 0.5 ? 'soft' : null); up('l'); moveArm(P, 'l', 1.7, 0.4, on); P.openHand('l', on > 0.5); o.x += weigh(P, 0, on, false) } }
      J('head').y += 20 * hump((v - 0.3) / 0.3) + 14 * hump((v - 0.58) / 0.24); o.y -= 34 * hump((v - 0.2) / 0.4)
    } else if (T === 'playful') { // 장난: 한 바퀴 돌고 짠
      const q = ease((v - 0.14) / 0.42); o.sx *= still ? 1 : v > 0.14 && v < 0.56 ? Math.cos(q * 2 * Math.PI) : 1; if (Math.abs(o.sx) < 0.08) o.sx = 0.08 * (Math.sign(o.sx) || 1); o.y -= 90 * hump((v - 0.12) / 0.46)
      const ta = ease((v - 0.5) / 0.12) * (1 - ease((v - 0.86) / 0.14)); up('l'); moveArm(P, 'l', g === 1 ? 1.5 : 1.8, 0.2, ta); P.openHand('l', ta > 0.5); up('r'); moveArm(P, 'r', g === 3 ? -1.1 : -1.5, -0.2, ta); P.openHand('r', ta > 0.5)
      if (g === 3) { J('leg-upper-r').rotation -= 0.36 * ta; J('leg-lower-r').rotation -= 0.5 * ta }
    } else { // 호기심: 두 손을 흔들며 다가온다
      const w = Math.sin(t * 15) * 0.2 * on; up('l'); moveArm(P, 'l', (g === 1 ? 1.6 : 1.85) + w, 0.2, on); P.openHand('l', on > 0.4); if (g < 3) { up('r'); moveArm(P, 'r', -(g === 1 ? 1.6 : 1.85) + w, -0.2, on); P.openHand('r', on > 0.4) } else { up('r'); moveReach(P, 'r', 1026, 1150, on, -1); P.hand('r', on > 0.5 ? 'fist' : null); o.x += weigh(P, 0, on, false) }
      o.y -= 60 * hump((v - 0.16) / 0.3) + (g === 1 ? 50 * hump((v - 0.46) / 0.3) : 0); o.x += 18 * on
    }
  } else if (kind === 'again') {
    // 앞 반: 궁리(턱에 손, 고개를 갸웃). 뒤 반: 눈을 맞추고 손을 내밀어 「같이 한 번 더」
    const muse = still ? 0 : ease((v - 0.04) / 0.16) * (1 - ease((v - 0.42) / 0.14)), ask = still ? 1 : ease((v - 0.46) / 0.16) * (1 - ease((v - 0.84) / 0.16)), tilt = T === 'playful' ? -0.16 : T === 'brave' ? 0.08 : 0.13
    J('head').rotation += tilt * muse - tilt * 0.6 * ask; J('body').rotation += 0.03 * muse + (g === 1 ? 0.03 : 0.05) * ask; if (muse > 0.3) { P.face(g === 1 ? 'smile' : 'think'); P.eyes(true, 8, -12) } else P.face(ask > 0.3 ? (T === 'brave' && g > 1 ? 'brave' : 'happy') : 'smile')
    if (g > 1) { up('r'); moveReach(P, 'r', g === 3 ? 1064 : 1050, g === 3 ? 1046 : 1010, muse, -1); if (g === 3) P.hand('r', muse > 0.5 ? 'soft' : null) }
    up('l'); if (ask > 0) { moveArm(P, 'l', T === 'brave' ? 1.5 : 1.15, T === 'brave' ? 0.9 : 0.28, ask); if (g === 3 && T === 'brave') P.hand('l', ask > 0.5 ? 'fist' : null); else P.openHand('l', ask > 0.5) }
    if (g === 3) { o.x += weigh(P, 0, Math.max(muse, ask), false); if (ask > 0) { up('r'); moveReach(P, 'r', 1146, 1372, ask); P.hand('r', ask > 0.5 ? 'fist' : null) } }
    o.x += (g === 1 ? 20 : 34) * ask; o.y -= (T === 'brave' || T === 'playful' ? 34 : 14) * hump((v - 0.5) / 0.24)
  } else {
    // 앞 반: 「아하」(고개를 들고 눈이 커진다). 뒤 반: 고마워(가슴에 손, 고개 숙여 웃기). 나무라지도 스스로 부끄러워하지도 않는다
    const aha = still ? 0 : hump((v - 0.06) / 0.4), thank = still ? 1 : ease((v - 0.42) / 0.16) * (1 - ease((v - 0.86) / 0.14))
    J('head').y -= 16 * aha; J('head').rotation += 0.08 * thank; J('head').y += (g === 1 ? 16 : 24) * thank; if (aha > 0.35) P.face(g === 1 ? 'happy' : 'surprised'); else P.face(thank > 0.3 ? (T === 'playful' ? 'laugh' : 'happy') : 'smile')
    if (g > 1) { up('r'); moveArm(P, 'r', -2.1, -0.2, aha); if (aha > 0.4) P.hand('r', 'point') } else o.y -= 60 * aha
    if (thank > 0) { up('l'); moveReach(P, 'l', 900, 1180, thank, 1); if (g === 3) { P.hand('l', thank > 0.5 ? 'soft' : null); up('r'); moveArm(P, 'r', -0.9, -0.5, thank); P.hand('r', thank > 0.5 ? 'soft' : null); o.x += weigh(P, 0, thank, false) } else if (T !== 'calm') { up('r'); moveReach(P, 'r', 1026, 1180, thank, -1) } }
    J('body').rotation += (g === 1 ? 0.02 : 0.05) * thank
  }
  nudge(P, g === 3 ? 0.3 * on : 0, t); return o
}
