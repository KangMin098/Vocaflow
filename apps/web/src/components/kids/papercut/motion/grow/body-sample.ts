// apps/web/src/components/kids/papercut/motion/grow/body-sample.ts
// 층 4 견본 — 섬 3~4 의 핍. 지금 조각에서 비례만 바꾼다(머리는 조금 작게, 팔다리와 몸은 길게). 얼굴 · 색 · 옷은 그대로다.
// 견본일 뿐이라 앱의 어느 화면도 쓰지 않는다. 넓힐지는 사용자가 정하고, 그때는 조각을 새로 그린다(목록은 게시판).
import type { Container, Sprite } from 'pixi.js'
import type { SceneContext } from '../PixiStage'
import { buildJoints, type RigData } from '../rig/joints'
import { PIP_AT } from '../rig/pip-rig'

export type BodyShape = { head: number; torso: number; arm: number; leg: number; slim: number }
/** first = 지금 그대로(섬 1~2) · middle = 견본(섬 3~4) */
export const BODY_SHAPES: Readonly<Record<'first' | 'middle', BodyShape>> = { first: { head: 1, torso: 1, arm: 1, leg: 1, slim: 1 }, middle: { head: 0.9, torso: 1.1, arm: 1.16, leg: 1.34, slim: 0.96 } }

/** 조립 판의 관절과 그림을 새 비례로 옮긴다. 땅은 그대로이고, 다리가 길어진 만큼 엉덩이 위가 통째로 올라간다 */
export function growRig(data: RigData, s: BodyShape): RigData {
  const P = data.parts, hip = P['leg-upper-l'].joint[1], neck = P.head.joint, foot = data.ground - 40, up = (foot - hip) * (s.leg - 1), parts: RigData['parts'] = {}
  const torso = (p: readonly number[]) => [963 + (p[0] - 963) * s.slim, hip + (p[1] - hip) * s.torso - up]
  const neckAt = torso(neck)
  for (const [n, d] of Object.entries(P)) {
    let move: (p: readonly number[]) => number[], grow: [number, number]
    if (n.startsWith('leg')) { const root = P[`leg-upper-${n.slice(-1)}`].joint, at = torso(root); move = p => [at[0] + (p[0] - root[0]), at[1] + (p[1] - root[1]) * s.leg]; grow = [1, n.startsWith('leg-upper') ? s.leg * 1.04 : 1 + (s.leg - 1) * 0.72] }
    else if (n.startsWith('arm')) { const root = P[`arm-upper-${n.slice(-1)}`].joint, at = torso(root); move = p => [at[0] + (p[0] - root[0]), at[1] + (p[1] - root[1]) * s.arm]; grow = [1, s.arm] }
    else if (d.parent === 'head' || n === 'head') { move = p => [neckAt[0] + (p[0] - neck[0]) * s.head, neckAt[1] + (p[1] - neck[1]) * s.head]; grow = [s.head, s.head] }
    else { move = torso; grow = n === 'body' ? [s.slim, s.torso] : [1, 1] }
    parts[n] = { ...d, joint: move(d.joint), center: move(d.center), grow }
  }
  // 발바닥은 땅에
  for (const k of ['l', 'r']) { const n = `leg-lower-${k}`, was = P[n], half = data.ground - 24 - was.center[1]; parts[n].center[1] = data.ground - 24 - half * parts[n].grow![1] }
  return { ...data, parts, height: data.height + up + (hip - neck[1]) * (s.torso - 1) - (neck[1] - 40) * (1 - s.head) }
}
/** 선 자세 한 벌. h = 지금 핍의 키(새 비례는 그만큼 더 크다). turn 은 관절이 도는지 보는 몸짓(0 = 선 자세) */
export function sampleBody(PIXI: SceneContext['PIXI'], data: RigData, sprite: (name: string) => Sprite, h: number, shape: BodyShape, turn = 0): Container {
  const view = new PIXI.Container(), rig = growRig(data, shape), made = buildJoints(PIXI, rig, sprite, PIP_AT.middle), neck = data.parts.head.joint, mouth = sprite(turn ? 'mouthOpen' : 'mouthSmile')
  view.scale.set(h / data.height); view.addChild(made.root); made.reset(); made.joint['eyes-closed'].visible = false
  mouth.scale.set(mouth.scale.x * (turn ? 1.75 : 1.6) * shape.head); mouth.position.set((PIP_AT.mouth[0] - neck[0]) * shape.head, (PIP_AT.mouth[1] - neck[1] + (turn ? 14 : 0)) * shape.head); mouth.zIndex = 1; made.joint.head.addChild(mouth)
  if (turn) { const j = made.joint; j['arm-upper-r'].zIndex = 50; j['arm-upper-r'].rotation = -2.2 * turn; j['arm-lower-r'].rotation = -0.4 * turn; j['leg-upper-l'].rotation = 0.5 * turn; j['leg-lower-l'].rotation = 0.35 * turn; j['arm-upper-l'].rotation = 0.5 * turn; j.head.rotation = -0.07 * turn; j.tail.rotation = 0.25 * turn }
  return view
}
