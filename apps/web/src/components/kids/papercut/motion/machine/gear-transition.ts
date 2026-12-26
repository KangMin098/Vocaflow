// apps/web/src/components/kids/papercut/motion/machine/gear-transition.ts
// 톱니문 — 활동 사이(설계 §5.1). 두 판이 옆에서 들어와 톱니가 맞물리면 다 덮인다. 그때 부모가 뒤 화면을 바꾸고, 다시 벌어진다.
// 판 위의 톱니는 판이 움직인 거리만큼만 돈다(헛돌지 않는다).
import type { Container, Texture } from 'pixi.js'
import { EASE, Tweens } from '../castle/tweens'
import { TRANSITION_S } from '../castle/transition-scene'
import type { SceneContext, SceneHandle } from '../PixiStage'
import { MODULE, pitch, type GearName } from './gears'
import { makeMachineKit } from './parts'

export type GearTransitionHandle = SceneHandle & { run: (onCovered: () => void | Promise<void>) => Promise<void>; used: () => string[] }
/** 이 하나의 세로 간격 × 여섯 = 띠 한 칸 */
export const RACK_STEP = Math.PI * MODULE * 6
export const RACK = { root: 40, tip: 58 } as const
/** 닫혔을 때 두 띠가 겹치는 폭: 한쪽 이가 다른 쪽 골을 채운다 */
export const OVERLAP = RACK.tip - RACK.root + 1

export async function buildGearTransition(ctx: SceneContext, atlas: string): Promise<GearTransitionHandle> {
  const { PIXI, root, size, reduced } = ctx
  await PIXI.Assets.load([atlas])
  const kit = makeMachineKit(PIXI, PIXI.Assets.get<Texture>(atlas)), tw = new Tweens(false)
  let layer: Container | null = null
  const clear = () => { layer?.destroy({ children: true }); layer = null }
  const COL = { left: 0x3fa7a0, right: 0xf0806a }
  const panel = (side: 'left' | 'right') => {
    const { w, h } = size(), u = Math.max(1, Math.max(w, h) / 900), L = side === 'left', c = new PIXI.Container(), inner = w / 2 + (OVERLAP / 2) * u
    // 안쪽 끝이 x=0. 왼 판은 왼쪽으로, 오른 판은 거울로 뒤집어 놓는다
    c.addChild(new PIXI.Graphics().rect(-inner - 4, 0, inner + 4 - 50 * u, h).fill(L ? 0x2f8a86 : 0xd9634f))
    const step = RACK_STEP * u
    for (let y = L ? -step * 0.5 : -step * 0.5 - step / 12; y < h + step; y += step) { const r = kit.sprite(L ? 'rackA' : 'rackB', 0, 0); r.scale.set(kit.unit * u, kit.unit * u * 1.012); r.position.set(-60 * u + 2 * u, y - 1); c.addChild(r) }
    const spots: { g: GearName; x: number; y: number }[] = L ? [{ g: 'gearL', x: 0.42, y: 0.30 }, { g: 'gearM', x: 0.62, y: 0.78 }, { g: 'gearS', x: 0.24, y: 0.62 }] : [{ g: 'gearM', x: 0.30, y: 0.22 }, { g: 'gearL', x: 0.50, y: 0.66 }, { g: 'gearS', x: 0.74, y: 0.34 }]
    const wheels = spots.map(s => { const g = kit.sprite(s.g); g.scale.set(kit.unit * u * 1.15); g.position.set(-inner * s.x - 40 * u, h * s.y); c.addChild(g); return { g, r: pitch(s.g) * u * 1.15 } })
    for (const y of [0.1, 0.5, 0.9]) c.addChild(new PIXI.Graphics().circle(-inner * 0.93, h * y, 9 * u).fill(0xf6c445))
    const holder = new PIXI.Container(); holder.addChild(c); if (!L) holder.scale.x = -1
    layer!.addChild(holder)
    const shut = w / 2 + (L ? 1 : -1) * (OVERLAP / 2) * u, away = shut + (L ? -1 : 1) * (inner + 70 * u)
    return (k: number) => { holder.x = away + (shut - away) * k; const d = (1 - k) * inner; for (const q of wheels) q.g.rotation = -d / q.r }
  }
  return {
    urls: [atlas], used: () => kit.used(), tick: dt => tw.advance(dt), destroy: () => { tw.clear(); clear() },
    async run(onCovered) {
      tw.clear() // 앞 전환이 중간에 멈췄으면(아래 장면이 캔버스를 가져감) 남은 움직임이 새 층을 부수지 않게
      clear(); layer = new PIXI.Container(); root.addChild(layer)
      if (reduced) {
        const { w, h } = size(), g = new PIXI.Graphics().rect(0, 0, w, h).fill(COL.left); g.alpha = 0; layer.addChild(g)
        await tw.run(0.2, k => { g.alpha = k }); await onCovered(); await tw.run(0.2, k => { g.alpha = 1 - k })
      } else {
        // 이와 골 사이 가는 틈: 다 닫힌 동안만 뒤에 종이 한 줄을 댄다
        const { w, h } = size(), u = Math.max(1, Math.max(w, h) / 900), seam = new PIXI.Graphics().rect(w / 2 - 14 * u, 0, 28 * u, h).fill(0x34506b)
        seam.visible = false; layer.addChild(seam)
        const r = panel('right'), l = panel('left'), both = (k: number) => { l(k); r(k); seam.visible = k > 0.985 }
        both(0)
        await tw.run(TRANSITION_S.cover, both, EASE.out)
        await onCovered()
        await tw.run(TRANSITION_S.open, k => both(1 - k), EASE.in)
      }
      clear()
    },
  }
}
