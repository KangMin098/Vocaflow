// apps/web/src/components/kids/papercut/motion/stamp/press-parts.ts
import type { Texture } from 'pixi.js'
import type { SceneContext } from '../PixiStage'

// Six hinged paper layers and the roller, from art-src/game/stamp/make-press-parts.mjs.
const cuts = [
  [104, 104, 192, 192], [256, 50, 84, 88], [365, 64, 96, 112], [470, 64, 96, 112],
  [592, 64, 128, 128], [434, 179, 348, 112], [226, 284, 430, 80],
]

export function pressParts(PIXI: SceneContext['PIXI'], sheet: Texture, butterfly: Texture) {
  const textures = cuts.map(([cx, cy, w, h]) => new PIXI.Texture({
    source: sheet.source, frame: new PIXI.Rectangle(cx * 2 - w, cy * 2 - h, w * 2, h * 2),
  }))
  function part(id: number, x: number, y: number, scale = 1) {
    const sprite = new PIXI.Sprite(textures[id])
    sprite.anchor.set(.5)
    sprite.scale.set(.5 * scale)
    sprite.position.set(x, y)
    return sprite
  }
  const machine = new PIXI.Container()
  function flywheel(x: number, y: number, scale: number) {
    const wheel = part(0, x, y, scale)
    machine.addChild(wheel, part(1, x, y, scale))
    return wheel
  }
  const left = flywheel(393, 470, .45)
  const right = flywheel(1176, 390, .91)
  const roller = part(6, 762, 583)
  machine.addChild(roller)
  const seams = [0, 1, 2].map(() => {
    const seam = new PIXI.Graphics().roundRect(-190, -2, 380, 4, 2).fill(0xffdeb0)
      .roundRect(-190, 2, 380, 2, 1).fill(0x87260c)
    machine.addChild(seam)
    return seam
  })
  function feed(distance: number) {
    left.rotation = distance / 40
    right.rotation = -distance / 80
    seams.forEach((s, i) => {
      const a = distance / 39 + i * 2 * Math.PI / 3
      s.position.set(762, 583 - 36 * Math.sin(a))
      s.scale.y = Math.max(0, Math.cos(a))
      s.alpha = .32 * s.scale.y
    })
  }

  // Wings turn about the two sides of the folded body. Keep the body at constant width.
  const friend = new PIXI.Container()
  const wings = [[0, 239], [273, 239], [239, 34]].map(([x, w], i) => {
    const texture = new PIXI.Texture({ source: butterfly.source, frame: new PIXI.Rectangle(x, 0, w, 319) })
    textures.push(texture)
    const s = new PIXI.Sprite(texture)
    s.anchor.set([1, 0, .5][i], .5)
    s.x = [-17, 17, 0][i]
    friend.addChild(s)
    return s
  })
  function land(t: number, last: boolean) {
    const side = last ? 1 : -1
    const curve = Math.sin(t * Math.PI)
    const flap = .95 * Math.sin(t * Math.PI * 3) ** 2
    friend.visible = t > 0
    friend.position.set(762 + side * (203 + t * 298), 383 - 114 * t - 175 * curve)
    friend.scale.set(.30 * Math.min(1, t * 6) + curve * .05)
    friend.rotation = side * (.16 - .44 * curve)
    for (let i = 0; i < 2; i++) {
      wings[i].scale.x = Math.cos(flap)
      wings[i].skew.y = (i ? -1 : 1) * .16 * flap
    }
  }
  return { part, machine, feed, friend, land, destroy() { for (const t of textures) t.destroy(false) } }
}
