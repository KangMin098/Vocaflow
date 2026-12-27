// apps/web/src/components/kids/papercut/motion/castle-room/scene.ts
import type { Container, Texture } from 'pixi.js'
import type { SceneContext, SceneHandle } from '../PixiStage'
import { EASE, Tweens } from '../castle/tweens'
import { friendArt, friendRig } from '../rig/friend-rig'
import { hit, origin, stage, target, tray, type Point } from './layout'
import type { Furniture, Layout, Relation } from './round'

export type Playroom = SceneHandle & {
  prepare: (layout?: Layout) => void
  drag: (point: Point | null) => void
  place: (i: number, left: boolean) => Promise<void>
}
const materials = {
  box: { cell: 3, scale: .243, base: 50 },
  boxes: { cell: 3, scale: .265, base: 55 },
  shelf: { cell: 4, scale: .375, base: 87 },
  mirror: { cell: 5, scale: .39, base: 54 },
}
export async function createRoom({ PIXI, root, size, reduced }: SceneContext): Promise<Playroom> {
  const urls = ['/kids/papercut/castle-room/tower.webp', '/kids/papercut/castle-room/furniture.webp', friendArt('squirrel')]
  await PIXI.Assets.load(urls)
  const [bg, atlas, squirrel] = urls.map(url => PIXI.Assets.get<Texture>(url))
  const world = new PIXI.Container()
  root.addChild(world)
  world.addChild(new PIXI.Sprite(bg))
  const resize = (w: number, h: number) => world.scale.set(w / 1536, h / 1024)
  resize(size().w, size().h)
  const clock = new Tweens(reduced)
  const textures = Array.from({ length: 6 }, (_, i) => new PIXI.Texture({ source: atlas.source,
    frame: new PIXI.Rectangle(i % 3 * 512, Math.floor(i / 3) * 512, 512, 512) }))
  function shade(parent: Container, x: number, y: number, width: number, height: number) {
    const g = new PIXI.Graphics()
    for (let i = 0; i < 10; i++) {
      g.ellipse(x, y, width * (1 - i * .055), height * (1 - i * .08)).fill({ color: 0x562709, alpha: .055 })
    }
    parent.addChild(g)
    return g
  }
  function prop(parent: Container, cell: number, x: number, y: number, scale: number) {
    const s = new PIXI.Sprite(textures[cell])
    s.anchor.set(.5, cell === 3 ? .51 : cell === 5 ? .55 : .5)
    s.position.set(x, y)
    s.scale.set(scale)
    parent.addChild(s)
    return s
  }

  // 가구를 한 번만 만든다. 아래 작은 보기와 위 무대의 깊이 순서도 같다.
  function model(f: Furniture) {
    const view = new PIXI.Container()
    const { cell, scale, base } = materials[f]
    const set = new PIXI.Container()
    view.addChild(set)
    if (f === 'box' || f === 'boxes') {
      const k = f === 'boxes' ? .58 : 1
      for (const x of f === 'boxes' ? [-207, 207] : [0]) {
        shade(set, x, 0, 247 * k, 24 * k)
        prop(set, 0, x, -195 * k, k)
      }
    } else if (f === 'mirror') {
      shade(set, 0, -1, 124, 20)
      prop(set, 2, 0, -185, .79)
    } else {
      const shadow = prop(set, 1, 9, -191, 1.15)
      shadow.tint = 0x5d2e16
      shadow.alpha = .28
      prop(set, 1, 0, -210, 1.15)
    }
    const contact = shade(view, 0, 0, base * 1.1, 10)
    const item = prop(view, cell, 0, 0, scale)
    function move(x: number, y: number, depth = 1, angle = 0) {
      item.position.set(x, y)
      item.scale.set(scale * depth)
      item.rotation = angle
      contact.position.set(x, y + base * depth - 1)
      contact.scale.set(depth)
    }
    function layer(p?: Relation) {
      view.setChildIndex(set, p === 'behind' ? 2 : 0)
      if (p !== 'behind') view.setChildIndex(contact, 1)
      contact.visible = !!p
    }
    function settle(p: Relation, left = false) {
      const point = target(f, p)
      layer(p)
      move(left ? -point.x : point.x, point.y, p === 'behind' ? .85 : 1)
    }
    return { view, item, move, layer, settle }
  }
  shade(world, origin.x, 655, 137, 22)
  const helper = friendRig(PIXI, 'squirrel', squirrel, 317)
  helper.view.position.set(origin.x, 655)
  world.addChild(helper.view)
  const furniture = new PIXI.Container()
  const previews = new PIXI.Container()
  world.addChild(furniture, previews)
  const spot = new PIXI.Graphics().circle(0, 0, 64).fill({ color: 0xffefb5, alpha: .32 })
    .stroke({ width: 6, color: 0xfff8da }).circle(0, 0, 71).stroke({ width: 3, color: 0x704519 })
  world.addChild(spot)
  let main: ReturnType<typeof model>
  let layout: Layout
  let moving = false
  let holding = true
  let time = 0
  const start = { x: origin.x - stage.x, y: origin.y - stage.y }
  function prepare(input?: Layout) {
    clock.clear()
    spot.visible = false
    holding = true
    moving = false
    previews.visible = true
    for (const parent of [furniture, previews]) {
      for (const child of parent.removeChildren()) child.destroy({ children: true })
    }
    layout = input ?? { furniture: 'box', choices: [], hint: null }
    const f = layout.furniture
    main = model(f)
    main.view.position.set(stage.x, stage.y)
    furniture.addChild(main.view)
    main.layer()
    main.move(start.x, start.y, f === 'shelf' ? .94 : 1.18)
    helper.pose(time, { still: reduced })
    if (!input) {
      if (!reduced) {
        // 공이 상자 위에서 굴러 내려온다. 방을 고르면 바로 건너뛴다.
        const catchBall = (t: number) => {
          const u = EASE.inOut(t)
          const drop = Math.max(0, (u - .43) / .57)
          main.move(start.x * u, -370 + (start.y + 370) * drop * drop, 1 + .18 * u, -u * 7)
        }
        catchBall(0)
        void clock.run(3.1, catchBall, EASE.linear)
      }
      const a = model('box'), b = model('mirror')
      a.settle('in')
      b.settle('beside')
      a.view.scale.set(.51)
      b.view.scale.set(.48)
      a.view.position.set(370, 960)
      b.view.position.set(923, 960)
      previews.addChild(a.view, b.view)
      return
    }
    layout.choices.forEach((p, i) => {
      const mini = model(f)
      const center = tray(layout.choices.length, i)
      const scale = f === 'boxes' ? .595 : f === 'mirror' ? .643 : .575
      mini.settle(p)
      mini.view.scale.set(scale)
      mini.view.position.set(center.x - (f === 'mirror' ? 54 : 0), f === 'boxes' ? 962 : 996)
      previews.addChild(mini.view)
    })
  }
  prepare()
  return {
    urls, resize, prepare,
    drag(pt) {
      if (moving) return
      const i = pt ? hit(layout, pt) : -1
      const p = layout.choices[i]
      spot.visible = !!p && !!pt && pt.y < 725
      if (p) {
        const t = target(layout.furniture, p)
        spot.position.set(stage.x + (pt && pt.x < stage.x ? -t.x : t.x), stage.y + t.y)
      }
      if (!reduced) {
        const pos = pt ?? origin
        main.move(pos.x - stage.x, pos.y - stage.y, pt ? 1.06 : layout.furniture === 'shelf' ? .94 : 1.18)
      }
    },
    async place(i, left) {
      moving = true
      spot.visible = false
      previews.visible = false
      const f = layout.furniture, p = layout.choices[i], end = { ...target(f, p) }
      if (left) end.x *= -1
      const { x, y } = main.item
      const fromScale = main.item.scale.x / materials[f].scale
      const distance = Math.hypot(end.x - x, end.y - y)
      const ball = f === 'box' || f === 'boxes'
      if (!reduced) {
        await clock.run(Math.min(1.2, .22 + distance / 680), t => {
          const k = EASE.inOut(t)
          const lift = Math.min(distance * .23, 126) * 4 * k * (1 - k)
          // 물건을 가구 옆으로 옮긴 뒤에만 가구가 앞을 가린다.
          const around = p === 'behind' && distance > 105
          const side = end.x + (left ? -1 : 1) * (f === 'mirror' ? 121 : 91)
          const horizontal = !around ? x + (end.x - x) * k : t < .72
            ? x + (side - x) * EASE.inOut(t / .72)
            : side + (end.x - side) * EASE.inOut((t - .72) / .28)
          if (p === 'behind' && t >= (around ? .72 : .2)) main.layer(p)
          const depth = p === 'behind' ? .85 : 1
          main.move(horizontal, y + (end.y - y) * k - (p === 'under' && ball ? 0 : lift),
            fromScale + (depth - fromScale) * k, ball ? (end.x - x) / 55 * k : 0)
        }, EASE.linear)
        if (ball && p !== 'behind') {
          const angle = main.item.rotation
          await clock.run(.29, k => {
            const bounce = p === 'under' ? 2 : p === 'in' ? 7 : 14
            main.move(end.x, end.y - 4 * bounce * k * (1 - k), 1, angle)
          }, EASE.linear)
        }
      }
      const angle = main.item.rotation
      main.settle(p, left)
      main.item.rotation = angle
      holding = false
      moving = false
    },
    tick(dt) {
      time += dt
      clock.advance(dt)
      previews.visible = holding && !moving
      if (!reduced) {
        const nod = moving ? Math.sin(Math.PI * (time % 1)) * .42 : 0
        helper.pose(time, { look: .65, nod })
      }
    },
    destroy() { clock.clear(); for (const texture of textures) texture.destroy(false) },
  }
}
