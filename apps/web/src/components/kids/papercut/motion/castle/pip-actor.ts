// apps/web/src/components/kids/papercut/motion/castle/pip-actor.ts
// 핍 배우 — 걷기·뛰기 시트(4×4)와 앉기·환호 그림. 놀이와 큰 순간이 같은 배우를 쓴다.
import type { Container, Sprite, Texture } from 'pixi.js'
import type { SceneContext } from '../PixiStage'
import { dressActor } from '../grow/dress-actor'
import type { PoseName } from '../grow/still-gear'

export type PipActor = {
  view: Container
  body: Sprite
  set: (mode: 'stand' | 'walk' | 'run') => void
  cell: (i: number) => void
  sit: () => void
  cheer: () => void
  tick: (dt: number, now: number) => void
}

/** 핍을 만드는 함수를 돌려준다(h = 키, 장면 단위) */
export function pipMaker(PIXI: SceneContext['PIXI'], art: { sheet: Texture; sit: Texture; cheer: Texture }, reduced: boolean): (h: number) => PipActor {
  const cw = art.sheet.width / 4, ch = art.sheet.height / 4
  const cells = Array.from({ length: 16 }, (_, i) => new PIXI.Texture({ source: art.sheet.source, frame: new PIXI.Rectangle((i % 4) * cw, Math.floor(i / 4) * ch, cw, ch) }))
  return h => {
    const view = new PIXI.Container(), body = new PIXI.Sprite(cells[15])
    const still = (t: Texture) => { body.texture = t; body.anchor.set(0.5, t === art.cheer ? 0.983 : 0.99); body.scale.set((h * (t === art.sit ? 0.88 : 1.04)) / t.height); worn?.pose(t === art.sit ? 'pip-sit' : 'pip-pose-cheer'); worn?.follow() }
    const cell = (i: number) => { body.texture = cells[i]; body.anchor.set(0.5, 322 / 341); body.scale.set(h / 294); worn?.pose(`cell-${i}` as PoseName); worn?.follow() }
    view.addChild(body)
    const worn = dressActor(PIXI, view, body)
    cell(15)
    let mode: 'stand' | 'walk' | 'run' | 'hold' = 'stand', t = 0
    return {
      view, body,
      set(m) { if (mode !== m) t = 0; mode = m; if (m === 'stand') cell(15) },
      cell(i) { mode = 'hold'; cell(i) },
      sit() { mode = 'hold'; still(art.sit) },
      cheer() { mode = 'hold'; still(art.cheer) },
      tick(dt, now) {
        t += dt
        if (mode === 'walk') cell(Math.floor(t * 12) % 8)
        else if (mode === 'run') { cell(Math.floor(t * 22) % 8); body.rotation = 0.14; body.y = -Math.abs(Math.sin(t * 17)) * 10; worn?.follow(); return }
        body.rotation = 0; body.y = 0
        if (mode === 'stand' && !reduced) body.scale.y = body.scale.x * (1 + 0.012 * Math.sin(now * 2.6))
        worn?.follow()
      },
    }
  }
}
