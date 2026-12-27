// apps/web/src/components/kids/papercut/motion/castle-room/layout.ts
import type { Furniture, Layout, Relation } from './round'

export type Point = { x: number; y: number }
export const origin = { x: 358, y: 550 }
export const stage = { x: 881, y: 654 }
export const trayWidth = (count: number) => count <= 2 ? 484 : 334
export const tray = (count: number, index: number) => ({ x: 768 + (index - (count - 1) / 2) * (count === 2 ? 602 : 352), y: 871 })

// 가구 중심 바닥을 원점으로 한다. 보기 그림, 놓는 판정, 실제 장면 모두 같은 좌표를 쓴다.
const points: Record<Furniture, Partial<Record<Relation, Point>>> = {
  box: { in: { x: 0, y: -196 }, on: { x: 0, y: -370 }, under: { x: 0, y: -50 }, behind: { x: 214, y: -145 } },
  shelf: { on: { x: 0, y: -318 }, under: { x: 0, y: -90 } },
  mirror: { behind: { x: 97, y: -112 }, beside: { x: 247, y: -55 } },
  boxes: { between: { x: 0, y: -56 }, behind: { x: 328, y: -113 } },
}
export function target(f: Furniture, p: Relation) {
  const pos = points[f][p]
  if (!pos) throw Error('No such placement')
  return pos
}
export function hit(layout: Layout, pt: Point): number {
  const { choices, furniture: f } = layout
  const x = pt.x - stage.x, y = pt.y - stage.y
  if (pt.y >= 725 && pt.y <= 1024) {
    return choices.findIndex((_, i) => Math.abs(pt.x - tray(choices.length, i).x) <= trayWidth(choices.length) / 2)
  }
  return choices.findIndex(p => {
    const center = target(f, p)
    const horizontal = p === 'behind' ? 70 : p === 'beside' ? 78 : p === 'between' ? 87 : p === 'on' ? 216 : 143
    const vertical = f === 'box' ? 71 : 100
    return Math.abs(Math.abs(x) - center.x) <= horizontal && Math.abs(y - center.y) <= vertical
  })
}
