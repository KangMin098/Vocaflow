// apps/web/src/components/kids/papercut/motion/goods/goods-motion.ts
import type { SceneContext, SceneHandle } from '../PixiStage'
import { fx, fxLast, fxUrl } from '../rig/fx'
import { goodUrl } from '../rig/goods'
import type { Texture } from 'pixi.js'

export const GATHER_TIME = .8
export function gatherAt(elapsed: number) {
  const u = Math.max(0, Math.min(1, elapsed / GATHER_TIME))
  const k = u * u * (3 - 2 * u)
  return { x: .72 + .205*k, y: .155 - .052*k - .018*Math.sin(Math.PI*u), alpha: Math.sin(Math.PI*u)**.5, visible: elapsed >= 0 && elapsed < GATHER_TIME }
}
export type GoodsMotion = SceneHandle & { collect: () => void; select: (index: number) => void; skip: () => void }
/** 문항 위쪽 여백에서만 빛을 모은다. 획득·구매 판단은 호출하는 화면이 한다. */
export async function buildGoodsMotion({ PIXI, root, size, reduced }: SceneContext, ids: readonly string[] = []): Promise<GoodsMotion> {
  const urls = [...ids.map(goodUrl), ...(reduced ? [] : [fxUrl('light-gather'), fxUrl('spark-small')])]
  await PIXI.Assets.load(urls)
  const box = new PIXI.Container()
  box.eventMode = 'none'
  root.addChild(box)
  const items = ids.map(id => {
    const pic = new PIXI.Sprite(PIXI.Assets.get<Texture>(goodUrl(id)))
    pic.anchor.set(.5, .8)
    box.addChild(pic)
    return pic
  })
  const light = fx(PIXI, 'light-gather', 135), gleam = fx(PIXI, 'spark-small', 98)
  box.addChild(light.view, gleam.view)
  let time = 2, highlight = 2, selected = -1
  const draw = () => {
    const {w,h} = size(), p = gatherAt(time)
    light.view.position.set(p.x*w, p.y*h)
    light.view.alpha = p.alpha
    // 12장/초를 유지하며 마지막 한 점으로 모이는 구간을 쓴다.
    light.show(!reduced && p.visible ? time + fxLast('light-gather') - GATHER_TIME : -1)
    if (light.view.visible) light.view.scale.set(.19*h / 256)
    const span = Math.min(.25*w, w/(items.length+1), .37*h)
    items.forEach((pic,i) => {
      const k = selected === i && !reduced ? Math.sin(Math.PI*Math.min(1, highlight/.52)) : 0
      const scale = span / Math.max(pic.texture.width, pic.texture.height)
      pic.position.set(w*.5 + (i - (items.length-1)*.5)*span*1.08, h*.67 - .048*h*k)
      pic.scale.set(scale * (selected === i ? 1+.07*k : .86))
      if (i === selected) gleam.view.position.set(pic.x+.28*span,pic.y-.64*span)
    })
    gleam.show(!reduced && selected >= 0 && highlight < .9 ? highlight : -1)
  }
  draw()
  return { urls, tick(dt) { time += dt; highlight += dt; draw() }, resize: draw,
    collect() { time = 0; draw() },
    select(i) { selected = items[i] ? i : -1; highlight = 0; draw() },
    skip() { time = highlight = 2; draw() },
    destroy() { box.destroy({children:true}) },
  }
}
