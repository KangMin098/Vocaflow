// apps/web/src/components/kids/papercut/motion/castle/pip-actor.ts
// 핍 배우 — 걷기·뛰기 시트(4×4)와 앉기·환호 그림. 놀이와 큰 순간이 같은 배우를 쓴다.
import type { Container, Sprite, Texture } from 'pixi.js'
import type { SceneContext } from '../PixiStage'
import { dressActor } from '../grow/dress-actor'
import { stageNow, stageSheets, STAGES, type GrownStage, type Stage } from '../grow/stages'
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
  // 자란 핍(단계 2 · 3)은 같은 칸 차례의 다른 시트를 쓴다. 그림이 오기 전에는 지금 핍이 선다
  const want = stageNow(); let stage: Stage = 1, big: { cells: Texture[]; sit: Texture; cheer: Texture } | null = null; const wake = new Set<() => void>()
  if (want > 1) {
    const u = stageSheets(want as GrownStage), list = [u.sheet, u.sit, u.cheer], have = list.map(x => PIXI.Assets.get<Texture>(x)), use = (t: Texture[]) => { const w = t[0].width / 4, q = t[0].height / 4; big = { cells: Array.from({ length: 16 }, (_, i) => new PIXI.Texture({ source: t[0].source, frame: new PIXI.Rectangle((i % 4) * w, Math.floor(i / 4) * q, w, q) })), sit: t[1], cheer: t[2] }; stage = want; for (const f of wake) f() }
    if (have.every(Boolean)) use(have as Texture[]); else void Promise.all(list.map(x => PIXI.Assets.load<Texture>(x))).then(use, () => undefined)
  }
  return h => {
    const view = new PIXI.Container(), body = new PIXI.Sprite(cells[15])
    let shown: () => void = () => undefined
    /** 자란 핍 한 장: 조립 판 한 칸이 장면에서 u 만큼 */
    const grown = (t: Texture, k: number, ground: number) => { const S = STAGES[stage as GrownStage]; body.texture = t; body.anchor.set(0.5, ground); body.scale.set((h * S.tall) / (1800 - S.top) / k) }
    const still = (sit: boolean) => { shown = () => still(sit); if (big) { const S = STAGES[stage as GrownStage].still; grown(sit ? big.sit : big.cheer, S.k, sit ? S.sit : S.ground) } else { const t = sit ? art.sit : art.cheer; body.texture = t; body.anchor.set(0.5, sit ? 0.99 : 0.983); body.scale.set((h * (sit ? 0.88 : 1.04)) / t.height) } worn?.pose(sit ? 'pip-sit' : 'pip-pose-cheer'); worn?.follow() }
    const cell = (i: number) => { shown = () => cell(i); if (big) { const S = STAGES[stage as GrownStage].cell; grown(big.cells[i], S.k, S.ground) } else { body.texture = cells[i]; body.anchor.set(0.5, 322 / 341); body.scale.set(h / 294) } worn?.pose(`cell-${i}` as PoseName); worn?.follow() }
    view.addChild(body)
    const worn = dressActor(PIXI, view, body, () => stage)
    cell(15)
    const swap = () => { shown(); worn?.refit(); worn?.follow() }; wake.add(swap); view.once('destroyed', () => { wake.delete(swap) })
    let mode: 'stand' | 'walk' | 'run' | 'hold' = 'stand', t = 0
    return {
      view, body,
      set(m) { if (mode !== m) t = 0; mode = m; if (m === 'stand') cell(15) },
      cell(i) { mode = 'hold'; cell(i) },
      sit() { mode = 'hold'; still(true) },
      cheer() { mode = 'hold'; still(false) },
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
