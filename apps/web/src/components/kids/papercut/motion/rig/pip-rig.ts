// apps/web/src/components/kids/papercut/motion/rig/pip-rig.ts
// 관절 핍 — 조각 그림을 관절에 매달아 어깨·팔꿈치·엉덩이·무릎·목을 따로 돌린다. 몸 낱말뿐 아니라 어느 장면에서나 쓴다.
// 좌표는 조각을 조립한 판(2006×2006) 그대로다. 자세는 날마다가 아니라 프레임마다 새로 준다: reset() → 자세 → 그림. 그래서 앞 자세가 남지 않는다.
import type { Container, Sprite, Texture } from 'pixi.js'
import type { SceneContext } from '../PixiStage'
import { wearGear, type Worn } from '../grow/gear'
import { boardTo, onPart, PARTS_DRAWN, seatOf, stageAtlas, stageNow, stageScale, STAGES, type GrownStage, type Stage } from '../grow/stages'
import { buildJoints, type RigData } from './joints'

export type { RigData } from './joints'
export type Side = 'l' | 'r'
type Drawn = 'mouthSmile' | 'mouthOpen' | 'mouthChew'
/** none = 입 그림을 감춘다(다른 입을 그릴 때) */
export type Mouth = Drawn | 'none'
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
  /** 섬을 마치며 건네받아 지닌 것(grow/gear). 장면은 손대지 않아도 저절로 입는다 */
  worn: Worn
  /** 지금 몸의 단계 */
  stage: () => Stage
  /** 단계를 바꾼다(자람의 순간). 그림이 와 있으면 그 자리에서, 아니면 온 뒤에 바뀐다 */
  grow: (to: Stage) => Promise<void>
  /** 단계 1 의 판 위 한 점이 지금 몸에서는 view 안의 어디인가(발 사이 땅이 원점) */
  board: (x: number, y: number) => P
  /** 땅에 앉을 때 내려가는 만큼 */
  seat: () => number
}

/** h = 장면 단위 키. view 의 원점은 두 발 사이 땅 */
export function pipRig(PIXI: SceneContext['PIXI'], data: RigData, sprite: (name: string, ax?: number, ay?: number) => Sprite, h: number): PipRig {
  const view = new PIXI.Container(), made = buildJoints(PIXI, data, sprite, PIP_AT.middle), joints = made.joint, rest = made.rest
  view.scale.set(h / data.height); view.addChild(made.root)
  const head = data.parts.head.joint, mouths = {} as Record<Drawn, Sprite>, palms = {} as Record<Side, Sprite>
  for (const m of ['mouthSmile', 'mouthOpen', 'mouthChew'] as const) { const s = sprite(m), k = m === 'mouthOpen' ? 1.75 : 1.6; s.scale.set(s.scale.x * k); s.position.set(PIP_AT.mouth[0] - head[0], PIP_AT.mouth[1] - head[1] + (m === 'mouthOpen' ? 14 : 0)); s.zIndex = 1; joints.head.addChild(s); mouths[m] = s }
  for (const side of ['l', 'r'] as const) { const e = data.parts[`arm-lower-${side}`].joint, p = PIP_AT.hand[side], s = sprite('palm', 0.5, 0.86); s.scale.set(s.scale.x * 2.3 * (side === 'l' ? -1 : 1), s.scale.y * 2.3); s.position.set((p[0] - e[0]) * 0.72, (p[1] - e[1]) * 0.72); s.rotation = Math.atan2(p[1] - e[1], p[0] - e[0]) + Math.PI / 2; s.zIndex = 2; joints[`arm-lower-${side}`].addChild(s); palms[side] = s }
  const eyes = { open: joints['eyes-open'], closed: joints['eyes-closed'] }, mid = [PIP_AT.eyes[0] - head[0], PIP_AT.eyes[1] - head[1]]
  // ── 몸의 단계: 관절과 이름은 그대로 두고 팔 · 다리 · 몸 그림과 관절 자리만 갈아 끼운다 ──
  let now: Stage = 1, gone = false
  const first = Object.fromEntries(Object.entries(rest).map(([n, r]) => [n, { ...r }])), isJoint = new Set<Container>(Object.values(joints)), old = PARTS_DRAWN.map(n => joints[n].children.find(c => !isJoint.has(c) && !Object.values(palms).includes(c as Sprite))!), palmAt = (['l', 'r'] as const).map(k => ({ x: palms[k].x, y: palms[k].y, s: palms[k].scale.y })), fresh: Sprite[] = [], moved = new Map<Container, { x: number; y: number }>()
  view.once('destroyed', () => { gone = true })
  /** 장면이 관절에 직접 단 것(입는 것 · 악기 · 막대)을 그 몸의 자리로 옮긴다. 한 번만 */
  const carry = () => { if (now === 1) return; for (const n of PARTS_DRAWN) for (const c of joints[n].children) { if (moved.has(c) || c.label?.startsWith('gear-') || c.label === 'own' || isJoint.has(c)) continue; const j = data.parts[n].joint, at = onPart(now, n, c.x + j[0], c.y + j[1]); moved.set(c, { x: c.x, y: c.y }); c.position.set(at[0], at[1]) } }
  for (const c of [...old, ...Object.values(palms)]) c.label = 'own'
  const shape = (to: Stage, sheet?: Texture) => {
    for (const s of fresh.splice(0)) s.destroy(); for (const [c, p] of moved) if (!c.destroyed) c.position.set(p.x, p.y); moved.clear(); now = to
    for (const [n, r] of Object.entries(first)) rest[n] = { ...r }
    for (const o of old) o.visible = to === 1
    made.root.scale.set(to === 1 ? 1 : stageScale(to))
    if (to > 1 && sheet) {
      const S = STAGES[to as GrownStage]
      for (const n of [...PARTS_DRAWN, 'head', 'tail']) { const d = data.parts[n], up = d.parent ? S.joint[d.parent] : [PIP_AT.middle, 1800], me = S.joint[n]; rest[n] = { ...rest[n], x: me[0] - up[0], y: me[1] - up[1], z: /lower/.test(n) ? -1 : rest[n].z } }
      rest.head.s = S.head
      for (const n of PARTS_DRAWN) { const f = S.frames[n], s = new PIXI.Sprite(new PIXI.Texture({ source: sheet.source, frame: new PIXI.Rectangle(f.x, f.y, f.w, f.h) })); s.anchor.set(0.5); s.scale.set(1 / data.scale); s.position.set(f.cx - S.joint[n][0], f.cy - S.joint[n][1]); s.label = 'own'; joints[n].addChildAt(s, 0); fresh.push(s) }
    }
    for (const [i, k] of (['l', 'r'] as const).entries()) { const e = to === 1 ? null : STAGES[to as GrownStage]; palms[k].position.set(e ? (e.hand[k][0] - e.joint[`arm-lower-${k}`][0]) * 0.84 : palmAt[i].x, e ? (e.hand[k][1] - e.joint[`arm-lower-${k}`][1]) * 0.84 : palmAt[i].y) }
    rig.worn.refit()
  }
  const grow = async (to: Stage) => { if (to === now) return; if (to === 1) { shape(1); return } const url = stageAtlas(to), t = PIXI.Assets.get<Texture>(url) ?? (await PIXI.Assets.load<Texture>(url)); if (!gone && !view.destroyed) shape(to, t) }
  const rig: PipRig = {
    view, joint: n => joints[n], worn: wearGear(PIXI, { view, joint: n => joints[n], stage: () => now, data }), stage: () => now, grow,
    board(x, y) { const [bx, by] = boardTo(now, x, y), k = made.root.scale.x; return { x: (bx - PIP_AT.middle) * k, y: (by - 1800) * k } },
    seat: () => seatOf(now),
    reset() { rig.worn.sway(); carry(); made.reset(); rig.eyes(true); rig.mouth('mouthSmile'); rig.openHand('l', false); rig.openHand('r', false) },
    // 커질 때는 두 눈 사이를 축으로
    eyes(open, dx = 0, dy = 0, size = 1) { eyes.open.visible = open; eyes.closed.visible = !open; for (const e of [eyes.open, eyes.closed]) { e.scale.set(size); e.position.set(dx + mid[0] * (1 - size), dy + mid[1] * (1 - size)) } },
    mouth(m) { for (const k of Object.keys(mouths) as Drawn[]) mouths[k].visible = k === m },
    reach(side, x, y, bend = side === 'l' ? -1 : 1) {
      const S = now === 1 ? null : STAGES[now], s = S ? S.joint[`arm-upper-${side}`] : data.parts[`arm-upper-${side}`].joint, e = S ? S.joint[`arm-lower-${side}`] : data.parts[`arm-lower-${side}`].joint, q = S ? S.hand[side] : PIP_AT.hand[side], v = (a: readonly number[]) => ({ x: a[0], y: a[1] })
      const r = reachAngles(v(s), v(e), v(q), v(boardTo(now, x, y)), bend); joints[`arm-upper-${side}`].rotation = r.upper; joints[`arm-lower-${side}`].rotation = r.lower
    },
    openHand(side, on) { palms[side].visible = on },
    front(n, on) { joints[n].zIndex = on ? 50 : rest[n].z },
    at(to, n, x, y) { const p = onPart(now, n, x, y); return to.toLocal({ x: p[0], y: p[1] }, joints[n]) },
  }
  const stage = stageNow(); if (stage > 1) { const have = PIXI.Assets.get<Texture>(stageAtlas(stage as GrownStage)); if (have) shape(stage, have); else void grow(stage).catch(() => undefined) }
  rig.reset()
  return rig
}
