// apps/web/src/components/kids/papercut/motion/market-scale/scene.ts
import type { Container, Texture } from 'pixi.js'
import type { SceneContext, SceneHandle } from '../PixiStage'
import { EASE, Tweens } from '../castle/tweens'
import { friendArt, friendRig } from '../rig/friend-rig'
import { sheetArt, sheetBuddy } from '../rig/sheet-buddy'
import { growthNow } from '../grow/growth'
import { animeNow } from '../world/anime'
import { metFriends } from '../world/anime-home'
import { initial, type Layout, type Produce } from './round'

export type Point = { x: number; y: number }
export type Stall = SceneHandle & {
  prepare: (layout?: Layout) => void
  drag: (i: number, pos: Point | null) => void
  weigh: (i: number, happy: boolean) => Promise<void>
}

const cx = 844
export const trayX = (size: number, index: number) =>
  768 + (index - (size - 1) / 2) * (size === 3 ? 490 : 666)
export const onScale = (p: Point) => Math.abs(p.x - cx) <= 266 && p.y >= 285 && p.y < 746

export async function createStall({ PIXI, root, size, reduced }: SceneContext): Promise<Stall> {
  // 새 주인공이면 저울 곁에 만난 친구가 선다(아직 없으면 첫 친구)
  const guest = animeNow() ? metFriends(growthNow().levelsDone, 1)[0] ?? sheetArt('pip') : null
  const urls = ['/kids/papercut/market-scale/bg.webp', '/kids/papercut/market-scale/parts.webp', guest ? guest.sheet : friendArt('squirrel')]
  await PIXI.Assets.load(urls)
  const [bg, sheet, squirrel] = urls.map(url => PIXI.Assets.get<Texture>(url))
  const world = new PIXI.Container()
  root.addChild(world)
  world.addChild(new PIXI.Sprite(bg))
  const resize = (w: number, h: number) => world.scale.set(w / 1536, h / 1024)
  resize(size().w, size().h)
  const clock = new Tweens(reduced)
  const piece = (x: number, y: number, w: number, h: number) =>
    new PIXI.Texture({ source: sheet.source, frame: new PIXI.Rectangle(x, y, w, h) })
  const art = {
    scale: piece(18, 30, 615, 440), basket: piece(636, 162, 873, 294),
    pear: piece(104, 580, 352, 433), strawberry: piece(582, 583, 350, 430),
    bean: piece(1048, 690, 400, 306),
  }
  function shadow(parent: Container, x: number, y: number, width: number, height: number) {
    const shade = new PIXI.Graphics()
    for (let i = 0; i < 9; i++) {
      shade.ellipse(x, y, width * (1 - i * .06), height * (1 - i * .075)).fill({ color: 0x53230d, alpha: .06 })
    }
    parent.addChild(shade)
    return shade
  }
  function prop(parent: Container, texture: Texture, x: number, y: number, width: number) {
    const sprite = new PIXI.Sprite(texture)
    sprite.anchor.set(.5)
    sprite.position.set(x, y)
    sprite.scale.set(width / texture.width)
    parent.addChild(sprite)
    return sprite
  }
  const buddy = guest ? sheetBuddy(PIXI, guest, squirrel, 330, reduced) : null, old = buddy ? null : friendRig(PIXI, 'squirrel', squirrel, 365); buddy?.toward(1)
  const friend = { view: (buddy ?? old!).view, pose(now: number, o: { still?: boolean; look?: number; nod?: number; joy?: number; /** 기쁨이 얼마나 갔나(0 → 1) */ joyAt?: number }, dt = 0) { if (old) { old.pose(now, o); return } if (o.joy) buddy!.act('joy', o.joyAt ?? 0); else buddy!.act('rest', 0); buddy!.look(o.nod ? 8 * o.nod : 5, 0); buddy!.tick(dt) } }
  shadow(world, 399, 710, 165, 26)
  friend.view.position.set(396, 703)
  world.addChild(friend.view)
  shadow(world, cx + 8, 721, 251, 30)
  prop(world, art.scale, cx, 576, 438)
  const needle = new PIXI.Graphics()
    .poly([0, -86, 7, 0, 4, 22, -4, 22, -7, 0]).fill(0xb82b24)
    .circle(0, 0, 13).fill(0x81311e).circle(0, -2, 11).fill(0xf5b143)
    .circle(-2, -4, 6).fill(0xffdf90)
  needle.position.set(cx + 2, 595)
  world.addChild(needle)
  const goods = new PIXI.Container(), trays = new PIXI.Container()
  const ring = new PIXI.Graphics().ellipse(cx, 446, 224, 33).stroke({ color: 0xfff1aa, width: 7 })
  world.addChild(ring, goods, trays)
  let layout: Layout, time = 0, joy = 0, joyAt = 0, nod = 0
  function dial(kind: Produce, n: number) {
    needle.rotation = -1.72 + n * (kind === 'bean' ? .235 : .715)
  }
  function rack(parent: Container) {
    // 접은 종이를 단마다 받쳐 콩을 세울 때도 다섯 개씩 따로 읽히게 한다.
    const g = new PIXI.Graphics()
    g.roundRect(-166, -142, 332, 147, 41).fill(0x7d451c)
      .roundRect(-166, -145, 332, 147, 41).fill(0xe6a640)
      .roundRect(-162, -144, 324, 141, 39).fill(0xffe6a5)
      .roundRect(-157, -140, 314, 137, 36).fill(0xc88e40)
      .roundRect(-157, -137, 314, 134, 36).fill(0xffefc5)
    for (const [i, w] of [159, 161, 118].entries()) {
      const y = -i * 44 - 3
      g.roundRect(-w, y + 1, w * 2, 8, 4).fill(0x864319)
        .roundRect(-w, y - 1, w * 2, 7, 3).fill(0xd9922a)
        .roundRect(-w, y - 2, w * 2, 4, 2).fill(0xffce68)
        .roundRect(-w + 3, y - 2, w * 2 - 6, 2, 1).fill(0xffedac)
    }
    parent.addChild(g)
    return g
  }
  const support = rack(world)
  support.position.set(cx, 446)
  world.setChildIndex(support, world.getChildIndex(goods))
  // 열 개를 항상 다섯 개씩 두 줄로 두고 마지막 줄만 바꾼다.
  function coordinates(kind: Produce, n: number, i: number) {
    if (kind === 'bean') {
      const row = Math.floor(i / 5), col = i % 5
      return { x: (col - (row === 2 ? (n - 11) / 2 : 2)) * 61, y: -row * 44 - 4, width: 56 }
    }
    return { x: (i - (n - 1) / 2) * 97, y: 0, width: 95 }
  }
  function item(parent: Container, kind: Produce, i: number, n: number) {
    const { x, y, width } = coordinates(kind, n, i)
    const view = new PIXI.Container()
    view.position.set(x, y)
    parent.addChild(view)
    const shade = shadow(view, 0, 0, width * .52, width * .105)
    const sprite = prop(view, art[kind], kind === 'pear' ? 5 : 0, 0, width)
    sprite.anchor.y = .965
    sprite.rotation = kind === 'bean' ? 0 : (i % 2 ? .055 : -.055)
    return { view, shade, sprite }
  }
  goods.position.set(cx, 446)
  function basket(kind: Produce, n: number, x: number, y: number) {
    const tray = new PIXI.Container()
    trays.addChild(tray)
    tray.position.set(x, y)
    shadow(tray, 4, 56, 223, 30)
    prop(tray, art.basket, 0, 0, 462)
    const food = new PIXI.Container()
    tray.addChild(food)
    food.position.y = kind === 'bean' ? 15 : 1
    food.scale.set(kind === 'bean' ? .92 : .94)
    if (kind === 'bean') rack(food)
    for (let i = 0; i < n; i++) item(food, kind, i, n)
    return tray
  }
  function prepare(input?: Layout) {
    clock.clear()
    for (const group of [goods, trays]) {
      for (const child of group.removeChildren()) child.destroy({ children: true })
    }
    ring.visible = false
    trays.visible = true
    trays.alpha = 1
    joy = nod = 0
    layout = input ?? { kind: 'pear', choices: [], hint: null }
    const kind = layout.kind, n = initial(kind)
    support.visible = kind === 'bean'
    const stack = Array.from({ length: n }, (_, i) => item(goods, kind, i, n))
    dial(kind, n)
    friend.pose(time, { still: reduced })
    if (input) {
      input.choices.forEach((count, i) => basket(kind, count, trayX(input.choices.length, i), 899))
    } else {
      basket('strawberry', 3, trayX(2, 0), 855)
      basket('bean', 12, trayX(2, 1), 855)
      if (!reduced) {
        const arrive = (t: number) => {
          let load = 0
          stack.forEach(({ sprite, shade }, i) => {
            const k = Math.min(1, Math.max(0, t * 2.8 - i * .86))
            sprite.visible = k > 0
            sprite.y = -155 * (1 - EASE.bounce(k))
            sprite.x = 5 + 388 * (1 - EASE.out(k))
            sprite.rotation = (k - 1) * 1.55
            shade.alpha = k
            load += EASE.out(Math.max(0, k * 2 - 1))
          })
          dial(kind, load)
        }
        arrive(0)
        void clock.run(3.1, arrive, EASE.linear)
      }
    }
  }
  prepare()
  return {
    urls, prepare, resize,
    drag(i, pos) {
      const tray = trays.children[i]
      if (!tray) return
      ring.visible = !!pos && onScale(pos)
      if (reduced) return
      tray.position.set(pos?.x ?? trayX(layout.choices.length, i), pos?.y ?? 899)
      tray.scale.set(pos ? .76 : 1)
    },
    async weigh(i, happy) {
      ring.visible = false
      const { kind, choices } = layout, from = initial(kind), to = choices[i]
      const source = trays.children[i]
      const startX = source.x - cx, startY = Math.max(136, source.y - goods.y - 45)
      const delta = to - from
      const pieces = Array.from({ length: Math.max(from, to) }, (_, j) => {
        const view = goods.children[j] ?? item(goods, kind, j, to).view
        const before = coordinates(kind, from, j), after = coordinates(kind, to, j)
        const travelling = j >= Math.min(to, from)
        return { view, before, after, travelling }
      })
      function settle(t: number) {
        const u = EASE.inOut(Math.min(1, t * 1.6))
        trays.alpha = 1 - Math.min(1, t * 3.7)
        pieces.forEach(({ view, before, after, travelling }, j) => {
          if (travelling) {
            const delay = Math.max(0, j - from) * .105
            const v = Math.min(1, Math.max(0, (t - delay) / .74))
            const k = delta > 0 ? EASE.inOut(v) : 1 - EASE.inOut(v)
            const fixed = delta > 0 ? after : before
            view.position.set(startX + (fixed.x - startX) * k,
              startY + (fixed.y - startY) * k - 4 * k * (1 - k) * 164)
            view.alpha = Math.min(1, k * 5)
            view.rotation = (1 - k) * (startX < 0 ? -.66 : .66)
            view.children[0].alpha = k ** 8
          } else view.x = before.x + (after.x - before.x) * u
        })
        const load = EASE.inOut(Math.min(1, Math.max(0, (t - (delta > 0 ? .5 : 0)) * 2.3)))
        dial(kind, from + delta * load)
        nod = Math.sin(t * Math.PI) * .8
      }
      if (!reduced) await clock.run(1.12, settle, EASE.linear)
      settle(1)
      trays.alpha = 1
      trays.visible = false
      if (!reduced && happy) await clock.run(guest ? 1.2 : .86, t => { joy = Math.sin(t * Math.PI); joyAt = t }, EASE.linear)
    },
    tick(dt) {
      time += dt
      clock.advance(dt)
      if (!reduced) friend.pose(time, { look: .6, nod, joy, joyAt }, dt)
    },
    destroy() { clock.clear(); for (const texture of Object.values(art)) texture.destroy(false) },
  }
}
