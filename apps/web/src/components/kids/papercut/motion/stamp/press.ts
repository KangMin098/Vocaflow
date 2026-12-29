// apps/web/src/components/kids/papercut/motion/stamp/press.ts
import type { Texture } from 'pixi.js'
import type { SceneContext, SceneHandle } from '../PixiStage'
import { EASE, Tweens } from '../castle/tweens'
import { coursePictures } from '../day/course-pictures'
import { pressParts } from './press-parts'
import type { Print, StampLesson } from './orders'

export const slots = [514, 1022]
export const board = { w: 1536, h: 1024, base: 939 }
export type Press = SceneHandle & {
  show: (pair: Print[], listening?: boolean) => void
  lift: (i: number, k: number) => void
  stamp: (i: number, from: number, correct: boolean) => Promise<void>
  fold: () => Promise<void>
  reset: () => void
}

export function printedEdge(word: string, edge: StampLesson['edge']) {
  const index = edge === 'last' ? word.length - 1 : 0
  return [word.slice(0, index), word[index], word.slice(index + 1)]
}

export async function buildPress({ PIXI, root, reduced, size }: SceneContext, art?: string[],
  edge: StampLesson['edge'] = 'first', progress: () => number | null = () => null): Promise<Press> {
  const urls = ['/kids/papercut/stamp/scene.webp', '/kids/papercut/stamp/die.webp',
    '/kids/papercut/stamp/press.webp', '/kids/papercut/prop-butterfly.webp', '/kids/papercut/prop-hornbird.webp',
    ...(art ?? ['/kids/media/letter-island/words-01.webp', '/kids/media/letter-island/words-02.webp'])]
  await PIXI.Assets.load(urls)
  await Promise.all([document.fonts?.load('700 72px Andika'), document.fonts?.load('800 76px "Baloo 2"')])
  const [scene, die, parts, butterfly, hornbird] = urls.map(url => PIXI.Assets.get<Texture>(url))
  const time = new Tweens(reduced)
  const world = new PIXI.Container()
  root.addChild(world)
  const { machine, part, feed, friend, land, destroy } = pressParts(PIXI, parts, butterfly)
  world.addChild(new PIXI.Sprite(scene), machine)
  const resize = (w: number, h: number) => world.scale.set(w / board.w, h / board.h)
  resize(size().w, size().h)
  const last = edge === 'last'
  const glyph = (fontSize: number, color = 0x123f47, title = false) => {
    const text = new PIXI.Text({ text: '', resolution: 2, style: {
      fontFamily: title ? 'Baloo 2, sans-serif' : 'Andika, sans-serif', fontSize,
      fontWeight: title ? '800' : '700', fill: color,
      dropShadow: { color: 0xa46430, distance: 2, angle: Math.PI / 2, alpha: .35, blur: 1 },
    } })
    text.anchor.set(.5)
    return text
  }

  // Every question has the same three tiles, independent of the word and button order.
  const cue = new PIXI.Container()
  const title = glyph(82, 0x123f47, true)
  title.text = last ? 'Last' : 'First'
  title.position.set(762, 234)
  cue.addChild(title)
  for (let j = 0; j < 3; j++) {
    const active = j === (last ? 2 : 0)
    const x = 762 + (j - 1) * 108
    cue.addChild(part(active ? 2 : 3, x, 422, active ? 1.03 : .87))
    if (active) {
      const pointer = new PIXI.Sprite(die)
      pointer.anchor.set(.5, 1)
      pointer.position.set(x, 366)
      pointer.width = pointer.height = 82
      cue.addChild(pointer)
    }
  }
  const bird = new PIXI.Sprite(hornbird)
  bird.anchor.set(.5, 1)
  bird.position.set(757, 933)
  const sound = [0, 1].map(i => new PIXI.Graphics()
    .arc(836, 825, 19 + i * 15, -.65, .65).stroke({ width: 8, color: 0x12534c, cap: 'round' }))
  world.addChild(cue, bird, ...sound)
  const windowMask = new PIXI.Graphics().roundRect(570, 160, 383, 366, 34).fill(0xffffff)
  const ticket = new PIXI.Container()
  world.addChild(windowMask, ticket, friend)
  ticket.mask = windowMask
  const picture = new PIXI.Sprite()
  picture.anchor.set(.5)
  picture.position.set(762, 285)
  const label = new PIXI.Container()
  label.position.set(762, 447)
  const letters = [glyph(72), glyph(72, 0xa03620), glyph(72)]
  const underline = new PIXI.Graphics()
  label.addChild(...letters, underline)
  ticket.addChild(picture, label)
  const cells = coursePictures(PIXI, urls.slice(5))
  function print(p: Print) {
    picture.texture = cells.get(p)
    picture.scale.set(245 / Math.max(picture.texture.width, picture.texture.height))
    const segments = printedEdge(p.word, edge)
    let width = 0
    letters.forEach((letter, j) => {
      letter.text = segments[j]
      const advance = segments[j] ? letter.width : 0
      letter.x = width + advance / 2
      width += advance
    })
    for (const letter of letters) letter.x -= width / 2
    const mark = letters[1]
    underline.clear().roundRect(mark.x - mark.width / 2, 49, mark.width, 7, 3.5).fill(0xb54e23)
    label.scale.set(Math.min(1, 348 / width))
    ticket.visible = true
  }
  const tools = slots.map(x => {
    const pad = part(5, x, board.base - 6, .96)
    const shadow = part(4, x, board.base)
    const block = new PIXI.Container()
    const stamp = new PIXI.Sprite(die)
    stamp.anchor.set(.5, 1)
    stamp.width = stamp.height = 320
    const letter = glyph(138)
    letter.position.set(0, -120)
    block.addChild(stamp, letter)
    world.addChild(pad, shadow, block)
    return { shadow, block, letter }
  })
  let current: Print[] = []
  function lift(i: number, t: number) {
    const { block, shadow } = tools[i]
    const k = reduced ? 0 : t
    const arc = Math.sin(Math.PI * k)
    block.position.set(slots[i] + (762 - slots[i]) * EASE.inOut(k), board.base - 425 * k - 166 * arc)
    block.scale.set(1 - .13 * k + .12 * arc)
    block.rotation = (i ? 1 : -1) * .15 * arc
    shadow.alpha = .68 * Math.max(0, 1 - k * 1.8)
    shadow.scale.set(1.38 + .48 * arc, .26 + .12 * arc)
  }
  function reset() {
    time.clear()
    land(0, last)
    feed(0)
    cue.visible = true
    bird.visible = true
    sound.forEach(w => { w.visible = true })
    ticket.visible = false
    ticket.alpha = ticket.scale.y = 1
    tools.forEach((_, i) => lift(i, 0))
  }
  return {
    urls, resize, reset, lift,
    show(pair, listening = true) {
      reset()
      bird.visible = listening
      sound.forEach(w => { w.visible = listening })
      current = pair
      tools.forEach(({ letter }, i) => { letter.text = pair[i].letter })
    },
    async stamp(i, from, correct) {
      const pair = current, selected = pair[i]
      cue.visible = bird.visible = false
      sound.forEach(w => { w.visible = false })
      if (!reduced && from < 1) await time.run(.39 * (1 - from), k => lift(i, from + (1 - from) * k))
      if (current !== pair) return
      print(selected)
      const output = (k: number) => {
        const roll = EASE.inOut(Math.min(1, Math.max(0, (k - .08) / .82)))
        lift(i, reduced ? 0 : 1 - EASE.inOut(Math.min(1, k / .76)))
        ticket.y = 372 * (1 - roll)
        if (!reduced) feed(372 * roll)
        if (correct) land(Math.max(0, (k - .32) / .68), last)
      }
      if (reduced) { output(1); return }
      ticket.y = 372
      const { block } = tools[i]
      await time.run(.12, k => { block.scale.y = .87 - .09 * Math.sin(k * Math.PI) })
      await time.run(.72, output, EASE.linear)
    },
    async fold() {
      if (reduced) return
      await time.run(.23, k => {
        ticket.y = 526 * k
        ticket.scale.y = 1 - k
        ticket.alpha = 1 - k
        feed(372 * (1 - k))
      })
    },
    tick(dt) {
      time.advance(dt)
      const p = reduced || !bird.visible ? null : progress()
      bird.scale.set(.404)
      sound.forEach((wave, j) => { wave.alpha = p === null ? 1 : .28 + .72 * Math.sin(6 * p - j * .7) ** 2 })
    },
    destroy() {
      time.clear()
      cells.destroy()
      destroy()
    },
  }
}
