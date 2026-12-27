// apps/web/src/components/kids/papercut/motion/blend/paper.ts
import type { Texture } from 'pixi.js'
import type { SceneContext } from '../PixiStage'
import { board } from './mechanism'

// art-src/game/blend/make-mill-parts.mjs, six independently moving pieces.
export function millPaper(PIXI: SceneContext['PIXI'], sheet: Texture) {
  const textures = Array.from({ length: 6 }, (_, i) => new PIXI.Texture({
    source: sheet.source, frame: new PIXI.Rectangle(i % 3 * 512, Math.floor(i / 3) * 512, 512, 512),
  }))
  function part(i: number, x = 0, y = 0, sx = 1, sy = sx) {
    const s = new PIXI.Sprite(textures[i])
    s.position.set(x, y)
    s.scale.set(sx / 2, sy / 2)
    s.anchor.set(.5)
    return s
  }
  function wheel() {
    const body = new PIXI.Container()
    const shade = part(3, 4, 14, 1.08)
    const edge = part(0, 0, 9)
    const core = part(0, 0, 5)
    const ring = part(0)
    edge.tint = 0x94532c
    core.tint = 0xde9545
    const face = part(1)
    const letter = new PIXI.Text({ text: '', resolution: 2, style: {
      fontFamily: 'Andika, sans-serif', fontSize: 104, fontWeight: '700', fill: 0x153e47,
      dropShadow: { color: 0xb47a43, distance: 3, angle: Math.PI / 2, alpha: .58, blur: 1.3 },
    } })
    letter.anchor.set(.5)
    body.addChild(shade, edge, core, ring, face, letter)
    let normal = 1
    function label(text: string) {
      letter.text = text
      letter.scale.set(1)
      normal = Math.min(1, 106 / Math.max(1, letter.width))
      letter.scale.set(normal)
      letter.y = /[gpqy]/.test(text) ? -14 : /[bdfhklt]/.test(text) ? -2 : -9
    }
    return { body, label,
      turn(angle: number) { ring.rotation = core.rotation = edge.rotation = angle },
      lift(h: number) {
        shade.position.set(4 + h * 13, 14 + h * 26)
        shade.alpha = 1 - .52 * h
        shade.scale.set(.54 + h * .09)
      },
      voice(k: number) { letter.scale.set(normal * (1 + .055 * k), normal * (1 + .105 * k)) },
    }
  }

  function lily(x: number, side: number) {
    const body = new PIXI.Container()
    body.position.set(x, board.base + 80)
    const shadow = part(3, 0, 12, 1.14, .32)
    const leaf = part(5, 0, 1, 1.1, .35)
    leaf.scale.x *= side
    const base = part(3, 0, 0, .78, .23)
    body.addChild(shadow, leaf, base)
    // Each petal pivots at its own folded foot. The rear layer opens first.
    const petals = [-1, 1, 0, -.67, .67, -.32, .32].map((spread, i) => {
      const petal = part(4)
      petal.anchor.set(.5, .89)
      petal.position.set(spread * 12, i - 5)
      body.addChild(petal)
      return { spread, petal }
    })
    return { body, bloom(k: number) {
      petals.forEach(({ petal, spread }, i) => {
        const t = Math.min(1, Math.max(0, (k - .044 * i) / .72))
        const eased = 1 - (1 - t) ** 3
        const reach = i < 3 ? .58 : i < 5 ? .47 : .36
        petal.visible = t > 0
        petal.rotation = spread * (.13 + 1.03 * eased) * side
        petal.scale.set(.24 * eased, reach * (.5 * eased + .03 * Math.sin(Math.PI * t)))
      })
    } }
  }
  return { wheel, lily, socket: part(2), destroy() { for (const t of textures) t.destroy(false) } }
}
