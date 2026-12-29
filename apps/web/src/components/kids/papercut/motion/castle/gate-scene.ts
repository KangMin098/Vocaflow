// apps/web/src/components/kids/papercut/motion/castle/gate-scene.ts
// 「성문 다리」 장면 — PixiStage 가 부른다. 장면은 어느 쪽이 맞는지 모른다(AskView 에 없음). 고른 뒤에야 결과를 받는다.
// 좌표는 1280×800 한 장. 화면 비율이 달라도 이 네모가 통째로 들어가고, 바깥은 하늘·물·둑이 이어진다.
import type { Container, Sprite, Texture, TilingSprite } from 'pixi.js'
import { animeNow, islandOfLevel } from '../world/anime'
import { gameUrl } from '../world/ground'
import { growthNow } from '../grow/growth'
import { ambientScale, seeded, type Feature } from '../core'
import type { SceneContext, SceneHandle } from '../PixiStage'
import sequences from './castle-sequences.json'
import type { AskView, Say, Slot } from './gate-logic'
import { cutFrames, makeBox, makeCastle, makeKit, makeLantern } from './parts'
import { pipMaker, type PipActor } from './pip-actor'
import { SequencePlayer, type Sequence, type Step } from './sequence'
import { EASE, Tweens } from './tweens'

export const STAGE = { w: 1280, h: 800 } as const
const GROUND = 560
const HOME = { x: 92, y: GROUND }
const DOOR = { x: 1030, y: GROUND + 4 }
const SLOT_X = [272, 432] as const
const PLANK_X = (n: number) => 554 + n * 67.5
const LEDGE_TOP = 330
const STEP_TOP = GROUND - 124
const PIP_H = 172
const COLOURS: Partial<Record<Say, number>> = { red: 0xec4b42, blue: 0x3d86e8 }
const KRAFT = 0xe9bd80
export const SEQUENCES = sequences as Record<'bridge-falls' | 'castle-wakes', Sequence>

export type GateAssets = { atlas: string; bg: string; waves: readonly [string, string, string]; pipSheet: string; pipSit: string; pipCheer: string; butterfly: string }
export type Fit = { scale: number; x: number; y: number }
/** 누를 자리(장면 좌표) */
export type HitBox = { x: number; y: number; w: number; h: number }

export type GateSceneHandle = SceneHandle & {
  play: (name: keyof typeof SEQUENCES, hooks: { say: (n: number) => void; sound: (name: string) => void }) => Promise<void>
  skip: () => void
  ask: (view: AskView) => Promise<HitBox[]>
  /** 고른 대로 한다: 핍이 가서 → 열고 → 판자 또는 나비. reveal 은 판자가 떠오른 순간(말을 한 번 더 들려준다) */
  act: (view: AskView, slot: Slot, right: boolean, hooks: { reveal: () => Promise<void>; sound: (name: string) => void }) => Promise<void>
  hint: (slot: Slot | null) => void
}

export function fitStage(w: number, h: number): Fit {
  const scale = Math.min(w / STAGE.w, h / STAGE.h)
  return { scale, x: (w - STAGE.w * scale) / 2, y: (h - STAGE.h * scale) / 2 }
}

export async function buildGateScene(ctx: SceneContext, input: { assets: GateAssets; listening: () => boolean; onFit: (fit: Fit) => void }): Promise<GateSceneHandle> {
  const { PIXI, root, size, reduced } = ctx
  const A = input.assets
  const urls = [A.atlas, A.bg, ...A.waves, A.pipSheet, A.pipSit, A.pipCheer, A.butterfly]
  await PIXI.Assets.load(urls)
  const tex = (u: string) => PIXI.Assets.get<Texture>(u)
  const tw = new Tweens(reduced)
  let frames = cutFrames(PIXI, tex(A.atlas))
  let landscape = tex(A.bg)
  let water = A.waves.map(tex)
  // Keep the original stage if the optional material set is not cached or is incomplete.
  try {
    const [valley, body, lid, stone, ...river] = await Promise.all([
      'valley', 'body', 'lid', 'masonry', 'river-1', 'river-2', 'river-3',
    ].map(name =>
      PIXI.Assets.load<Texture>(gameUrl('/kids/papercut/quality-r56/' + name + '.webp'))))
    if (stone.width === tex(A.atlas).width && stone.height === tex(A.atlas).height &&
        river.every((layer, i) => layer.width === 512 && layer.height === (i === 2 ? 312 : 90)) &&
        valley.width === 1500 && valley.height === 900 &&
        body.width === frames.boxBody.width && body.height === frames.boxBody.height &&
        lid.width === frames.boxLid.width && lid.height === frames.boxLid.height) {
      frames = cutFrames(PIXI, stone)
      water = river
      landscape = valley
      frames.boxBody = body
      frames.boxLid = lid
    }
  } catch { /* The base scene is already loaded. */ }
  // 새 주인공이면 뒤도 새 그림(지금 섬의 바다와 하늘). 다리 · 문 · 상자의 자리는 그대로다
  const sky = animeNow() ? `/kids/papercut/anime/bg/stage${islandOfLevel(growthNow().levelsDone + 1)}-sky.webp` : null
  if (sky) try { landscape = await PIXI.Assets.load<Texture>(sky); urls.push(sky) } catch { /* 옛 뒤로 둔다 */ }
  const kit = makeKit(PIXI, frames, tw)
  const rnd = seeded(11)

  // ── 바탕(화면을 채움) · 장면(네모 맞춤) ──
  const bg = new PIXI.Sprite(landscape); bg.anchor.set(0.5, 0.62)
  const world = new PIXI.Container()
  root.addChild(bg, world)
  const back = new PIXI.Container(), banks = new PIXI.Container(), props = new PIXI.Container(), actors = new PIXI.Container(), front = new PIXI.Container(), fx = new PIXI.Container()
  world.addChild(back, banks, props, actors, front, fx)

  const waves: TilingSprite[] = water.map((texture, i) => {
    const t = new PIXI.TilingSprite({ texture, width: 3600, height: texture.height - 3 }); t.tilePosition.y = -1.5
    t.position.set(-1160, 648 + i * 44)
    ;(i === 0 ? back : front).addChild(t)
    return t
  })
  front.addChild(new PIXI.Graphics().rect(-1160, 722 + water[2].height, 3600, 1600).fill(landscape === tex(A.bg) ? 0x358dbb : 0x176779)) // 물 아래(세로로 긴 화면)
  for (const i of [0, 1, 2]) { const p = kit.sprite('pier', 0.5, 0); p.position.set(PLANK_X(i) + 33.75, GROUND + 22); banks.addChild(p) }
  const bankL = kit.sprite('bankL', 1, 0), bankR = kit.sprite('bankR', 0, 0)
  bankL.position.set(534, GROUND); bankR.position.set(776, GROUND)
  banks.addChild(bankL, bankR)

  const castle = makeCastle(kit)
  castle.view.position.set(DOOR.x, GROUND + 6)
  const lanterns = [makeLantern(kit), makeLantern(kit)]
  lanterns[0].view.position.set(500, GROUND + 6); lanterns[1].view.position.set(812, GROUND + 6)
  props.addChild(new PIXI.Graphics()
    .ellipse(DOOR.x + 7, GROUND + 4, 187, 11).fill({ color: 0x352309, alpha: 0.24 }))
  props.addChild(castle.view, lanterns[0].view, lanterns[1].view)

  const planks: Sprite[] = [0, 1, 2, 3].map(n => { const p = kit.sprite('plank', 0.43, 0); p.position.set(PLANK_X(n), GROUND); p.scale.set(p.scale.x * 0.89, p.scale.y); p.visible = false; props.addChild(p); return p })
  const plankScale = { x: planks[0].scale.x, y: planks[0].scale.y }
  // One grounded launch stand for the height question, anchored at the grass.
  const stand = new PIXI.Container()
  stand.position.set(HOME.x, GROUND + 4)
  stand.visible = false
  stand.addChild(new PIXI.Graphics().ellipse(3, -2, 73, 9).fill({ color: 0x352309, alpha: 0.33 }))
  stand.addChild(new PIXI.Graphics()
    .roundRect(-54, -116, 108, 114, 5).fill(0x93491c)
    .roundRect(-51, -115, 99, 111, 4).fill(0xca772d))
  const riser = kit.sprite('plank')
  riser.width = 134
  riser.height = GROUND - STEP_TOP - 15
  const trim = new PIXI.Graphics().rect(-44, -104, 88, 100).fill(0xffffff)
  riser.mask = trim
  stand.addChild(trim, riser, new PIXI.Graphics()
    .roundRect(-51, -105, 102, 21, 4).fill({ color: 0x68360f, alpha: 0.35 })
    .roundRect(-57, -13, 114, 12, 4).fill(0x844316)
    .roundRect(-57, -14, 114, 5, 2).fill(0xeaa949))
  const top = STEP_TOP - GROUND
  stand.addChild(new PIXI.Graphics()
    .roundRect(-68, top, 136, 28, 7).fill(0x783515)
    .roundRect(-68, top, 136, 23, 6).fill(0xd88631)
    .roundRect(-68, top, 136, 10, 5).fill(0xffcf6d)
    .roundRect(-65, top + 1, 127, 3, 1).fill(0xffedab))
  for (const x of [-54, 54]) {
    stand.addChild(new PIXI.Graphics()
      .circle(x, top + 17, 4).fill(0x873916)
      .circle(x, top + 16, 3).fill(0xffda73))
  }
  props.addChild(stand)

  // ── 핍 ──
  const makePip = pipMaker(PIXI, { sheet: tex(A.pipSheet), sit: tex(A.pipSit), cheer: tex(A.pipCheer) }, reduced)
  const pipShadow = new PIXI.Graphics().ellipse(0, 0, 46, 8).fill({ color: 0x2c4a1c, alpha: 0.28 })
  const pip = makePip(PIP_H)
  pip.view.position.set(HOME.x, HOME.y)
  actors.addChild(pipShadow, pip.view)
  let floor = GROUND
  const go = async (x: number, y: number, how: 'walk' | 'run' | 'jump', dur: number) => {
    const x0 = pip.view.x, y0 = pip.view.y
    if (how === 'jump') {
      pip.cell(8); await tw.run(0.1, () => undefined)
      const peak = Math.min(y0, y) - 62
      await tw.run(dur, k => {
        pip.cell(k < 0.25 ? 9 : k < 0.75 ? 11 : 12)
        const c = 2 * peak - (y0 + y) / 2
        pip.view.position.set(x0 + (x - x0) * k, (1 - k) ** 2 * y0 + 2 * k * (1 - k) * c + k * k * y)
      }, EASE.linear)
      floor = y
      pip.cell(13); await tw.run(0.08, () => undefined)
    } else { pip.set(how); if (x < x0) pip.view.scale.x = -1; await tw.run(dur, k => { pip.view.position.set(x0 + (x - x0) * k, y0 + (y - y0) * k) }, how === 'run' ? EASE.linear : EASE.inOut); pip.view.scale.x = 1 }
    pip.set('stand')
  }

  // ── 작은 효과(정해 둔 여덟 가운데 셋: 먼지 퐁 · 종이 조각 · 물보라) ──
  const off = new Set<Feature>()
  type Bit = { s: Sprite; vx: number; vy: number; g: number; spin: number; life: number; max: number }
  const bits: Bit[] = []
  const burst = (kind: 'puff' | 'confetti' | 'splash', x: number, y: number, n: number) => {
    if (reduced || off.has('particles')) return
    for (let i = 0; i < n; i++) {
      const s = kit.sprite(kind === 'confetti' ? (['bitA', 'bitB', 'bitC'] as const)[i % 3] : 'puff', 0.5, 0.5)
      if (kind === 'splash') s.tint = 0xbfe8ff
      const a = kind === 'puff' ? (i % 2 ? 0 : Math.PI) : -Math.PI * (0.2 + 0.6 * rnd()), v = kind === 'puff' ? 60 + rnd() * 60 : 160 + rnd() * 240
      s.position.set(x + (rnd() - 0.5) * 30, y); s.scale.set(s.scale.x * (0.6 + rnd() * 0.6))
      bits.push({ s, vx: Math.cos(a) * v, vy: kind === 'puff' ? -20 - rnd() * 30 : Math.sin(a) * v, g: kind === 'puff' ? 0 : 520, spin: (rnd() - 0.5) * 8, life: 0, max: kind === 'confetti' ? 1.5 : 0.5 })
      fx.addChild(s)
    }
  }

  // ── 고를 것 둘 ──
  type Option = { view: Container; open: () => Promise<void>; from: { x: number; y: number }; stand: { x: number; y: number }; hit: HitBox; mini?: PipActor; glow: Sprite }
  let options: Option[] = []
  let hinted: Slot | null = null
  const makeOption = (say: Say, slot: Slot): Option => {
    const x = SLOT_X[slot]
    const view = new PIXI.Container()
    const glow = new PIXI.Sprite(kit.tex.glow); glow.anchor.set(0.5); glow.scale.set(2); glow.alpha = 0
    view.addChild(glow)
    if (say === 'run' || say === 'sit') {
      view.position.set(x, 350)
      const disc = kit.sprite('disc', 0.5, 0.5); disc.scale.set(disc.scale.x * 0.9)
      const mini = makePip(92); mini.view.y = 44
      if (say === 'run') mini.set('run'); else mini.sit()
      const face = new PIXI.Container(); face.addChild(disc, mini.view); view.addChild(face)
      return { view, glow, mini, from: { x, y: 350 }, stand: { x: HOME.x, y: GROUND }, hit: { x: x - 78, y: 272, w: 156, h: 156 },
        open: async () => { await tw.run(0.16, k => { face.scale.x = 1 - k }, EASE.in); mini.view.visible = false; await tw.run(0.18, k => { face.scale.x = k }, EASE.out) } }
    }
    const scale = say === 'big' ? 1.2 : say === 'small' ? 0.5 : 0.86
    const box = makeBox(kit, COLOURS[say] ?? KRAFT, scale)
    const y = say === 'up' ? LEDGE_TOP : GROUND + 4
    view.position.set(x, y)
    if (say === 'up') { const l = kit.sprite('ledge', 0.5, 160 / 214); l.scale.set(l.scale.x * 0.84); view.addChild(l) }
    glow.y = -box.height / 2
    const contact = new PIXI.Graphics()
      .ellipse(5, -1, 65, 9).fill({ color: 0x47331f, alpha: 0.18 })
      .ellipse(1, -2, 55, 5).fill({ color: 0x382011, alpha: 0.36 })
    contact.scale.set(scale)
    view.addChild(contact, box.view)
    // 누를 자리는 크기와 상관없이 같은 크기(작은 상자가 누르기 어렵지 않게)
    const mid = y - Math.max(box.height, 60) / 2
    return { view, glow, from: { x, y: y - 50 * scale }, stand: say === 'up' ? { x: x - 34, y } : say === 'down' ? { x: x - 96, y } : { x: x - 46 - 58 * scale, y: GROUND }, hit: { x: x - 76, y: mid - 76, w: 152, h: 152 }, open: box.open }
  }
  const clearOptions = async () => {
    const old = options
    options = []; hinted = null
    await Promise.all(old.map(o => tw.run(0.2, k => { o.view.scale.set(1 - k); o.view.alpha = 1 - k }, EASE.in)))
    for (const o of old) o.view.destroy({ children: true })
  }

  const fallPlank = (n: number) => {
    const p = planks[n]; p.visible = true
    const r = (rnd() - 0.5) * 1.6
    return tw.run(0.62, k => { p.position.set(PLANK_X(n), GROUND + 190 * k); p.rotation = r * k; p.alpha = k < 0.75 ? 1 : (1 - k) / 0.25 }, EASE.in).then(() => { p.visible = false; p.rotation = 0; p.alpha = 1; burst('splash', PLANK_X(n), 676, 5) })
  }
  const restPlank = (n: number) => { const p = planks[n]; p.visible = true; p.alpha = 1; p.rotation = 0; p.position.set(PLANK_X(n), GROUND); p.scale.set(plankScale.x, plankScale.y) }

  // 저녁: 불빛이 보이게 하늘과 땅만 어두워진다(인물은 조금만)
  const mix = (a: number, b: number, k: number) => [16, 8, 0].reduce((o, sh) => o | (Math.round(((a >> sh) & 255) + (((b >> sh) & 255) - ((a >> sh) & 255)) * k) << sh), 0)
  const setDusk = (k: number) => {
    bg.tint = mix(0xffffff, 0x7d7cc4, k)
    for (const c of [back, banks, front]) c.tint = mix(0xffffff, 0x9d97d6, k)
    castle.dusk(mix(0xffffff, 0xb3a9dc, k)); for (const p of planks) p.tint = mix(0xffffff, 0xc0b4de, k)
    pip.body.tint = mix(0xffffff, 0xe6def6, k)
  }

  let player: SequencePlayer | null = null
  let laid = 0
  let resolvePlay: (() => void) | null = null

  const relayout = (w: number, h: number) => {
    const fit = fitStage(w, h)
    world.position.set(fit.x, fit.y); world.scale.set(fit.scale)
    const cover = Math.max(w / 1500, h / 900, fit.scale * 1.05)
    bg.scale.set(cover); bg.position.set(w / 2, fit.y + 560 * fit.scale)
    if (bg.y - bg.height * 0.62 > 0) bg.y = bg.height * 0.62
    input.onFit(fit)
  }
  const s0 = size(); relayout(s0.w, s0.h)

  const perform = (step: Step, instant: boolean, hooks: { say: (n: number) => void; sound: (name: string) => void }) => {
    const n = step.n ?? 0
    if (!instant && step.sound) hooks.sound(step.sound)
    if (!instant && step.say === 'heard') hooks.say(n)
    switch (`${step.part}.${step.move}`) {
      case 'bridge.plank.rest': restPlank(n); break
      case 'bridge.plank.fall': if (instant) planks[n].visible = false; else void fallPlank(n); break
      case 'sky.dusk': if (instant) setDusk(1); else void tw.run(1.3, setDusk, EASE.inOut); break
      case 'castle.gate.open': void castle.gate(true, instant); break
      case 'castle.window.light': void castle.light(n, instant); break
      case 'castle.flag.raise': void castle.raise(n, instant); break
      case 'castle.lantern.light': void lanterns[n]?.light(instant); if (!instant && n === 0) burst('confetti', DOOR.x, 300, 26); break
      case 'pip.walk': case 'pip.run': {
        const to = step.to === 'door' ? DOOR : step.to === 'edge' ? { x: 470, y: GROUND } : HOME
        if (instant) { pip.view.position.set(to.x, to.y); pip.view.scale.x = 1; pip.set('stand'); floor = to.y }
        else void go(to.x, to.y, step.move === 'run' ? 'run' : 'walk', step.move === 'run' ? 1.55 : 0.85)
        break
      }
      case 'pip.startle': if (!instant) { pip.cell(9); const y0 = pip.view.y; void tw.run(0.4, k => { pip.view.y = y0 - 30 * Math.sin(Math.PI * k) }, EASE.linear).then(() => pip.set('stand')) } break
      case 'pip.cheer': pip.cheer(); if (!instant) { const y0 = pip.view.y; void tw.run(0.5, k => { pip.view.y = y0 - 40 * Math.sin(Math.PI * k) }, EASE.linear) } break
    }
  }

  return {
    urls,
    ambient: reduced ? [] : ['waves', 'flags', 'breath'],
    tick(dt, now) {
      tw.advance(dt)
      if (player) player.advance(dt)
      const calm = ambientScale(input.listening(), reduced)
      waves.forEach((w, i) => { w.tilePosition.x = Math.sin(now * (0.35 + i * 0.12) + i) * (18 + i * 8) * calm + now * (i % 2 ? -6 : 6) * (reduced ? 0 : 1); w.y = 648 + i * 44 + Math.sin(now * 1.1 + i * 1.7) * 3 * calm })
      castle.sway(now, calm)
      pip.tick(dt, now)
      for (const o of options) o.mini?.tick(dt, now)
      pipShadow.position.set(pip.view.x, floor + 2); pipShadow.alpha = Math.max(0.15, 1 - Math.abs(floor - pip.view.y) / 160)
      options.forEach((o, i) => { o.glow.alpha += ((hinted === i ? 0.75 : 0) - o.glow.alpha) * Math.min(1, dt * 6) })
      for (let i = bits.length - 1; i >= 0; i--) {
        const b = bits[i]; b.life += dt
        if (b.life >= b.max) { b.s.destroy(); bits.splice(i, 1); continue }
        b.vy += b.g * dt; b.s.x += b.vx * dt; b.s.y += b.vy * dt; b.s.rotation += b.spin * dt; b.s.alpha = 1 - (b.life / b.max) ** 2
      }
    },
    resize: relayout,
    shed(f) { off.add(f) },
    destroy() { tw.clear(); player = null },
    probe: () => ({ ambientScale: ambientScale(input.listening(), reduced), particles: bits.length }),
    play(name, hooks) {
      return new Promise<void>(res => {
        resolvePlay = res
        player = new SequencePlayer(SEQUENCES[name], (s, instant) => perform(s, instant, hooks), () => { player = null; resolvePlay = null; res() })
      })
    },
    skip() { if (!player) return; tw.finish(); player.skip(); void resolvePlay },
    async ask(view) {
      await clearOptions()
      if (view.kind === 'height') {
        stand.visible = true
        stand.scale.set(1)
        stand.y = GROUND - 236
        void tw.run(0.32, k => { stand.y = GROUND + 4 - 240 * (1 - k) }, EASE.bounce)
        await go(HOME.x, STEP_TOP + 4, 'jump', 0.5)
      }
      options = view.options.map((say, i) => makeOption(say, i as Slot))
      if (view.only !== undefined) options[1 - view.only].view.visible = false
      for (const o of options) { props.addChild(o.view); o.view.scale.set(0) }
      // 둘은 같은 때 같은 모양으로 나타난다 — 나온 차례가 답을 알려 주지 않게
      await Promise.all(options.map(o => tw.run(0.36, k => { o.view.scale.set(k) }, EASE.back)))
      return options.map(o => o.hit)
    },
    hint(slot) { hinted = slot },
    async act(view, slot, right, hooks) {
      const o = options[slot], say = view.options[slot]
      hinted = null
      if (say === 'run') { await go(500, GROUND, 'run', 0.62); await go(HOME.x, GROUND, 'run', 0.62) }
      else if (say === 'sit') { pip.sit(); burst('puff', HOME.x, GROUND, 6); const y0 = pip.view.y; await tw.run(0.26, k => { pip.view.scale.y = 1 - 0.14 * Math.sin(Math.PI * k); pip.view.y = y0 }, EASE.linear); pip.view.scale.y = 1; await tw.wait(0.7) }
      else if (view.kind === 'height') await go(o.stand.x, o.stand.y, 'jump', 0.55)
      else await go(o.stand.x, o.stand.y, 'walk', 0.75)
      hooks.sound('flip')
      if (say !== 'sit' && say !== 'run') pip.cell(9)
      await o.open()
      if (say !== 'sit') pip.set('stand')
      if (right) {
        const p = kit.sprite('plank', 0.43, 0.5)
        p.position.set(o.from.x, o.from.y); actors.addChildAt(p, actors.getChildIndex(pip.view))
        const base = p.scale.x
        await tw.run(0.32, k => { p.scale.set(base * (0.3 + 0.9 * k)); p.x = o.from.x + 30 * k; p.y = o.from.y - 85 * k }, EASE.back)
        await hooks.reveal()
        const n = laid++, x0 = p.x, y0 = p.y, x1 = PLANK_X(n), y1 = GROUND + 19
        if (pip.sitting()) pip.set('stand')
        await tw.run(0.6, k => { p.position.set(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k - 150 * 4 * k * (1 - k) * 0.6); p.rotation = Math.PI * 2 * k; p.scale.set(base * (1.2 - 0.31 * k), base * (1.2 - 0.2 * k)) }, EASE.inOut)
        p.destroy(); restPlank(n); hooks.sound('drop'); burst('puff', x1, GROUND + 30, 8)
        const q = planks[n]
        await tw.run(0.3, k => { q.scale.set(plankScale.x, plankScale.y * (1 - 0.35 * Math.sin(Math.PI * k))) }, EASE.linear)
      } else {
        const b = new PIXI.Sprite(tex(A.butterfly)); b.anchor.set(0.5); const s = 84 / b.texture.width
        fx.addChild(b)
        void tw.run(0.5, k => { pip.view.rotation = -0.1 * Math.sin(Math.PI * k) }, EASE.linear)
        await tw.run(1.5, k => { b.position.set(o.from.x + 60 * Math.sin(k * 7) + 240 * k, o.from.y - 40 - 520 * k); b.scale.set(s * (0.55 + 0.45 * Math.abs(Math.cos(k * 26))), s); b.rotation = 0.25 * Math.sin(k * 9); b.alpha = k > 0.85 ? (1 - k) / 0.15 : Math.min(1, k * 8) }, EASE.linear)
        b.destroy(); pip.view.rotation = 0
      }
      const back = view.kind === 'height' ? go(HOME.x, GROUND, 'jump', 0.5) : pip.view.x !== HOME.x ? go(HOME.x, GROUND, 'walk', 0.6) : Promise.resolve(pip.set('stand'))
      if (view.kind === 'height') void tw.run(0.2, k => { stand.scale.set(1 - k) }, EASE.in).then(() => { stand.visible = false })
      await Promise.all([back, clearOptions()])
      floor = GROUND
    },
  }
}
