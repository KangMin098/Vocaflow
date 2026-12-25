// apps/web/src/components/kids/papercut/motion/rig/pip-rig.ts
// 관절 핍 — 조각 그림을 관절에 매달아 어깨·팔꿈치·엉덩이·무릎·목을 따로 돌린다. 몸 낱말뿐 아니라 어느 장면에서나 쓴다.
// 좌표는 조각을 조립한 판(2006×2006) 그대로다. 자세는 날마다가 아니라 프레임마다 새로 준다: reset() → 자세 → 그림. 그래서 앞 자세가 남지 않는다.
import type { Container, Sprite } from 'pixi.js'
import type { SceneContext } from '../PixiStage'

export type RigPart = { parent: string | null; joint: number[]; center: number[]; off: number[]; rot: number; z: number }
export type RigData = { scale: number; ground: number; height: number; parts: Record<string, RigPart> }
export type Side = 'l' | 'r'
export type Mouth = 'mouthSmile' | 'mouthOpen' | 'mouthChew'
/** 조립 판의 자리: 입 · 두 눈 사이 · 손 가운데 · 발 */
export const PIP_AT = { mouth: [966, 838], eyes: [966, 735], hand: { l: [714, 1346], r: [1214, 1344] }, foot: { l: [776, 1760], r: [1152, 1760] }, middle: 963 } as const

type P = { x: number; y: number }
/** 두 마디 팔이 target 에 닿는 두 각(놓인 자세에서 더 돌릴 만큼). 닿지 않으면 그쪽으로 쭉 편다. bend = 팔꿈치가 꺾이는 쪽 */
export function reachAngles(shoulder: P, elbow: P, hand: P, target: P, bend: 1 | -1): { upper: number; lower: number } {
  const a = Math.hypot(elbow.x - shoulder.x, elbow.y - shoulder.y), b = Math.hypot(hand.x - elbow.x, hand.y - elbow.y)
  const dx = target.x - shoulder.x, dy = target.y - shoulder.y, d = Math.min(a + b - 0.01, Math.max(Math.abs(a - b) + 0.01, Math.hypot(dx, dy)))
  const at = Math.atan2(dy, dx), in1 = Math.acos((a * a + d * d - b * b) / (2 * a * d)), in2 = Math.acos((a * a + b * b - d * d) / (2 * a * b))
  const u = at + bend * in1, l = u - bend * (Math.PI - in2)
  const u0 = Math.atan2(elbow.y - shoulder.y, elbow.x - shoulder.x), l0 = Math.atan2(hand.y - elbow.y, hand.x - elbow.x)
  return { upper: u - u0, lower: (l - l0) - (u - u0) }
}

export type PipRig = {
  view: Container
  joint: (name: string) => Container
  /** 놓인 자세로 되돌린다 */
  reset: () => void
  eyes: (open: boolean, dx?: number, dy?: number, size?: number) => void
  mouth: (m: Mouth) => void
  /** 손이 조립 판의 (x, y) 에 가게 팔을 굽힌다 */
  reach: (side: Side, x: number, y: number, bend?: 1 | -1) => void
  /** 손을 활짝 편 손으로 바꾼다 */
  openHand: (side: Side, on: boolean) => void
  /** 이 조각을 머리 앞으로 */
  front: (name: string, on: boolean) => void
  /** 조각에 붙은 점(조립 판 좌표)이 지금 to 안의 어디인가 */
  at: (to: Container, name: string, x: number, y: number) => P
}

/** h = 장면 단위 키. view 의 원점은 두 발 사이 땅 */
export function pipRig(PIXI: SceneContext['PIXI'], data: RigData, sprite: (name: string, ax?: number, ay?: number) => Sprite, h: number): PipRig {
  const view = new PIXI.Container(), root = new PIXI.Container(), joints: Record<string, Container> = {}, rest: Record<string, P & { z: number }> = {}
  view.scale.set(h / data.height); view.addChild(root)
  const names = Object.keys(data.parts)
  for (const n of names) { const c = new PIXI.Container(); c.sortableChildren = true; joints[n] = c }
  for (const n of names) {
    const d = data.parts[n], up = d.parent ? data.parts[d.parent].joint : [PIP_AT.middle, data.ground], me = joints[n]
    const x = d.joint[0] - up[0], y = d.joint[1] - up[1]
    // 몸통보다 뒤에 있는 것(꼬리·다리)은 몸 그림 뒤로
    const z = d.parent === 'body' || d.parent === 'head' ? d.z - data.parts[d.parent].z : 1
    me.position.set(x, y); me.zIndex = z; rest[n] = { x, y, z }; (d.parent ? joints[d.parent] : root).addChild(me)
    const hold = new PIXI.Container(), s = sprite(n); s.scale.set(1 / data.scale); s.position.set(d.off[0], d.off[1]); hold.addChild(s); hold.position.set(d.center[0] - d.joint[0], d.center[1] - d.joint[1]); hold.rotation = (d.rot * Math.PI) / 180; hold.zIndex = 0
    me.addChild(hold)
  }
  const head = data.parts.head.joint, mouths = {} as Record<Mouth, Sprite>, palms = {} as Record<Side, Sprite>
  for (const m of ['mouthSmile', 'mouthOpen', 'mouthChew'] as const) { const s = sprite(m), k = m === 'mouthOpen' ? 1.75 : 1.6; s.scale.set(s.scale.x * k); s.position.set(PIP_AT.mouth[0] - head[0], PIP_AT.mouth[1] - head[1] + (m === 'mouthOpen' ? 14 : 0)); s.zIndex = 1; joints.head.addChild(s); mouths[m] = s }
  for (const side of ['l', 'r'] as const) { const e = data.parts[`arm-lower-${side}`].joint, p = PIP_AT.hand[side], s = sprite('palm', 0.5, 0.86); s.scale.set(s.scale.x * 2.3 * (side === 'l' ? -1 : 1), s.scale.y * 2.3); s.position.set((p[0] - e[0]) * 0.72, (p[1] - e[1]) * 0.72); s.rotation = Math.atan2(p[1] - e[1], p[0] - e[0]) + Math.PI / 2; s.zIndex = 2; joints[`arm-lower-${side}`].addChild(s); palms[side] = s }
  const eyes = { open: joints['eyes-open'], closed: joints['eyes-closed'] }, mid = [PIP_AT.eyes[0] - head[0], PIP_AT.eyes[1] - head[1]]
  const rig: PipRig = {
    view, joint: n => joints[n],
    reset() {
      for (const n of names) { const j = joints[n], r = rest[n]; j.position.set(r.x, r.y); j.rotation = 0; j.scale.set(1); j.visible = true; j.zIndex = r.z }
      root.position.set(0, 0); root.rotation = 0; rig.eyes(true); rig.mouth('mouthSmile'); rig.openHand('l', false); rig.openHand('r', false)
    },
    // 커질 때는 두 눈 사이를 축으로
    eyes(open, dx = 0, dy = 0, size = 1) { eyes.open.visible = open; eyes.closed.visible = !open; for (const e of [eyes.open, eyes.closed]) { e.scale.set(size); e.position.set(dx + mid[0] * (1 - size), dy + mid[1] * (1 - size)) } },
    mouth(m) { for (const k of Object.keys(mouths) as Mouth[]) mouths[k].visible = k === m },
    reach(side, x, y, bend = side === 'l' ? -1 : 1) {
      const s = data.parts[`arm-upper-${side}`].joint, e = data.parts[`arm-lower-${side}`].joint, q = PIP_AT.hand[side], v = (a: readonly number[]) => ({ x: a[0], y: a[1] })
      const r = reachAngles(v(s), v(e), v(q), { x, y }, bend); joints[`arm-upper-${side}`].rotation = r.upper; joints[`arm-lower-${side}`].rotation = r.lower
    },
    openHand(side, on) { palms[side].visible = on },
    front(n, on) { joints[n].zIndex = on ? 50 : rest[n].z },
    at(to, n, x, y) { const j = data.parts[n].joint; return to.toLocal({ x: x - j[0], y: y - j[1] }, joints[n]) },
  }
  rig.reset()
  return rig
}
