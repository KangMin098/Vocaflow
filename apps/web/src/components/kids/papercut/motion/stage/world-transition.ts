// apps/web/src/components/kids/papercut/motion/stage/world-transition.ts
// 책장 넘김 · 굴림길 · 접힘과 펼침 — 다 덮인 순간에 부모가 뒤 화면을 바꾼다. 자리마다 하나로 고정해 쓴다(설계 §5.1).
import type { Container, Texture } from 'pixi.js'
import { TRANSITION_S } from '../castle/transition-scene'
import { EASE, Tweens } from '../castle/tweens'
import type { SceneContext, SceneHandle } from '../PixiStage'
import { coverShape, type Cover, type CoverKind } from './covers'
import { makeStageKit } from './kit'

export type StageArtUrls = { atlas: string; paper: string }
export type WorldTransitionHandle = SceneHandle & { run: (kind: CoverKind, onCovered: () => void | Promise<void>) => Promise<void> }
const TONES: Record<CoverKind, readonly [number, number, number, number]> = {
  page: [0xfff3da, 0xe6d3a8, 0xfff3da, 0xfff3da], roll: [0xf08a6a, 0xf08a6a, 0xf08a6a, 0xf08a6a], fold: [0xf9d97a, 0x7cc7bf, 0xf4a08c, 0x9cb8e0],
}
export async function buildWorldTransition(ctx: SceneContext, art: StageArtUrls): Promise<WorldTransitionHandle> {
  const { PIXI, root, size, reduced } = ctx
  await PIXI.Assets.load([art.atlas, art.paper])
  const paper = PIXI.Assets.get<Texture>(art.paper), kit = makeStageKit(PIXI, PIXI.Assets.get<Texture>(art.atlas)), tw = new Tweens(false)
  paper.source.addressMode = 'repeat'
  let layer: Container | null = null
  const clear = () => { layer?.destroy({ children: true }); layer = null }
  return {
    urls: [art.atlas, art.paper], tick: dt => tw.advance(dt), destroy: () => { tw.clear(); clear() },
    async run(kind, onCovered) {
      tw.clear() // 앞 전환이 중간에 멈췄으면(아래 장면이 캔버스를 가져감) 남은 움직임이 새 층을 부수지 않게
      clear(); layer = new PIXI.Container(); root.addChild(layer)
      const { w, h } = size(), tones = TONES[kind]
      if (reduced) {
        const g = new PIXI.Graphics().rect(0, 0, w, h).fill(tones[0]); g.alpha = 0; layer.addChild(g)
        await tw.run(0.2, k => { g.alpha = k }); await onCovered(); await tw.run(0.2, k => { g.alpha = 1 - k }); clear(); return
      }
      const shade = new PIXI.Graphics(), g = new PIXI.Graphics(), ball = kind === 'roll' ? kit.sprite('ball') : null
      layer.addChild(shade, g); if (ball) layer.addChild(ball)
      const draw = (c: Cover) => {
        g.clear(); shade.clear()
        for (const p of c.polys) {
          // 종이 두께: 밑에 어두운 겹 하나, 위에 결이 있는 종이
          shade.poly(p.points.map((v, i) => v + (i % 2 ? 9 : kind === 'page' ? -12 : 5))).fill({ color: 0x3a2a18, alpha: 0.2 })
          g.poly(p.points).fill({ texture: paper, color: tones[p.tone], textureSpace: 'global' })
          if (kind === 'fold') g.poly(p.points).stroke({ width: 3, color: 0xffffff, alpha: 0.5 })
        }
        if (ball && c.ball) { ball.position.set(c.ball.x, c.ball.y); ball.scale.set((kit.unit * c.ball.r * 2) / 296); ball.rotation = c.ball.turn }
      }
      const ease = kind === 'roll' ? EASE.linear : null
      await tw.run(TRANSITION_S.cover, k => draw(coverShape(kind, 'cover', k, w, h)), ease ?? EASE.out)
      await onCovered()
      await tw.run(TRANSITION_S.open, k => draw(coverShape(kind, 'open', k, w, h)), ease ?? EASE.in)
      clear()
    },
  }
}
