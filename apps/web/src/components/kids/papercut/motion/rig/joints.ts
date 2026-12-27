// apps/web/src/components/kids/papercut/motion/rig/joints.ts
// 조각을 관절에 매다는 일 — 핍과 섬 친구가 같이 쓴다. 좌표는 조각을 조립한 판(2006×2006) 그대로다.
import type { Container, Sprite } from 'pixi.js'
import type { SceneContext } from '../PixiStage'

export type RigPart = { parent: string | null; joint: number[]; center: number[]; off: number[]; rot: number; z: number; /** 그림의 너비 · 높이 배율(없으면 그대로) */ grow?: readonly [number, number] }
export type RigData = { scale: number; ground: number; height: number; parts: Record<string, RigPart> }
export type Joints = { root: Container; joint: Record<string, Container>; rest: Record<string, { x: number; y: number; z: number }>; reset: () => void }

/** middle = 두 발 사이의 x. root 의 원점은 그 아래 땅 */
export function buildJoints(PIXI: SceneContext['PIXI'], data: RigData, sprite: (name: string) => Sprite, middle: number): Joints {
  const root = new PIXI.Container(), joint: Joints['joint'] = {}, rest: Joints['rest'] = {}, names = Object.keys(data.parts)
  for (const n of names) { const c = new PIXI.Container(); c.sortableChildren = true; joint[n] = c }
  for (const n of names) {
    const d = data.parts[n], up = d.parent ? data.parts[d.parent].joint : [middle, data.ground], me = joint[n], x = d.joint[0] - up[0], y = d.joint[1] - up[1]
    // 몸통보다 뒤에 있는 것(꼬리·다리)은 몸 그림 뒤로
    const z = d.parent === 'body' || d.parent === 'head' ? d.z - data.parts[d.parent].z : 1
    me.position.set(x, y); me.zIndex = z; rest[n] = { x, y, z }; (d.parent ? joint[d.parent] : root).addChild(me)
    const hold = new PIXI.Container(), s = sprite(n); s.scale.set((d.grow?.[0] ?? 1) / data.scale, (d.grow?.[1] ?? 1) / data.scale); s.position.set(d.off[0], d.off[1]); hold.addChild(s); hold.position.set(d.center[0] - d.joint[0], d.center[1] - d.joint[1]); hold.rotation = (d.rot * Math.PI) / 180; hold.zIndex = 0
    me.addChild(hold)
  }
  return { root, joint, rest, reset() { for (const n of names) { const j = joint[n], r = rest[n]; j.position.set(r.x, r.y); j.rotation = 0; j.scale.set(1); j.visible = true; j.zIndex = r.z } root.position.set(0, 0); root.rotation = 0 } }
}
