// apps/web/src/components/kids/papercut/motion/rail/engine.ts
import { animeNow, playBack } from '../world/anime'
import { gameUrl } from '../world/ground'
import type { Texture } from 'pixi.js'
import type { SceneContext, SceneHandle } from '../PixiStage'
import { EASE, Tweens } from '../castle/tweens'
import { slots, verbs, type Verb } from './round'

export type Engine = SceneHandle & {
  setUp: (choices: readonly Verb[], only?: Verb) => void
  preview: (v: Verb, t: number) => void
  drive: (v: Verb, from: number) => Promise<void>
}
const tau = Math.PI * 2
const rest = 551
const track = 598
export const controlY = 842
export const buttonX = (slot: number, v: Verb) => slots[slot] - (v === 'push' ? 74 : 0)

export async function buildEngine({ PIXI, root, size, reduced }: SceneContext): Promise<Engine> {
  const urls = [playBack('valley', '/kids/papercut/rail/valley.webp'), gameUrl('/kids/papercut/rail/engine.webp')], fresh = animeNow()
  await PIXI.Assets.load(urls)
  const [valley, parts] = urls.map(url => PIXI.Assets.get<Texture>(url))
  const scene = new PIXI.Container()
  root.addChild(scene)
  scene.addChild(new PIXI.Sprite(valley))
  const resize = (w: number, h: number) => scene.scale.set(w / 1536, h / 1024)
  resize(size().w, size().h)
  const time = new Tweens(reduced)
  const cells = Array.from({ length: 6 }, (_, i) => new PIXI.Texture({
    source: parts.source, frame: new PIXI.Rectangle(i % 3 * 512, Math.floor(i / 3) * 512, 512, 512),
  }))
  function sprite(n: number, scale: number, cx = 256, cy = 256) {
    const s = new PIXI.Sprite(cells[n])
    s.anchor.set(cx / 512, cy / 512)
    s.scale.set(scale)
    return s
  }
  const train = new PIXI.Container()
  scene.addChild(train)
  const contact = new PIXI.Graphics()
  for (let i = 0; i < 9; i++) {
    contact.ellipse(2, track + 4, 260 - 10 * i, 15 - i).fill({ color: 0x35160d, alpha: .07 })
  }
  const cabin = fresh ? sprite(0, 1.06, 256, 506) : sprite(0, 1)
  cabin.y = fresh ? track + 1 : 330
  const chassis = new PIXI.Graphics()
    .roundRect(-174, 477, 360, 72, 27).fill(0x122736)
    .roundRect(-170, 485, 352, 52, 21).fill(0x244854)
    .roundRect(-149, 510, 310, 12, 6).fill(0xbd772c)
  if (fresh) train.addChild(contact, cabin); else train.addChild(contact, chassis, cabin)
  // 새 기관차는 세 바퀴의 크기가 같고, 그림의 바퀴 바로 위에서 돈다(자리는 make-games.py 가 잰 값)
  const wheels = (fresh ? [-145, -20, 98.6] : [-126, 13, 140]).map((x, i) => {
    const radius = fresh ? 63 : i ? 58 : 71
    const wheel = sprite(1, radius / 220, 255, 258)
    wheel.position.set(x, track - radius)
    train.addChild(wheel)
    return { wheel, radius }
  })
  // 앞 두 바퀴의 반지름과 회전각이 같아 두 편심 핀이 나란히 돈다.
  const reach = fresh ? 118.6 : 127, rod = new PIXI.Graphics().roundRect(-11, -9, reach + 22, 21, 10).fill(0x713016)
    .roundRect(-11, -11, reach + 22, 19, 9).fill(0xffc051)
  for (const x of [0, reach]) rod.circle(x, -1, 6).fill(0x863c1a)
  train.addChild(rod)
  const fan = sprite(2, .47, 252, 267)
  const shade = sprite(2, .47, 252, 267)
  shade.tint = 0x431e16
  shade.alpha = .28
  fan.position.set(fresh ? 14 : 56, fresh ? 402 : 376)
  shade.position.set(fan.x + 6, fan.y + 9)
  const brake = sprite(4, .172, 255, 250)
  brake.position.copyFrom(fan.position)
  train.addChild(shade, fan, brake)
  const controls = verbs.map((v, i) => {
    const group = new PIXI.Container()
    scene.addChild(group)
    const tray = new PIXI.Graphics()
    const width = v === 'push' ? 392 : 268
    const height = v === 'push' ? 224 : 268
    for (const [dy, inset, color] of [[7, 0, 0x25867e], [0, 0, 0x073438], [5, 13, 0x0b5051]]) {
      tray.roundRect(-width / 2 + inset, -height / 2 + inset + dy,
        width - 2 * inset, height - 2 * inset, height / 2 - inset).fill(color)
    }
    if (v === 'push') {
      tray.roundRect(-116, -17, 235, 36, 18).fill(0x032f34)
      for (const x of [63, 94]) tray.moveTo(x, -27).lineTo(x + 24, 0).lineTo(x, 27)
        .stroke({ width: 12, color: 0xfde3a3, cap: 'round', join: 'round' })
    }
    const scale = v === 'push' ? .43 : .53
    const part = sprite(3 + i, scale, v === 'turn' ? 243 : 254, 251)
    const shadow = sprite(3 + i, scale, v === 'turn' ? 243 : 254, 251)
    shadow.tint = 0x180d05
    shadow.alpha = .48
    group.addChild(tray, shadow, part)
    return { v, group, scale, part, shadow }
  })
  function pose(v: Verb, t: number) {
    const { part, shadow, scale } = controls[verbs.indexOf(v)]
    const depth = v === 'stop' ? t : 0
    part.x = v === 'push' ? -74 + 148 * t : 0
    part.y = depth * 12
    part.rotation = v === 'turn' ? t * Math.PI / 2 : 0
    part.scale.set(scale * (1 - depth * .12))
    shadow.position.set(part.x + 3, part.y + 12 - depth * 9)
    shadow.scale.copyFrom(part.scale)
    shadow.rotation = part.rotation
  }
  function roll(distance: number) {
    train.x = rest + distance
    for (const { wheel, radius } of wheels) wheel.rotation = distance / radius
    const front = wheels[1].wheel
    rod.position.set(front.x + 25 * Math.cos(front.rotation), front.y + 25 * Math.sin(front.rotation))
  }
  function spin(angle: number) { fan.rotation = shade.rotation = angle }
  let coasting = false
  return {
    urls, resize,
    setUp(choices, only) {
      time.clear()
      coasting = true
      roll(0)
      spin(0)
      brake.visible = false
      for (const { group, v } of controls) {
        group.position.set(slots[choices.indexOf(v)], controlY)
        group.visible = only === undefined || only === v
        pose(v, 0)
      }
    },
    preview(v, t) { if (!reduced) pose(v, t) },
    async drive(v, from) {
      coasting = false
      const start = fan.rotation
      const direction = from < 0 ? -1 : 1
      function apply(k: number) {
        if (v === 'push') {
          pose(v, from + (1 - from) * EASE.out(Math.min(1, k * 2.8)))
          roll(529 * EASE.inOut(k))
        } else if (v === 'turn') {
          const angle = (4.8 - Math.abs(from)) * EASE.inOut(k)
          pose(v, from + direction * angle)
          spin(start + direction * angle * Math.PI)
        } else {
          const t = Math.min(1, k * 2.5)
          pose(v, from + (1 - from) * t)
          spin(start + .32 * (2 * t - t * t))
          brake.visible = t >= 1
        }
      }
      if (reduced) apply(1)
      else await time.run(v === 'turn' ? 1.5 : 1.12, apply, EASE.linear)
    },
    tick(dt) {
      if (coasting && !reduced) spin((fan.rotation + 1.45 * dt) % tau)
      time.advance(dt)
    },
    destroy() {
      time.clear()
      for (const cell of cells) cell.destroy(false)
    },
  }
}
