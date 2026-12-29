// apps/web/src/components/kids/papercut/motion/crane/harbor-boat.ts
import type { SceneContext } from '../PixiStage'
import type { Art } from './harbor-art'
import type { departureAt } from './departure'

// 선체와 화물은 함께 기울고, 수면과 물보라는 수평을 유지한다.
export function harborBoat(PIXI: SceneContext['PIXI'], art: Art) {
  const view = new PIXI.Container()
  const hull = new PIXI.Container()
  const hold = new PIXI.Container()
  const water = new PIXI.Graphics()
  for (let i = 0; i < 12; i++) {
    const spread = 1.26 - i * .054
    water.ellipse(4, 69, 180 * spread, 42 * spread).fill({ color: 0x07555c, alpha: .048 })
  }
  const wake = new PIXI.Graphics()
  // 물살에 길이가 달라지는 종이 띠. 뱃머리와 선미에서 같은 폭으로 시작한다.
  for (let i = 0; i < 3; i++) {
    const x = 161 - i * 25, y = 49 + 17 * i
    for (const side of [-1, 1]) {
      const layer = side < 0 ? water : wake
      const start = side * x
      layer.moveTo(start, y).bezierCurveTo(start + side * 45, y + 8, start + side * 55, y - 10, start + side * 91, y - 4)
        .bezierCurveTo(start + side * 41, y - 7, start + side * 37, y + 18, start, y + 6)
        .fill({ color: 0xecfff7, alpha: .85 - i * .17 })
    }
  }
  wake.pivot.x = wake.x = 110
  view.addChild(water, wake, hull)
  function skin() {
    const s = art('hull')
    s.position.set(0, -14)
    s.scale.set(.53)
    hull.addChild(s)
    return s
  }
  skin()
  hull.addChild(hold)
  const front = skin()
  const edge = new PIXI.Graphics().moveTo(-218, -91)
    .bezierCurveTo(-202, -19, 161, -5, 216, -68)
    .lineTo(230, 106).lineTo(-230, 106).closePath().fill(0xffffff)
  hull.addChild(edge)
  front.mask = edge

  const drops = [-1, 1].flatMap(side => Array.from({ length: 4 }, (_, n) => {
    const drop = new PIXI.Graphics()
      .ellipse(0, 2, 5 + n, 10 + n).fill(0x50c7c8)
      .ellipse(0, 0, 5 + n, 10 + n).fill(0xe0fffa)
    view.addChild(drop)
    return { drop, n, side }
  }))
  function splash(k: number) {
    for (const { drop, n, side } of drops) {
      const t = (k - n * .05) / .85
      drop.visible = t > 0 && t < 1
      if (!drop.visible) continue
      drop.x = side * (166 + 92 * t + n * 12)
      drop.y = 59 + n * 4 - (57 - n * 10) * 4 * t * (1 - t)
      drop.rotation = side * (.28 + t)
      drop.scale.set(1 - t * .52)
      drop.alpha = Math.min(1, t * 8, (1 - t) * 5)
    }
  }
  splash(0)
  return {
    view, hold, splash,
    afloat(active: boolean) { water.visible = wake.visible = active },
    draw(f: ReturnType<typeof departureAt>) {
      view.position.set(f.x, f.y)
      view.scale.set(f.scale)
      hull.rotation = f.roll
      wake.scale.x = 1 + f.wake * 1.1
    },
  }
}

