// apps/web/src/components/kids/papercut/motion/crane/crane-scene.ts
import type { Container, Texture } from 'pixi.js'
import type { SceneContext, SceneHandle } from '../PixiStage'
import { makeBodyKit } from '../body/parts'
import { follow, listening } from './expression'
import { EASE, Tweens } from '../castle/tweens'
import { approach, bay, bench, between, boatScale, boatX, cargo, deck, flight, height, release, rest, rigging, slots, stow, width } from './cargo'
import { departureAt, departures, type Departure } from './departure'
import { harborBoat } from './harbor-boat'
import { harborArt } from './harbor-art'
import { hauled, hookContact } from './haul'
import { orderStep, Pickup } from './pickup'
import { harborPip } from './harbor-pip'
import type { Destination } from './round'
import type { Word } from './orders'

export type Crane = SceneHandle & {
  reset: () => void
  offer: (words: Word[], escort?: boolean) => void
  drawStill: () => void
  waitForChoice: () => void
  haul: (slot: number, progress: number) => void
  pick: (slot: number, destination: Destination | null, dragged?: boolean) => Promise<void>
  highlight: (i: Destination, paired?: number) => void
  deliver: (use?: Departure, instant?: boolean) => Promise<void>
  readyBoat: (words: Word[]) => void
}

export async function buildCrane(ctx: SceneContext, preview = false): Promise<Crane> {
  const { PIXI, root, reduced } = ctx
  const urls = ['stage', 'loads', 'parts', 'jib'].map(path => '/kids/papercut/crane/harbor/' + path + '.webp')
  urls.push('/kids/papercut/body/body-atlas.webp')
  if (preview) urls.push('/kids/papercut/island2-level-map.webp')
  await PIXI.Assets.load(urls)
  const sheets = urls.map(u => PIXI.Assets.get<Texture>(u))
  const art = harborArt(PIXI, sheets)
  const time = new Tweens(reduced)
  let orderMotion = false
  const world = new PIXI.Container()
  root.addChild(world)
  const bg = new PIXI.Sprite(sheets[0])
  world.addChild(bg)
  let lowerSea = false
  let layoutBoats: (() => void) | undefined
  function resize(w: number, h: number) {
    // 세로 전용 캔버스는 위아래로 반 장씩 넓다. 배경과 그림판 원점은 고정한다.
    lowerSea = h > w
    world.scale.set(w / width, h / height / (lowerSea ? 2 : 1))
    world.y = lowerSea ? h / 4 : 0
    layoutBoats?.()
  }
  const { w, h } = ctx.size()
  resize(w, h)

  function shadow(layer: Container, x: number, y: number, radius: number, color = 0x7f3518) {
    const g = new PIXI.Graphics()
    for (let i = 0; i < 12; i++) {
      const spread = 1.26 - i * .054
      g.ellipse(0, 0, radius * spread, radius * spread * .235).fill({ color, alpha: .048 })
    }
    g.position.set(x, y)
    layer.addChild(g)
    return g
  }

  const ferry = harborBoat(PIXI, art)
  const { view: boat, hold } = ferry
  world.addChild(boat)
  boat.position.set(boatX, deck)
  // 전경 말뚝이 출항하는 배보다 앞에 놓인다.
  const foreground = new PIXI.Sprite(sheets[0])
  const coast = new PIXI.Graphics().rect(0, 420, width, height - 420).fill(0xffffff)
  world.addChild(foreground, coast)
  foreground.mask = coast

  shadow(world, 339, 757, 137)
  shadow(world, 247, 757, 52)
  shadow(world, 438, 793, 98)
  const pose = harborPip(PIXI, art, world, makeBodyKit(PIXI, sheets[4]))
  let waiting: number | undefined
  const choices = new PIXI.Container()
  world.addChild(choices)
  const clear = (layer: Container) => layer.removeChildren().forEach(s => s.destroy({ children: true }))

  const arm = new PIXI.Container()
  arm.position.set(1155, 308)
  const jib = art('jib', 1245 / 1392, 742 / 920)
  jib.rotation = -Math.atan2(578, 1022)
  arm.addChild(jib)
  function cord(parent: Container, thickness: number) {
    const line = new PIXI.TilingSprite({ texture: art('line').texture, width: thickness, height: 10 })
    line.anchor.set(.5, 0)
    line.tileScale.set(thickness / 48)
    parent.addChild(line)
    return (x: number, y: number, tx: number, ty: number) => {
      line.position.set(x, y)
      line.height = Math.hypot(tx - x, ty - y)
      line.rotation = Math.atan2(y - ty, x - tx) + Math.PI / 2
      line.tilePosition.y = line.height
    }
  }
  const brace = cord(world, 15)
  world.addChild(arm)
  const rope = cord(world, 23)
  const hook = art('hook', .435, .807)
  world.addChild(hook)
  function line(x: number, y: number, scale = 1) {
    const { topX, topY, ropeEnd, hookScale } = rigging(x, y, scale)
    const dx = arm.x - topX, dy = arm.y - topY
    arm.rotation = Math.atan2(dy, dx)
    arm.scale.set(Math.hypot(dx, dy) / Math.hypot(1022, 578), .384)
    brace(topX + 4, topY - 7, 1231, 253)
    rope(topX - 10, topY + 27, topX - 10, ropeEnd)
    hook.scale.set(.46 * hookScale)
    hook.position.set(x, y)
  }

  function parcel(word: Word, i: number) {
    const { offsets, size, art: name, grip, width: span } = cargo(word)
    const x = slots[i]
    const shade = shadow(choices, x + 74, bench + 16, span * .64)
    const contact = shadow(choices, x + 6, bench - 2, span * .54)
    contact.scale.y = .51
    const item = new PIXI.Container()
    choices.addChild(item)
    item.position.set(x, bench - grip)
    const straps = offsets.filter(Boolean).map(offset => ({ offset, draw: cord(item, 11) }))
    // 손잡이에 매인 두 끝은 고정하고 가운데 고리만 상자 사이로 내려놓는다.
    const slacken = (k: number) => {
      const handleY = grip - 405 * size
      for (const strap of straps) strap.draw(0, (handleY + 48) * k, strap.offset, handleY)
    }
    slacken(0)
    for (const offset of offsets) {
      const box = art(name, .5, .966)
      box.position.set(offset, grip)
      box.scale.set(size)
      item.addChild(box)
    }
    return { item, shade, contact, word, x, grip, slacken }
  }
  let pieces: ReturnType<typeof parcel>[] = []
  const berth = { x: -212, y: -121, scale: .38 }
  const modelScale = .75
  let models: (ReturnType<typeof harborBoat> & { progress: number })[] = []
  let companion: ReturnType<typeof harborBoat> | undefined
  function offer(words: Word[], escort = false) {
    clear(choices)
    pieces = words.map(parcel)
    layoutBoats = undefined
    models = escort ? pieces.map(({ item, shade, contact, x, grip, slacken }) => {
      const model = harborBoat(PIXI, art)
      choices.addChild(model.view)
      model.hold.addChild(item)
      slacken(1)
      item.scale.set(.83)
      item.position.set(0, -stow - grip * item.scale.y)
      // 모형의 그림자 폭도 짐 크기와 무관하게 한다.
      shade.width = 404
      shade.height = 78
      shade.position.set(x + 34, bench + 4)
      contact.width = 339
      contact.height = 39
      contact.y = bench - 4
      return { ...model, progress: 0 }
    }) : []
    if (escort) {
      layoutBoats = () => models.forEach((model, slot) => moveBoat(slot, model.progress))
      layoutBoats()
    }
    waiting = undefined
    pose(0, listening())
    if (escort) line(997, 369)
    else line(rest.x, rest.y)
  }

  const marker = new PIXI.Graphics()
  marker.moveTo(-17,-15).lineTo(0, 5).lineTo(17,-15).stroke({ width: 12, color: 0x884325, cap: 'round', join: 'round' })
    .moveTo(-17,-19).lineTo(0, 1).lineTo(17,-19).stroke({ width: 10, color: 0xffdb71, cap: 'round', join: 'round' })
  const match = new PIXI.Graphics(marker.context)
  world.addChild(marker, match)
  function highlight(i: Destination, paired = -1) {
    marker.visible = i !== -1
    match.visible = i === 'escort' && paired >= 0
    if (match.visible) {
      const box = hold.children[paired]
      match.position.set(boat.x + box.x, boat.y + box.y - 14)
    }
    if (i === -1) return
    if (i === 'escort') {
      const model = companion!
      marker.position.set(boat.x + berth.x, boat.y + berth.y + model.hold.children[0].y * berth.scale - 14)
      pose(0, follow(marker, 0, 1), 1)
      return
    }
    const box = hold.children[i]
    marker.position.set(boat.x + box.x, boat.y + box.y - 14)
    // 먼저 해당 짐을 바라본 뒤 녹음을 듣는 동안 자세를 유지한다.
    pose(0, follow({ x: boat.x + box.x, y: boat.y + box.y / 2 }, 0, 1), 1)
  }

  function moveBoat(slot: number, progress: number) {
    const model = models[slot]
    const { view } = model
    const { x, shade, contact } = pieces[slot]
    const k = EASE.inOut(progress)
    model.progress = progress
    model.afloat(lowerSea)
    view.position.set(between(lowerSea ? width * (.25 + .5 * slot) : x, boat.x + berth.x, k),
      between(lowerSea ? 1402 : bench - 59, boat.y + berth.y, progress) - 76 * Math.sin(Math.PI * progress))
    view.scale.set(between(lowerSea ? 1.19 : modelScale, berth.scale, k))
    view.rotation = -.08 * Math.sin(2 * Math.PI * progress)
    shade.alpha = contact.alpha = lowerSea ? 0 : Math.max(0, 1 - 5 * progress)
  }

  function haul(slot: number, progress: number) {
    const { item, grip, word, contact, shade, x } = pieces[slot]
    waiting = progress === 0 ? 0 : undefined
    if (models[slot]) {
      moveBoat(slot, progress)
      pose(0, follow(models[slot].view, 0, 0, progress))
      return
    }
    const f = hauled(slot, hold.children.length, word, progress)
    item.position.set(f.x, f.y)
    item.scale.set(f.scale)
    item.rotation = f.angle
    contact.alpha = Math.max(0, 1 - 8 * f.k)
    shade.x = x + 74 + 71 * f.k
    shade.scale.set(1 - .33 * f.k)
    shade.alpha = 1 - f.k
    line(between(rest.x, f.x, f.catchUp), between(rest.y, f.y, f.catchUp), f.scale)
    const pull = .42 * f.catchUp + .58 * Math.sin(f.k * Math.PI * .8)
    pose(pull, follow({ x: f.x, y: f.y + grip * f.scale / 2 }, pull, 0, f.catchUp))
  }

  async function pick(slot: number, destination: Destination | null, dragged = false) {
    orderMotion = pieces.length === 2
    waiting = undefined
    if (destination === null) {
      // 누른 짐과 배를 바로 바라보며 고른 말을 듣는다. 끌어 놓았을 때만 제자리로 돌린다.
      if (dragged) await time.run(.32, k => haul(slot, 1 - k))
      waiting = undefined
      const target = models[slot]?.view ?? pieces[slot].item
      pose(0, follow(target, 0, 0))
      return
    }
    if (models.length) {
      if (!dragged) await time.run(.52, k => haul(slot, k))
      layoutBoats = undefined
      companion = models[slot]
      boat.addChildAt(companion.view, 0)
      companion.view.position.set(berth.x, berth.y)
      companion.afloat(true)
      models = []
      clear(choices)
      return
    }
    if (destination === 'escort') throw new Error('Missing escort boats')
    const { item, x, grip, word, shade, contact, slacken } = pieces[slot]
    const start = bench - grip
    const look = (pull: number, strength = 1) =>
      pose(pull, follow({ x: item.x, y: item.y + grip * item.scale.x / 2 }, pull, 0, strength))
    const track = new Pickup()
    const story = pieces.length === 1
    if (!dragged && !story) {
      // 눌러 보내기도 끌기와 같은 호를 따라 올려, 중간에 멈추지 않는다.
      track.move(.29, k => haul(slot, hookContact * k))
      track.move(.6, k => haul(slot, between(hookContact, 1, k)))
    } else if (!dragged) {
      track.move(.29, k => {
        line(between(rest.x, x, k), between(rest.y, start, k))
        look(k * .42, k)
      })
      track.move(.39, k => {
        item.y = between(start, 257, k)
        item.rotation = (slot ? -1 : 1) * Math.sin(k * Math.PI) * .044
        contact.alpha = Math.max(0, 1 - k * 6)
        shade.x = x + 74 + k * 71
        shade.alpha = 1 - k * .77
        shade.scale.set(1 - .33 * k)
        line(x, item.y)
        look(.42 + k * .58)
      })
      track.move(.53, k => {
        const f = flight(slot, destination, word, k)
        item.position.set(f.x, f.y)
        item.scale.set(f.scale)
        item.rotation = f.angle
        shade.alpha = .23 * (1 - k)
        shade.x = between(x + 145, f.x, k)
        line(f.x, f.y, f.scale)
        look(1 - .42 * k)
      })
    }
    const loaded = destination === 2 || story
    const park = loaded ? { x: 997, y: 369 } : rest
    // 바다 앞에서 배 안으로 들어갈 때에만 그리기 순서를 바꾼다.
    track.cue(() => {
      hold.addChild(item)
      item.position.set(bay(destination) - boatX, -stow - grip * boatScale - approach)
    })
    const settle = (k: number) => {
      item.y = -stow - grip * boatScale - approach * (1 - k)
      ferry.splash(k)
      boat.y = deck + 5 * Math.sin(k * Math.PI)
    }
    if (!story) {
      // 배에 닿은 자리에서 줄을 풀면 짐은 아래로, 빈 갈고리는 바로 옆으로 돌아간다.
      const hookY = deck - stow - grip * boatScale - approach
      track.move(loaded ? .43 : .23, k => {
        const drop = Math.min(1, k * (loaded ? .43 : .23) / .22)
        settle(drop)
        slacken(Math.min(1, drop * drop * 3))
        if (loaded) boat.x = boatX - 135 * k
        line(between(bay(destination), park.x, k), between(hookY, park.y, k * k), between(boatScale, 1, k))
        const pull = .58 * (1 - drop)
        pose(pull, follow({ x: boat.x + item.x, y: boat.y + item.y / 2 }, pull, k), k)
      })
      track.cue(() => clear(choices))
      await track.play(time, false)
      return
    }
    track.move(.22, k => {
      settle(k)
      line(bay(destination), boat.y + item.y, boatScale)
      pose(.58 * (1 - k), follow({ x: bay(destination), y: boat.y + item.y / 2 }, .58 * (1 - k), 0))
    })
    track.cue(() => clear(choices))
    const endX = bay(destination)
    const endY = deck - stow - grip * boatScale
    track.move(.15, k => {
      slacken(k * k)
      line(endX, endY - release * k, boatScale)
    })
    // 세 번째 짐까지 실리면 갈고리는 오른쪽으로, 배는 왼쪽으로 비켜서 셋 다 보인다.
    track.move(loaded ? .43 : .23, k => {
      if (loaded) boat.x = boatX - 135 * k
      line(between(endX, park.x, k), between(endY - release, park.y, k), between(boatScale, 1, k))
      pose(0, follow({ x: boat.x + item.x, y: boat.y + item.y / 2 }, 0, k), k)
    })
    await track.play(time, story)
  }

  const island = preview ? new PIXI.Sprite(sheets[5]) : null
  if (island) {
    island.width = width
    island.height = height
    world.addChild(island)
  }

  function reset() {
    time.clear()
    orderMotion = false
    companion?.view.destroy({ children: true })
    companion = undefined
    clear(hold)
    ferry.splash(0)
    ferry.draw(departureAt('learn', 0, { x: boatX, y: deck }))
    if (island) island.alpha = 0
    highlight(-1)
    offer(['red', 'blue'])
    pose(0, { ...listening(), mouth: 'happy' })
  }
  function readyBoat(words: Word[]) {
    reset()
    words.forEach((word, i) => {
      const { item, grip, slacken } = parcel(word, 0)
      slacken(1)
      hold.addChild(item)
      item.scale.set(boatScale)
      item.position.set((i - (words.length - 1) / 2) * 106, -stow - grip * boatScale)
    })
    clear(choices)
    boat.x = boatX - 135
    line(997, 369)
    pose(0, follow(boat, 0, 1), 1)
  }
  function deliver(use: Departure = 'learn', instant = false) {
    highlight(-1)
    layoutBoats = undefined
    clear(choices)
    const origin = { x: boat.x, y: boat.y }
    orderMotion = use === 'learn'
    const ms = departures[use].ms
    const draw = (t: number) => {
      const f = departureAt(use, t * ms, origin)
      ferry.draw(f)
      companion?.draw({ ...f, ...berth, roll: -f.roll })
      pose(0, follow(f, 0, 1, 1, f.lid), 1, f.wave)
      if (island) island.alpha = f.reveal
    }
    if (reduced || instant) { draw(1); return Promise.resolve() }
    return time.run(ms / 1000, draw, EASE.linear)
  }
  reset()
  return {
    urls, reset, offer, haul, pick, highlight, deliver, readyBoat,
    drawStill() { ctx.app.render() },
    resize(w, h) {
      resize(w, h)
      if (!ctx.app.ticker.started) ctx.app.render()
    },
    waitForChoice() { if (!reduced) waiting = 0 },
    tick(dt) {
      // 손을 움직이는 동안은 거리만 따른다. 이야기·전환은 원래 시간표를 지킨다.
      if (time.size) time.advance(orderMotion && !reduced ? orderStep(dt, ctx.app.ticker.elapsedMS) : dt)
      if (waiting === undefined) return
      const before = listening(waiting)
      waiting += dt * 1000
      const after = listening(waiting)
      if (before.lid !== after.lid) pose(0, after)
    },
    destroy() { time.clear() },
  }
}
