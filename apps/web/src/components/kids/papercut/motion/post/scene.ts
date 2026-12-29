// apps/web/src/components/kids/papercut/motion/post/scene.ts
import type { Container, Texture } from 'pixi.js'
import type { SceneContext, SceneHandle } from '../PixiStage'
import { EASE, Tweens } from '../castle/tweens'
import { metFriends } from '../world/anime-home'
import { animeNow, playBack } from '../world/anime'
import { gameUrl } from '../world/ground'
import { growthNow } from '../grow/growth'
import { sheetArt, sheetBuddy, type SheetArt } from '../rig/sheet-buddy'
import { FRIENDS, friendArt, friendRig, type Friend } from '../rig/friend-rig'
import { buildJoints } from '../rig/joints'
import { reachAngles } from '../rig/pip-rig'
import { parse, type View } from './round'

export const parcel = { x: 768, y: 861 }
export function zone(view: View, i: number) {
  const side = view.choices.length === 1 ? 0 : i === 0 ? -1 : 1
  return view.axis === 'recipient'
    ? { x: 768 + side * 307, y: 421, w: 510, h: 340 }
    : { x: 768 + (side || -1) * 379, y: 803, w: 260, h: 260 }
}
export function destination(view: View, x: number, y: number) {
  return view.choices.findIndex((_, i) => {
    const box = zone(view, i)
    return Math.abs(x - box.x) <= box.w / 2 && Math.abs(y - box.y) <= box.h / 2
  })
}
export type PostScene = SceneHandle & {
  prepare: (view: View, arrive?: boolean) => void
  drag: (x: number, y: number) => void
  deliver: (i: number) => Promise<void>
}

/** 놀이에 나오는 친구 셋: 만난 친구 가운데 가까운 이부터. 모자라면 첫 섬의 친구로 채운다. 셋째가 편지를 나른다 */
export function postCast(levels: number): SheetArt[] {
  const met = metFriends(levels, 3), rest = ['pip', 'tug', 'tav'].filter(n => !met.some(a => a.friend === n)).flatMap(n => sheetArt(n) ?? []); return [...met, ...rest].slice(0, 3)
}
export async function buildPost({ PIXI, root, size, reduced }: SceneContext): Promise<PostScene> {
  const cast = animeNow() ? postCast(growthNow().levelsDone) : null
  const urls = [playBack('post', '/kids/papercut/post/postoffice.webp'), gameUrl('/kids/papercut/post/mailparts.webp'),
    ...(cast ? cast.map(a => a.sheet) : [friendArt('squirrel'), friendArt('hedgehog'), friendArt('penguin')])]
  await PIXI.Assets.load(urls)
  const [background, parts, squirrel, hedgehog, penguin] = urls.map(url => PIXI.Assets.get<Texture>(url))
  const stage = new PIXI.Container()
  root.addChild(stage)
  stage.addChild(new PIXI.Sprite(background))
  const resize = (w: number, h: number) => stage.scale.set(w / 1536, h / 1024)
  resize(size().w, size().h)
  const time = new Tweens(reduced)
  const cells = Array.from({ length: 6 }, (_, i) => new PIXI.Texture({
    source: parts.source, frame: new PIXI.Rectangle(i % 3 * 512, Math.floor(i / 3) * 512, 512, 512),
  }))
  function shadow(parent: Container, x: number, y: number, w: number) {
    const s = new PIXI.Graphics()
    for (let i = 0; i < 8; i++) s.ellipse(0, 0, w * (1 - i * .07), 21 - 2 * i).fill({ color: 0x703017, alpha: .08 })
    s.position.set(x, y)
    parent.addChild(s)
    return s
  }
  /** 낱장 친구를 옛 친구 틀과 같은 손잡이로 */
  function sheetActor(art: SheetArt, tall: number): Pick<Friend, 'view' | 'pose'> {
    const R = sheetBuddy(PIXI, art, PIXI.Assets.get<Texture>(art.sheet), tall, reduced)
    let was = 0
    return { view: R.view, pose(t, o) {
      const nod = Math.abs(o?.nod ?? 0)
      R.look(16 * (o?.look ?? 0), 0)
      R.act(nod > .02 ? 'joy' : 'rest', nod > .02 ? .5 : 0)
      R.tick(Math.max(0, Math.min(.05, t - was)))
      was = t
    } }
  }
  // 두 곳에 같은 친구를 두어 색이나 모자로 정답을 정할 수 없게 한다.
  function group(pair: boolean) {
    const view = new PIXI.Container()
    const actors: Pick<Friend, 'view' | 'pose'>[] = []
    for (const dx of pair ? [-110, 110] : [0]) {
      const actor = cast ? sheetActor(cast[dx > 0 ? 1 : 0], 250) : dx > 0 ? friendRig(PIXI, 'penguin', penguin, 275) : friendRig(PIXI, 'hedgehog', hedgehog, 275)
      shadow(view, dx, 0, 101)
      actor.view.x = dx
      view.addChild(actor.view)
      actors.push(actor)
    }
    stage.addChild(view)
    return { view, actors }
  }
  const groups = { him: group(false), them: group(true) }
  const controls = [0, 1].map(() => {
    const plate = new PIXI.Container()
    const medal = new PIXI.Sprite()
    medal.anchor.set(.478, .49)
    medal.scale.set(.53)
    shadow(plate, 1, 114, 118)
    plate.addChild(medal)
    stage.addChild(plate)
    return { plate, medal }
  })
  const data = FRIENDS.squirrel
  const carrier = cast ? sheetBuddy(PIXI, cast[2], PIXI.Assets.get<Texture>(cast[2].sheet), 330, reduced) : null
  const courier = carrier ? null : buildJoints(PIXI, data, name => {
    const f = data.frames[name]
    const s = new PIXI.Sprite(new PIXI.Texture({ source: squirrel.source, frame: new PIXI.Rectangle(f.x, f.y, f.w, f.h) }))
    s.anchor.set(.5)
    return s
  }, data.parts.body.joint[0])
  const j = courier?.joint ?? {}
  const ground = shadow(stage, 768, 977, 141)
  const delivered = shadow(stage, 768, 569, 85)
  const mail = new PIXI.Sprite()
  mail.anchor.set(.525, .5)
  const guide = new PIXI.Sprite()
  guide.anchor.copyFrom(mail.anchor)
  guide.alpha = .74
  guide.scale.set(.33)
  stage.addChild(courier ? courier.root : carrier!.view, mail, guide)
  let current: View
  let clock = 0
  let playing = false
  let carried = 0
  function friends(who?: 'him' | 'them', look = 0, nod = 0) {
    for (const [name, g] of Object.entries(groups)) {
      for (const actor of g.actors) actor.pose(clock, {
        still: reduced, look: name === who ? look : 0, nod: name === who ? nod : 0,
      })
    }
  }
  function pose(x: number, y: number, scale: number, step: number, reach: number, empty: boolean) {
    if (carrier) { // 낱장 친구: 걸음은 통통 뛰고, 건넬 때는 말하는 그림. 맞고 틀림은 드러내지 않는다
      ground.position.set(x, y)
      ground.scale.set(scale)
      carrier.view.position.set(x, y - 11 * Math.abs(step))
      carrier.view.scale.set(scale)
      carrier.view.rotation = .035 * step
      carrier.toward(-1)
      carrier.act(reach > .4 ? 'say' : 'rest', reach > .4 ? .5 : 0)
      carrier.tick(Math.max(0, Math.min(.05, clock - carried)))
      carried = clock
      return
    }
    if (!courier) return
    courier.reset()
    const shut = !reduced && clock % 3.8 > 3.65
    j['eyes-open'].visible = !shut
    j['eyes-closed'].visible = shut
    j['mouth-open'].visible = empty
    j['mouth-closed'].visible = !empty
    ground.position.set(x, y)
    ground.scale.set(scale)
    courier.root.position.set(x, y - 11 * Math.abs(step))
    courier.root.scale.set(342 * scale / data.height)
    j.tail.rotation = .16 * step
    j.head.rotation = .055 * step + .1 * reach
    for (const [side, sign] of [['l', -1], ['r', 1]] as const) {
      j['leg-upper-' + side].rotation = sign * step * .45
      j['leg-lower-' + side].rotation = -sign * step * .22
      const arm = 'arm-upper-' + side, fore = 'arm-lower-' + side
      if (empty) { j[arm].rotation = sign * .27 * step; continue }
      const point = (name: string) => ({ x: data.parts[name].joint[0], y: data.parts[name].joint[1] })
      const angles = reachAngles(point(arm), point(fore), { x: 843 + sign * 225, y: 1270 },
        { x: 843 + sign * 175 + (sign === 1 ? 344 : -55) * reach,
          y: 1210 - (sign === 1 ? 461 : -60) * reach }, sign === 1 ? -1 : 1)
      j[arm].rotation = angles.upper
      j[fore].rotation = angles.lower
    }
  }
  function carry(x: number, y: number, scale: number) {
    mail.position.set(x, y)
    mail.scale.set(.395 * scale)
  }
  function idle() {
    pose(parcel.x, 979, 1, 0, 0, false)
    friends()
  }
  function prepare(view: View, arrive = false) {
    time.clear()
    current = view
    playing = false
    const row = view.item === 'letter' ? 0 : 3
    delivered.alpha = 0
    guide.visible = false
    guide.texture = mail.texture = cells[row]
    carry(parcel.x, parcel.y, 1)
    groups.him.view.visible = groups.them.view.visible = false
    controls.forEach(({ plate }) => { plate.visible = false })
    view.choices.forEach((target, i) => {
      const { verb, who } = parse(target)
      const { x, y } = zone(view, i)
      const g = groups[who]
      g.view.visible = true
      g.view.position.set(view.axis === 'recipient' ? x : 768, 574)
      if (view.axis === 'verb') {
        const { plate, medal } = controls[i]
        plate.visible = true
        plate.position.set(x, y)
        medal.texture = cells[row + (verb === 'give' ? 1 : 2)]
      }
    })
    idle()
    if (arrive && !reduced) {
      playing = true
      const enter = (k: number) => {
        const t = EASE.inOut(Math.min(1, k / .86))
        const x = 1510 - 742 * t, step = Math.sin(t * Math.PI * 10)
        pose(x, 979, 1, step, 0, false)
        carry(x, parcel.y - 11 * Math.abs(step), 1)
        friends(undefined)
        if (k === 1) playing = false
      }
      enter(0)
      void time.run(3.1, enter, EASE.linear)
    }
  }
  return {
    urls, resize, prepare,
    drag(x, y) {
      guide.visible = !reduced && !playing && Math.hypot(x - parcel.x, y - parcel.y) > 95
      guide.position.set(x, y)
    },
    async deliver(i) {
      playing = true
      guide.visible = false
      const { who, verb } = parse(current.choices[i])
      const give = verb === 'give'
      const dest = groups[who].view.x
      const meet = dest - 134
      delivered.x = dest
      controls.forEach(({ plate }) => { plate.visible = false })
      // 건네면 친구에게 남기고, 보여 줄 때는 다람쥐가 계속 든다.
      function frame(k: number) {
        const part = (start: number, end: number) => EASE.inOut(Math.max(0, Math.min(1, (k - start) / (end - start))))
        const go = part(0, .31), back = give ? part(.71, 1) : 0
        const walk = go - back
        const reach = part(.29, .45) - (give ? part(.61, .74) : 0)
        const step = Math.sin(walk * Math.PI * 4)
        const x = 768 + (meet - 768) * walk, y = 979 - 190 * walk
        const scale = 1 - .17 * walk
        const pass = give ? part(.42, .57) : 0
        pose(x, y, scale, step, reach, give && pass > .45)
        const mx = x + 127 * reach, my = y - 118 * scale - 11 * Math.abs(step) - 93 * reach
        const restingY = who === 'him' ? (cast ? 552 : 496) : current.item === 'letter' ? 521 : 511
        delivered.alpha = who === 'them' ? pass : 0
        carry(mx + (dest - mx) * pass, my + (restingY - my) * pass, scale * (1 - pass) + .79 * pass)
        friends(who, -.85 * reach, .85 * Math.sin(Math.PI * part(.42, .68)))
      }
      if (reduced) frame(give ? 1 : .53)
      else await time.run(2.35, frame, EASE.linear)
    },
    tick(dt) {
      if (!current || reduced) return
      clock += dt
      if (!playing) idle()
      time.advance(dt)
    },
    destroy() { time.clear(); for (const cell of cells) cell.destroy(false) },
  }
}
