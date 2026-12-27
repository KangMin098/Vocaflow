// apps/web/src/components/kids/papercut/motion/sentence-train/scene.ts
import type { Texture } from 'pixi.js'
import { cutFrames, makeKit } from '../castle/parts'
import { Tweens } from '../castle/tweens'
import type { SceneContext, SceneHandle } from '../PixiStage'
import { friendArt, friendRig } from '../rig/friend-rig'
import { makeStageKit } from '../stage/kit'
import { SYMBOLS } from '../symbol/plan'
import { carriage, parcel, clamp } from './motion'
import type { PracticeRound } from './round'

export type Board = {
  current: () => ReturnType<PracticeRound['view']>
  label: (index: number, x: number, y: number) => void
  settled: () => void
}
export type Builder = (ctx: SceneContext, board: Board) => Promise<SceneHandle>
const base = '/kids/papercut/'
export async function workshop(ctx: SceneContext, backdrop: string, extras: string[]) {
  const { PIXI, root } = ctx
  const urls = [base + backdrop, base + 'stage/stage-atlas.webp', base + 'stage/paper.webp', ...extras].map(url => (window as Window & { workshopArt?: Record<string, string> }).workshopArt?.[url] ?? url)
  await PIXI.Assets.load(urls)
  const tex = (index: number) => PIXI.Assets.get<Texture>(urls[index])
  const world = new PIXI.Container()
  root.addChild(world)
  const bg = new PIXI.Sprite(tex(0))
  bg.anchor.set(0.5)
  bg.position.set(640, 400)
  bg.scale.set(Math.max(1280 / bg.width, 800 / bg.height))
  world.addChild(bg)
  const resize = (w: number, h: number) => world.scale.set(w / 1280, h / 800)
  const { w, h } = ctx.size()
  resize(w, h)
  const paper = tex(2)
  paper.source.addressMode = 'repeat'
  return { urls, tex, world, resize, kit: makeStageKit(PIXI, tex(1)), paper, bg }
}

export const station: Builder = async (ctx, board) => {
  const { PIXI, reduced } = ctx
  const { world, urls, resize, tex, kit, paper, bg } = await workshop(ctx, 'castle/castle-bg.webp',
    [friendArt('penguin'), base + 'castle/castle-atlas.webp', base + 'symbol/station-atlas.webp'])
  bg.tint = 0xffd3ac
  const conductor = friendRig(PIXI, 'penguin', tex(3), 202)
  const chest = makeKit(PIXI, cutFrames(PIXI, tex(4)), new Tweens(reduced))
  const body = chest.sprite('boxBody'), lid = chest.sprite('boxLid')
  body.tint = lid.tint = 0xe48b44
  const opening = new PIXI.Graphics()
    .roundRect(-56,-15,112,29,7).fill(0xa74e2d)
    .roundRect(-50,-10,100,22,6).fill(0x542b2c)
  opening.position.set(793,251)
  const ball = kit.sprite('ball')
  ball.scale.set(0.23 * kit.unit)
  const bank = new PIXI.Graphics()
  for (const [y, color] of [[323, 0xcc984d], [398, 0xb5703a], [490, 0x834635], [535, 0x653d37]]) {
    bank.rect(0, y, 1280, 800 - y).fill({ texture: paper, color, textureSpace: 'global' })
  }
  world.addChild(bank)
  // Station, signal and tunnel are scenery only. No colour changes on a partial answer.
  SYMBOLS[5].pieces.forEach((p, i) => {
    if (i < 6 || (i >= 12 && i < 18)) return
    const cut = new PIXI.Sprite(new PIXI.Texture({ source: tex(5).source,
      frame: new PIXI.Rectangle(p.x, p.y, p.w, p.h) }))
    cut.anchor.set(0.5)
    const scale = i < 12 ? 0.53 : i < 24 ? 0.81 : 0.98
    cut.scale.set(scale)
    cut.position.set((i < 12 ? 255 : i < 24 ? 184 : 781) + p.cx * scale, 367 + p.cy * scale)
    world.addChild(cut)
  })
  const timber = new PIXI.Graphics()
  for (const y of [547, 591, 745, 789]) {
    timber.rect(0, y, 1280, 7).fill(0x482d32).rect(0,y+7,1280,3).fill(0x996344)
    for (let x = 24; x < 1280; x += 112) {
      timber.circle(x, y+24, 6).fill(0x482d32).circle(x-1, y+22, 4).fill(0xc89156)
    }
  }
  world.addChild(timber)
  const sling = new PIXI.Graphics()
  world.addChild(sling)
  for (const x of [10, 298, 1030, 1270]) {
    const bush = kit.sprite(x < 200 || x > 1150 ? 'bushA' : 'bushB', 0.5, 1)
    bush.tint = 0xf3c594
    bush.scale.set(kit.unit * 0.62); bush.position.set(x, 361)
    world.addChild(bush)
  }
  conductor.view.position.set(440, 341)
  world.addChild(new PIXI.Graphics().ellipse(445, 338, 92, 13).ellipse(794, 333, 83, 11)
    .fill({ color: 0x442232, alpha: 0.34 }), conductor.view, opening, ball, body, lid)
  for (let x = 0; x < 1280; x += 160) {
    const rail = kit.sprite('rail', 0, 0)
    rail.position.set(x, 493)
    world.addChild(rail)
  }
  const cars = [0, 1, 2, 3].map(i => {
    const group = new PIXI.Container()
    const engine = i === 3
    const skin = kit.sprite(engine ? 'engine' : 'car', 0.5, 1)
    skin.y = engine ? -18 : -24
    if (!engine) skin.tint = 0xffcc77
    const spring = new PIXI.Graphics().roundRect(-24, -8, 48, 16, 4).fill(0x563d36)
      .rect(-16, -6, 32, 4).fill(0xdca557)
    spring.position.set(engine ? -150 : -96, -48)
    const pin = new PIXI.Graphics().roundRect(-6, -12, 12, 24, 3).fill(0xfce0a3)
    spring.addChild(pin)
    group.addChild(new PIXI.Graphics().ellipse(4, 1, engine ? 147 : 91, 8).fill({ color: 0x371e26, alpha: 0.5 }), spring, skin)
    const wheels = (engine ? [-92, 0, 84] : [-48, 48]).map(x => {
      const wheel = kit.sprite('wheel')
      wheel.position.set(x, -27)
      group.addChild(wheel)
      return wheel
    })
    world.addChild(group)
    return { group, wheels, spring, pin }
  })
  let n = 0, age = 0, notified = false
  return { urls, resize, tick(dt, now) {
    const { picked, result } = board.current()
    if (n !== picked.length) { n = picked.length; age = 0; notified = false }
    age += dt
    const done = !!result?.right
    const valid = picked[0] === 'the ball' && picked[2] === 'the box'
    const show = valid && (reduced || age >= 0.42)
    const pose = parcel(picked[1], age - 0.42, reduced)
    ball.visible = show
    ball.position.set(pose.x, pose.y)
    ball.rotation = reduced ? 0 : (pose.x - 793) / 35
    body.position.set(793, 335 - (show ? pose.lift : 0))
    sling.clear()
    if (show && pose.lift) {
      for (const x of [738,848]) {
        sling.moveTo(x, 0).lineTo(x, body.y).stroke({ color: 0x643935, width: 6 })
        sling.moveTo(x-1, 0).lineTo(x-1, body.y).stroke({ color: 0xf7cd89, width: 2 })
      }
      sling.roundRect(727,body.y-4,132,10,4).fill(0x614036)
    }
    opening.visible = show && pose.open > 0
    const angle = show ? pose.open * 1.68 : 0
    lid.rotation = angle
    lid.position.set(851 - 58 * Math.cos(angle), body.y - 74 - 58 * Math.sin(angle))
    conductor.pose(now, { still: reduced, look: n ? 1 : 0, nod: reduced ? 0 : Math.sin(Math.PI * clamp(age / 0.5)),
      joy: done && (reduced || age > 0.5) ? 0.85 : 0 })
    cars.forEach(({ group, wheels, spring, pin }, i) => {
      const engine = i === 3
      group.visible = engine || i < n
      const state = carriage(i, engine || i < n - 1 ? (done ? Math.max(age, 0.43) : 0.43) : age, done, reduced)
      group.position.set(state.x + (engine ? 58 : 0), state.y)
      wheels.forEach(w => { w.rotation = state.rotation })
      spring.visible = engine ? n === 3 : i > 0
      spring.scale.x = 1 - 0.42 * state.compression
      pin.visible = state.locked
      if (!engine) board.label(i, group.x, group.y - 93)
    })
    if (!notified && n && (reduced || age >= (done ? 2.3 : result ? 1.05 : 0.43))) {
      notified = true
      board.settled()
    }
  } }
}
