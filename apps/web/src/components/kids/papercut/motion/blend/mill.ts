// apps/web/src/components/kids/papercut/motion/blend/mill.ts
import type { Texture } from 'pixi.js'
import type { SceneContext, SceneHandle } from '../PixiStage'
import { coursePictures } from '../day/course-pictures'
import { EASE, Tweens } from '../castle/tweens'
import { BODY_RIG, makeBodyKit } from '../body/parts'
import { BODY_SHEET, castSheet, groupOf } from '../grow/cast'
import { leadNow } from '../grow/growth'
import { glad, moveReach, rest } from '../grow/stances'
import { pipRig } from '../rig/pip-rig'
import { axle, board, centers, insertion, inSocket, rotations, scale, slots } from './mechanism'
import { millPaper } from './paper'
import type { Piece } from './round'

export type Mill = SceneHandle & {
  show: (pair: Piece[], only?: number) => void
  lift: (i: number, x?: number, y?: number) => void
  engage: (i: number, dragged: boolean, correct: boolean) => Promise<void>
  fold: () => Promise<void>
}

export async function buildMill({ PIXI, root, reduced, size }: SceneContext, art: string[],
  progress: () => number | null): Promise<Mill> {
  const urls = ['/kids/papercut/blend/mill.webp', '/kids/papercut/blend/parts.webp',
    '/kids/papercut/prop-hornbird.webp', ...art]
  const who = leadNow(), body = [BODY_SHEET, ...(who === 'pip' ? [] : [castSheet(who)])]
  await PIXI.Assets.load([...urls, ...body])
  await document.fonts?.load('700 104px Andika', 'map')
  const [scene, pieces, hornbird] = urls.map(url => PIXI.Assets.get<Texture>(url))
  const time = new Tweens(reduced)
  const world = new PIXI.Container()
  root.addChild(world)
  world.addChild(new PIXI.Sprite(scene))
  const resize = (w: number, h: number) => world.scale.set(w / board.w, h / board.h)
  resize(size().w, size().h)
  const paper = millPaper(PIXI, pieces)
  const cells = coursePictures(PIXI, urls.slice(3))
  const picture = new PIXI.Sprite()
  picture.anchor.set(.5)
  picture.position.set(756, 245)
  const bird = new PIXI.Sprite(hornbird)
  bird.anchor.set(.5, .94)
  bird.position.set(731, 385)
  const waves = [0, 1, 2].map(j => new PIXI.Graphics()
    .arc(842, 238, 26 + j * 20, -.67, .67).stroke({ width: 10, color: 0x12635e, cap: 'round' }))
  const lilies = slots.map((x, i) => paper.lily(x, i ? 1 : -1))
  const socket = paper.socket
  const row = centers.map(x => {
    const gear = paper.wheel()
    gear.body.position.set(x, axle)
    gear.body.scale.set(scale)
    return gear
  })
  const tools = slots.map(() => paper.wheel())
  world.addChild(picture, bird, ...waves, socket, ...lilies.map(l => l.body),
    ...row.map(g => g.body), ...tools.map(g => g.body))
  // 주인공: 톱니를 함께 듣고, 낱말이 되면 기뻐한다. 그림이 뜰 때 나팔에서 같은 소리 물결이 나온다
  const TALL = 318, me = pipRig(PIXI, BODY_RIG, makeBodyKit(PIXI, PIXI.Assets.get<Texture>(BODY_SHEET)).sprite, TALL), mk = TALL / BODY_RIG.height, foot = { x: 1232, y: 918 }
  const shade = new PIXI.Graphics().ellipse(foot.x, foot.y, TALL * .24, TALL * .034).fill({ color: 0x1d4a24, alpha: .32 })
  const horn = [0, 1, 2].map(j => new PIXI.Graphics().arc(1390, 262, 176 + j * 34, 2.72, 3.5).stroke({ width: 11, color: 0xffe9a8, cap: 'round' }))
  world.addChildAt(shade, world.getChildIndex(row[0].body)); world.addChild(...horn, me.view)
  let clock = 0, joy = 0, right = false
  function hero(dt: number) {
    clock += dt
    const p = progress(), o = rest(me, clock, reduced), saying = active === 'word' && p !== null, hearing = active === 'bird' && p !== null
    joy += ((right && active === 'word' ? 1 : 0) - joy) * Math.min(1, dt * 7)
    me.turn(-.7); me.eyes((clock + .4) % 3.9 < 3.76, -8, -3)
    if (hearing) { me.front('arm-upper-l', true); me.reach('l', groupOf(who) === 3 ? 566 : 602, 806, groupOf(who) === 3 ? 1 : -1); me.openHand('l', true); me.joint('head').rotation -= .1; me.face('oh') }
    else if (joy > .02) { me.face('happy'); glad(me, joy, reduced ? 0 : Math.sin(clock * 9)) }
    else if (active === 'engage' && !reduced) { me.front('arm-upper-l', true); moveReach(me, 'l', 590, 1180, .9, 1) }
    if (saying) me.mouth(reduced || Math.sin(clock * 16) > -.2 ? 'mouthOpen' : 'mouthSmile')
    me.view.position.set(foot.x + o.x * mk, foot.y + (o.y - (reduced ? 0 : 46 * joy * Math.abs(Math.sin(clock * 5)) * (saying ? 1 : 0))) * mk); me.view.scale.set(mk)
    horn.forEach((w, i) => { w.visible = saying; w.alpha = reduced ? .8 : .2 + .8 * Math.sin((p ?? 0) * 6 - i * .7) ** 2 })
  }
  let current: Piece[] = []
  let active: 'bird' | 'engage' | 'word' = 'bird'
  function listen(visible: boolean) {
    bird.visible = visible
    waves.forEach(w => { w.visible = visible })
  }
  function lift(i: number, x?: number, y?: number) {
    const tool = tools[i]
    const at = current[0].at
    const moving = x !== undefined && y !== undefined
    const near = moving && inSocket(at, x, y)
    socket.tint = near ? 0xffcf64 : 0xffffff
    tool.turn(rotations(0)[at])
    if (moving && !reduced) {
      world.setChildIndex(tool.body, world.children.length - 1)
      tool.body.position.set(x * board.w, y * board.h)
      tool.body.scale.set(1.08)
      tool.lift(.7)
    } else {
      tool.body.position.set(slots[i], board.base)
      tool.body.scale.set(1)
      tool.lift(0)
    }
  }
  function turn(k: number) {
    rotations(k).forEach((angle, i) => row[i].turn(angle))
  }
  function speak() {
    const p = reduced ? null : progress()
    if (active === 'bird') {
      const strength = p === null ? 0 : Math.sin(p * Math.PI)
      bird.scale.set(.587 + strength * .026)
      bird.rotation = -.05 * strength
      waves.forEach((w, i) => { w.alpha = p === null ? 1 : .35 + .65 * Math.sin(p * 6 - i * .65) ** 2 })
    } else if (active === 'word') {
      // Follow the recording, including slower replay. No invented phoneme timings.
      const pulse = p === null ? 0 : Math.sin(Math.PI * p)
      row.forEach(g => g.voice(pulse))
    }
  }
  return {
    urls, resize, lift,
    show(pair, only) {
      time.clear()
      current = pair
      active = 'bird'
      right = false
      picture.visible = false
      listen(true)
      speak()
      const { at, word, chunks } = pair[0]
      socket.position.set(centers[at], axle)
      socket.visible = true
      row.forEach((g, j) => {
        g.body.visible = j !== at
        g.body.scale.set(scale)
        g.body.alpha = 1
        g.label(j === at ? '' : (chunks ?? word)[j])
      })
      turn(0)
      tools.forEach((g, i) => {
        g.body.visible = only === undefined || only === i
        g.label(pair[i].letter)
        lift(i)
        lilies[i].bloom(0)
      })
    },
    async engage(i, dragged, correct) {
      const pair = current
      const selected = pair[i]
      active = 'engage'
      right = correct
      listen(false)
      if (!reduced) {
        const { body } = tools[i]
        const { x, y } = body
        const startScale = body.scale.x
        await time.run(dragged ? .16 : .42, k => {
          const step = insertion(selected.at, dragged, x, y, startScale, k)
          body.position.set(step.x, step.y)
          body.scale.set(step.size)
          tools[i].turn(step.angle)
          tools[i].lift(step.depth)
        }, EASE.linear)
      }
      if (current !== pair) return
      tools.forEach(g => { g.body.visible = false })
      socket.visible = false
      const gear = row[selected.at]
      gear.label(selected.letter)
      gear.body.visible = true
      picture.texture = cells.get(selected)
      const fit = 282 / Math.max(picture.texture.width, picture.texture.height)
      const drive = (k: number) => {
        if (!reduced) turn(k)
        const open = Math.max(0, (k - .51) / .49)
        picture.visible = open > 0
        picture.alpha = Math.min(1, open * 3)
        picture.scale.set(fit * (reduced ? 1 : EASE.back(open)))
        if (correct) lilies.forEach((l, j) => l.bloom(Math.min(1, Math.max(0, (k - .22 - j * .07) / .71))))
      }
      if (reduced) drive(1)
      else await time.run(.68, drive, EASE.linear)
      if (current === pair) active = 'word'
    },
    async fold() {
      const gear = row[current[0].at]
      active = 'engage'
      if (!reduced) await time.run(.22, k => {
        gear.body.scale.y = scale * (1 - k * .84)
        gear.body.alpha = picture.alpha = 1 - k
      })
    },
    tick(dt) { time.advance(dt); speak(); hero(dt) },
    destroy() {
      time.clear()
      cells.destroy()
      paper.destroy()
    },
  }
}
