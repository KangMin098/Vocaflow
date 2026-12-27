// apps/web/src/components/kids/papercut/motion/grow/dress-actor.ts
// 걷기 시트 배우(castle/pip-actor)에게 지닌 것을 입힌다. 자세가 바뀌면 그 칸의 자리로 옮기고, 몸의 옮김 · 기움 · 숨을 그대로 따른다.
import type { Container, Sprite, Texture } from 'pixi.js'
import type { SceneContext } from '../PixiStage'
import { GEAR_ATLAS, gearTexture } from './gear'
import { growthNow, wornKeepsakes } from './growth'
import type { Stage } from './stages'
import { layGear, poseAt, type PoseName } from './still-gear'

export type Dressed = { /** 지금 그림이 어느 자세인가 */ pose: (n: PoseName) => void; /** 몸을 따라간다(프레임마다) */ follow: () => void; /** 몸이 바뀌었다 */ refit: () => void }
export function dressActor(PIXI: SceneContext['PIXI'], view: Container, body: Sprite, stage: () => Stage): Dressed | null {
  const worn = wornKeepsakes(growthNow().islandsDone); if (!worn.length) return null
  const back = new PIXI.Container(), front = new PIXI.Container(), made = new Map<string, Sprite>(); let now: PoseName = 'cell-15', sheet: Texture | null = null
  view.addChildAt(back, 0); view.addChild(front)
  const lay = () => {
    if (!sheet) return
    for (const s of made.values()) s.visible = false
    for (const p of layGear(now, worn, stage())) {
      let s = made.get(p.piece); if (!s) { s = new PIXI.Sprite(gearTexture(PIXI, sheet, p.piece)); s.anchor.set(0.5); (p.back ? back : front).addChild(s); made.set(p.piece, s) }
      // 그림 화소 좌표 → 닻을 원점으로
      s.visible = true; s.position.set(p.x - body.anchor.x * poseAt(now, stage()).size[0], p.y - body.anchor.y * poseAt(now, stage()).size[1]); s.scale.set(p.sx, p.sy); s.rotation = p.r
    }
  }
  const have = PIXI.Assets.get<Texture>(GEAR_ATLAS); if (have) sheet = have; else void PIXI.Assets.load<Texture>(GEAR_ATLAS).then(t => { if (!view.destroyed) { sheet = t; lay() } }, () => undefined)
  return { refit: lay, pose(n) { if (n === now && made.size) return; now = n; lay() }, follow() { for (const c of [back, front]) { c.position.copyFrom(body.position); c.scale.copyFrom(body.scale); c.rotation = body.rotation; c.alpha = body.alpha; c.visible = body.visible } } }
}
