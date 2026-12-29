// apps/web/src/components/kids/papercut/motion/castle/transition-scene.ts
// 장면 전환 둘 — 화면을 다 덮은 순간에 부모가 뒤 화면을 바꾼다. 자리마다 하나로 고정해 쓴다(설계 §5.1, 무작위 금지).
//  blocks: 활동 사이 — 이음 블록이 아래부터 맞물려 쌓였다가 위부터 빠진다
//  doors : 레벨 사이 — 다리 판자로 짠 두 문짝이 닫혔다 열린다
import type { Container, Sprite, Texture } from 'pixi.js'
import type { SceneContext, SceneHandle } from '../PixiStage'
import { gameUrl } from '../world/ground'
import atlas from './castle-atlas.json'
import { cutFrames, makeKit, type FrameName } from './parts'
import { EASE, Tweens } from './tweens'

export type TransitionKind = 'blocks' | 'doors'
/** 덮기 + 열기(초) — 설계의 0.5~0.8초 안 */
export const TRANSITION_S = { cover: 0.42, open: 0.38 } as const
export type TransitionHandle = SceneHandle & { run: (kind: TransitionKind, onCovered: () => void | Promise<void>) => Promise<void>; used: () => FrameName[] }

/** 블록 격자: 화면을 빈틈없이 덮는 칸(옆 혀와 홈이 맞물리게 폭만큼 놓는다) */
export function blockGrid(w: number, h: number, unit: number): { x: number; y: number; row: number; rows: number }[] {
  const bw = 126 * unit, bh = 60 * unit, rows = Math.ceil(h / bh) + 1, cols = Math.ceil(w / bw) + 2
  const out: { x: number; y: number; row: number; rows: number }[] = []
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) out.push({ x: (c - (r % 2 ? 1 : 0.5)) * bw, y: h - r * bh + bh * 0.3, row: r, rows })
  return out
}

export async function buildTransitionScene(ctx: SceneContext, input: { atlas: string }): Promise<TransitionHandle> {
  const { PIXI, root, size, reduced } = ctx
  const sheet = gameUrl(input.atlas); await PIXI.Assets.load([sheet])
  const tw = new Tweens(false), used = new Set<FrameName>()
  const kit = makeKit(PIXI, cutFrames(PIXI, PIXI.Assets.get<Texture>(sheet)), tw)
  const sprite = (n: FrameName, ax?: number, ay?: number): Sprite => { used.add(n); return kit.sprite(n, ax, ay) }
  const U = 1 / atlas.scale
  const TINTS = [0xffffff, 0xf4fff9, 0xe9f7f0]
  let layer: Container | null = null
  const clear = () => { layer?.destroy({ children: true }); layer = null }

  const blocks = async (onCovered: () => void | Promise<void>) => {
    const { w, h } = size(), unit = Math.max(1.15, Math.max(w, h) / 820)
    const seams = new Map<number, { g: InstanceType<typeof PIXI.Graphics> }>() // 줄마다 뒤에 대는 종이 — 홈으로 뒤가 비치지 않게
    const cells = blockGrid(w, h, unit).map((g, i) => { const s = sprite('block', 0, 1); s.scale.set(U * unit * 1.02); s.position.set(g.x, g.y); s.tint = TINTS[(i * 7) % 3]
      if (!seams.has(g.row)) { const b = new PIXI.Graphics().rect(0, -61 * unit, w, 62 * unit).fill(0x7fb8a1); layer!.addChild(b); seams.set(g.row, { g: b }) }
      layer!.addChild(s); return { ...g, s } })
    const part = 0.5 // 한 줄이 떨어지는 데 드는 몫
    await tw.run(TRANSITION_S.cover, k => { for (const c of cells) { const u = Math.min(1, Math.max(0, (k - (c.row / c.rows) * (1 - part)) / part)); c.s.y = c.y - (h + 120) * (1 - EASE.out(u)); seams.get(c.row)!.g.y = c.s.y } }, EASE.linear)
    await onCovered()
    await tw.run(TRANSITION_S.open, k => { for (const c of cells) { const u = Math.min(1, Math.max(0, (k - (c.row / c.rows) * (1 - part)) / part)); c.s.y = c.y + (h + 160) * EASE.in(u); seams.get(c.row)!.g.y = c.s.y } }, EASE.linear)
  }
  const doors = async (onCovered: () => void | Promise<void>) => {
    const { w, h } = size(), half = w / 2, unit = Math.max(1, h / 620)
    const leaf = (side: -1 | 1) => {
      const c = new PIXI.Container(), pw = 34 * unit, n = Math.ceil(half / pw) + 1, ph = 74 * unit, rows = Math.ceil(h / ph) + 1
      const base = new PIXI.Graphics().rect(0, 0, half + 2, h).fill(0xb67638); c.addChild(base) // 판자 틈으로 뒤가 비치지 않게
      for (let i = 0; i < n; i++) for (let r = 0; r < rows; r++) { const p = sprite('plank', 0, 0); p.rotation = Math.PI / 2; p.scale.set(U * unit); p.position.set((i + 1) * pw, r * ph - (i % 2 ? ph / 2 : 0)); c.addChild(p) }
      for (const y of [0.24, 0.74]) { const beam = new PIXI.Container(); const m = Math.ceil(half / (76 * unit)) + 1; for (let i = 0; i < m; i++) { const p = sprite('plank', 0, 0.5); p.scale.set(U * unit); p.tint = 0xd8a878; p.position.set(i * 74 * unit, h * y); beam.addChild(p) } c.addChild(beam) }
      const lamp = sprite('lanternOn', 0.5, 0.5); lamp.scale.set(U * unit * 1.2); lamp.position.set(half - 70 * unit, h * 0.49); c.addChild(lamp)
      const edge = new PIXI.Graphics().rect(half - 3, 0, 5, h).fill({ color: 0x5b3516, alpha: 0.55 }); c.addChild(edge)
      const clip = new PIXI.Graphics().rect(0, 0, half + 2, h).fill(0xffffff); c.addChild(clip); c.mask = clip
      const holder = new PIXI.Container(); holder.addChild(c); if (side === 1) { holder.position.x = w; holder.scale.x = -1 }
      layer!.addChild(holder)
      return (k: number) => { holder.scale.x = -side * Math.max(0.001, k); holder.skew.y = 0.10 * side * (1 - k) }
    }
    const l = leaf(-1), r = leaf(1); l(0); r(0)
    await tw.run(TRANSITION_S.cover, k => { l(k); r(k) }, EASE.out)
    await onCovered()
    await tw.run(TRANSITION_S.open, k => { l(1 - k); r(1 - k) }, EASE.in)
  }
  return {
    urls: [sheet], used: () => [...used], tick: dt => tw.advance(dt), destroy: () => { tw.clear(); clear() },
    async run(kind, onCovered) {
      tw.clear() // 앞 전환이 중간에 멈췄으면(아래 장면이 캔버스를 가져감) 남은 움직임이 새 층을 부수지 않게
      clear(); layer = new PIXI.Container(); root.addChild(layer)
      if (reduced) { // 옮김 없이: 부드럽게 덮였다 걷힌다
        const { w, h } = size(); const g = new PIXI.Graphics().rect(0, 0, w, h).fill(kind === 'blocks' ? 0xa9d8c5 : 0xe9a85b); g.alpha = 0; layer.addChild(g)
        await tw.run(0.2, k => { g.alpha = k }); await onCovered(); await tw.run(0.2, k => { g.alpha = 1 - k })
      } else await (kind === 'blocks' ? blocks : doors)(onCovered)
      clear()
    },
  }
}
