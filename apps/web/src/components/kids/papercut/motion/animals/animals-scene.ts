// apps/web/src/components/kids/papercut/motion/animals/animals-scene.ts
// 동물 만나기 — 이름을 듣고 나면, 제 집에서 나와 그 동물답게 한 가지를 한다. 동물은 앱의 낱말 그림 한 장이라 다리를 움직이지 않고 종이 인형처럼 통째로 뛴다.
// 울음소리는 녹음이 없어 넣지 않는다.
import type { Container, Sprite, Texture } from 'pixi.js'
import { fitStage } from '../castle/gate-scene'
import { pipMaker } from '../castle/pip-actor'
import { SequencePlayer, type Sequence, type Step } from '../castle/sequence'
import { paced } from '../voice-window'
import { EASE, Tweens } from '../castle/tweens'
import { ambientScale, seeded, type Feature } from '../core'
import type { ShellHandle, ShellHooks, ShellIO } from '../MomentShell'
import type { SceneContext } from '../PixiStage'
import sequences from './animals-sequences.json'
import { makeAnimalsKit, type AnimalsArt } from './parts'
import { animalArt, animalRig } from '../rig/animal-rig'
import { grounded, groundPair, oneSheet, wordUrl } from '../world/ground'
import { pictureTexture } from '../picture'

export const ANIMALS = ['horse', 'cow', 'bird', 'fish', 'mouse', 'cat', 'dog', 'bear'] as const
export type AnimalName = (typeof ANIMALS)[number]
/** 나는 새는 날개를 편 그림, 앉는 가지는 앉은 새 그림에서 떼어 낸 가지(make-games.py) */
const BIRD_FLY = '/kids/papercut/anime/item/prop-door-bird.webp', BIRD_BRANCH = '/kids/papercut/anime/game/branch.webp', BIRD_BRANCH_OF = 338
/** 하늘과 들판은 날씨 무대의 그림을 같이 쓴다 */
export type AnimalsAssets = { atlas: string; sky: string; field: string; pipSheet: string; pipSit: string; pipCheer: string }
export const ANIMALS_SEQUENCES = sequences as Record<keyof typeof sequences, Sequence>
export const GROUND = 606
/** 연못의 물낯. 물고기는 이 위만 보인다 */
export const WATER = 640
/** 새 그림에서 가지·발·잎을 뺀 몸(그림 안 0~1) — 날 때는 이만큼만 보이고, 앉으면 가지까지 다 보인다 */
export const BIRD_BODY = [[0, 0], [1, 0], [1, 0.54], [0.755, 0.56], [0.735, 0.7], [0.66, 0.735], [0, 0.735]] as const

const arc = (k: number) => Math.sin(Math.PI * Math.min(1, Math.max(0, k))), lerp = (a: number, b: number, k: number) => a + (b - a) * k
/** n 번 폴짝: 0→1 사이의 높이(0~1) */
export const hops = (k: number, n: number) => Math.abs(Math.sin(Math.PI * n * Math.min(1, Math.max(0, k))))

export async function buildAnimalsScene(ctx: SceneContext, io: ShellIO, input: { assets: AnimalsAssets; animal: AnimalName; picture: string }): Promise<ShellHandle> {
  const { PIXI, root, size, reduced } = ctx
  /* 새 그림의 동물은 한 장으로 그린 것이 온몸으로 움직인다(발끝이 원점) */ const drawn = wordUrl(input.animal), wings = drawn && input.animal === 'bird' ? BIRD_FLY : null, A = grounded(input.assets), who = input.animal, urls = [A.atlas, A.sky, A.field, A.pipSheet, A.pipSit, A.pipCheer, input.picture, ...(drawn ? [drawn] : [animalArt(input.animal)]), ...(wings ? [wings, BIRD_BRANCH] : [])]
  await PIXI.Assets.load(urls)
  const tex = (u: string) => PIXI.Assets.get<Texture>(u), tw = new Tweens(reduced), rnd = seeded(71), kit = makeAnimalsKit(PIXI, tex(A.atlas))
  const { sky, field } = groundPair(PIXI, tex(A.sky), tex(A.field))
  const world = new PIXI.Container(), back = new PIXI.Container(), mid = new PIXI.Container(), front = new PIXI.Container(), fx = new PIXI.Container()
  root.addChild(sky, field, world); const flat = oneSheet(ctx, [sky, field]); world.addChild(back, mid, front, fx)
  const put = <T extends Container>(to: Container, s: T, x: number, y: number) => { s.position.set(x, y); to.addChild(s); return s }
  const shadowAt = (to: Container, x: number, y: number, w: number) => put(to, new PIXI.Graphics().ellipse(0, 0, w, 10).fill({ color: 0x2c4a1c, alpha: 0.28 }), x, y)
  const prop = (to: Container, art: AnimalsArt, x: number, y = GROUND, w = 0) => { if (w) shadowAt(to, x, y + 2, w); return put(to, kit.sprite(art, 0.5, 1), x, y) }

  const pip = pipMaker(PIXI, { sheet: tex(A.pipSheet), sit: tex(A.pipSit), cheer: tex(A.pipCheer) }, reduced)(190)
  const feet = { x: 170, y: GROUND + 14 }, shade = shadowAt(back, feet.x, feet.y + 3, 50); put(back, pip.view, feet.x, feet.y)

  // ── 주인공 ──
  const H = who === 'mouse' ? 214 : who === 'bird' ? 250 : who === 'horse' || who === 'cow' ? 330 : 290
  const whole = () => { const t = pictureTexture(PIXI, tex(drawn!), { src: drawn! }), view = new PIXI.Container(), s = new PIXI.Sprite(t), k = H / Math.max(t.width, t.height); s.anchor.set(0.5, 1); s.scale.set(k); view.addChild(s); return { view, height: t.height * k } }
  const actor = drawn ? whole() : animalRig(PIXI, who, tex(animalArt(who)), H)
  const hero = new PIXI.Container(), body = actor.view, under = shadowAt(mid, 0, GROUND + 26, H * 0.32)
  hero.addChild(body); mid.addChild(hero); hero.visible = under.visible = false
  /** 땅에서 lift 만큼 떠 있는 모습. s = 멀고 가까움, r = 기울기, sq = 눌림(1 = 그대로) */
  const pose = (x: number, floor: number, lift: number, s = 1, r = 0, sq = 1) => {
    hero.visible = true; hero.position.set(x, floor - lift); hero.scale.set(s * (2 - sq), s * sq); hero.rotation = r
    under.visible = true; under.position.set(x, floor + 2); under.scale.set(s * (1 - Math.min(0.5, lift / 500))); under.alpha = Math.max(0.15, 1 - lift / 260)
  }
  const FLOOR = GROUND + 24

  const off = new Set<Feature>(), bits: { s: Sprite; vx: number; vy: number; g: number; spin: number; life: number; max: number }[] = []
  const burst = (art: AnimalsArt, x: number, y: number, n: number, up: number, spread = 60, g = 520) => {
    if (reduced) return
    if (off.has('particles')) n = Math.ceil(n / 2)
    for (let i = 0; i < n; i++) { const s = put(fx, kit.sprite(art), x + (rnd() - 0.5) * spread, y); s.scale.set(s.scale.x * (0.6 + rnd() * 0.7)); bits.push({ s, vx: (rnd() - 0.5) * 260, vy: -up * (0.5 + rnd() * 0.7), g, spin: (rnd() - 0.5) * 6, life: 0, max: 0.9 }) }
  }
  /** 0→1 로 가며 이 값을 처음 지날 때 한 번만 */
  const marks = new Set<string>()
  const once = (id: string, k: number, at: number, f: () => void) => { if (k >= at && !marks.has(id)) { marks.add(id); f() } }

  /** 집에서 앞으로 나온다: 문 안(작게) → 앞(제 크기), n 번 폴짝 */
  const emerge = (from: number, to: number, n: number, high: number) => (k: number) => { const s = lerp(0.5, 1, Math.min(1, k * 1.3)); pose(lerp(from, to, k), lerp(GROUND - 6, FLOOR, k), high * hops(k, n) * s, s, 0.05 * Math.sin(Math.PI * n * k)) }
  type Play = { home?: Container; come: (k: number) => void; act: (k: number) => void }
  const plays: Record<AnimalName, () => Play> = {
    horse: () => { // 달려와 울타리를 뛰어넘는다
      prop(front, 'fence', 800, GROUND + 34, 150)
      // Accepted hoof pieces have no attached ground shadow; do not clip their feet.
      return { come: k => { pose(lerp(1480, 1060, k), FLOOR - 12, 46 * hops(k, 3), 1, 0.07 * Math.sin(k * 3 * 2 * Math.PI)); for (const [i, m] of [0.33, 0.66, 1].entries()) once(`g${i}`, k, m, () => burst('dust', hero.x + 90, FLOOR - 8, 4, 70, 50, 0)) },
        act: k => { const j = Math.min(1, k / 0.72); pose(lerp(1060, 480, j), FLOOR - 12, 210 * arc(j), 1, 0.3 * Math.cos(Math.PI * j) * arc(Math.min(1, j * 1.02) || 0.001)); once('land', k, 0.72, () => burst('dust', 480, FLOOR - 8, 8, 90, 180, 0)) } }
    },
    cow: () => { // 외양간에서 나와 풀을 먹는다
      const home = prop(back, 'barn', 470, GROUND, 150), hay = prop(mid, 'hay', 930, FLOOR + 2, 92), h0 = hay.scale.y
      return { home, come: emerge(470, 772, 3, 26), act: k => { const n = Math.max(0, Math.sin(k * 3 * 2 * Math.PI)); pose(772, FLOOR, 0, 1, 0.26 * n); hay.scale.set(h0 * (1 - 0.12 * k), h0 * (1 - 0.34 * k)); for (const [i, m] of [0.12, 0.45, 0.78].entries()) once(`e${i}`, k, m, () => burst('bitA', 890, FLOOR - 90, 6, 120)) } }
    },
    bird: () => { // 날아와 가지에 앉는다
      prop(back, 'tree', 640, GROUND + 6, 96)
      const seat = { x: 640 + 16 + H * 0.36, y: GROUND - 150 }
      // The new bird has separate feet/wings and no baked-in branch. Use the existing tree.
      let flying: Sprite | null = null
      if (wings) { flying = new PIXI.Sprite(tex(wings)); flying.anchor.set(0.5, 1); flying.scale.set((H * 1.05) / flying.texture.height); hero.addChild(flying); body.visible = false; const twig = new PIXI.Sprite(tex(BIRD_BRANCH)), k = H / BIRD_BRANCH_OF; twig.anchor.set(0.5, 1); twig.scale.set(k); put(back, twig, seat.x, seat.y) }
      const perch = (on: boolean) => { if (flying) { flying.visible = !on; body.visible = on } }
      const fly = (x: number, y: number, k: number, r: number) => { perch(false); if (flying && Math.abs(x - hero.x) > 0.5) flying.scale.x = Math.abs(flying.scale.x) * (x < hero.x ? -1 : 1); hero.visible = true; under.visible = false; const f = Math.sin(k * 60); hero.position.set(x, y); hero.scale.set(1 + 0.05 * f, 1 - 0.09 * f); hero.rotation = r }
      return { come: k => fly(lerp(-140, 1040, k), 330 - 130 * Math.sin(k * 1.7 * Math.PI) - 20 * Math.sin(k * 26), k, -0.16 * Math.cos(k * 1.7 * Math.PI)),
        act: k => { const j = Math.min(1, k / 0.7), a = -0.35 * Math.PI + 1.5 * Math.PI * j; if (j < 1) { fly(lerp(1040 + 110 * (Math.cos(a) - Math.cos(-0.35 * Math.PI)), seat.x, j * j), lerp(330 - 130 * Math.sin(1.7 * Math.PI) - 110 * arc(j), seat.y, j * j), k, 0.1 * (1 - j)); return } const s = Math.sin(((k - 0.7) / 0.3) * Math.PI); perch(true); hero.position.set(seat.x, seat.y); hero.rotation = 0; hero.scale.set(1 + 0.08 * s, 1 - 0.1 * s) } }
    },
    fish: () => { // 연못에서 뛰어오른다. 왼쪽을 보는 그림이라 왼쪽으로 뛴다
      put(back, kit.sprite('pondBack'), 780, WATER); put(front, kit.sprite('pondFront'), 780, WATER); body.y = actor.height / 2
      const clip = new PIXI.Graphics().rect(-2000, -2000, 5000, 2000 + WATER + 6).fill(0xffffff); mid.addChild(clip); hero.mask = clip
      const leap = (x0: number, x1: number, high: number) => (k: number) => { hero.visible = true; under.visible = false; hero.position.set(lerp(x0, x1, k), WATER + 150 - (high + 150) * arc(k)); hero.rotation = 0.95 * Math.cos(Math.PI * k) }
      const one = leap(930, 660, 170), two = leap(940, 700, 290)
      const splash = (x: number) => burst('drop', x, WATER - 6, 12, 380, 110)
      return { come: k => { one(k); once('s0', k, 0.12, () => splash(920)); once('s1', k, 0.88, () => splash(670)) },
        act: k => { const j = Math.min(1, k / 0.8); if (j < 1) { two(j); once('s2', j, 0.1, () => splash(930)); once('s3', j, 0.9, () => splash(710)) } else { const r = (k - 0.8) / 0.2; hero.position.set(740, WATER + 90 - 140 * EASE.out(r)); hero.rotation = 0.16 * (1 - r) } } }
    },
    mouse: () => { // 구멍에서 나와 치즈를 갉아먹는다
      const home = prop(back, 'stump', 960, GROUND, 116), whole = prop(mid, 'cheese', 440, FLOOR, 70), bitten = prop(mid, 'cheeseBit', 440, FLOOR); bitten.visible = false; whole.scale.x *= -1; bitten.scale.x *= -1
      return { home, come: emerge(960, 556, 6, 34), act: k => { pose(556 - 14 * hops(k, 4), FLOOR, 0, 1, -0.2 * hops(k, 4)); once('b', k, 0.3, () => { whole.visible = false; bitten.visible = true; burst('bitA', 500, FLOOR - 50, 8, 160) }); once('b2', k, 0.7, () => burst('bitA', 500, FLOOR - 40, 6, 130)) } }
    },
    cat: () => { // 덤불 뒤에서 튀어나와 털실 공을 덮친다
      const home = prop(front, 'bush', 940, GROUND + 30, 116), yarn = put(front, kit.sprite('yarn'), 430, FLOOR - 40)
      const roll = (x: number, y = 0) => { yarn.position.set(x, FLOOR - 40 - y); yarn.rotation = (x - 430) / 53 }
      return { home, come: k => { if (k < 0.35) { const j = k / 0.35; const s = lerp(0.46, 0.92, EASE.out(j)); pose(940, GROUND + 10, 74 * EASE.out(j), s); under.visible = false; return } const j = (k - 0.35) / 0.65; pose(lerp(940, 690, j), lerp(GROUND + 10, FLOOR, j), lerp(74, 0, j) + 150 * arc(j), lerp(0.92, 1, j), -0.18 * arc(j)); roll(lerp(430, 520, j)) },
        act: k => { const n = hops(k, 2); pose(lerp(690, 640, Math.min(1, k * 1.6)), FLOOR, 90 * n, 1, -0.1 * n, 1 - 0.08 * (1 - n) * arc(k)); roll(lerp(520, 500, k) - 40 * arc(k), 34 * hops(k, 2) * (1 - k)); for (const [i, m] of [0.5, 0.98].entries()) once(`p${i}`, k, m, () => burst('bitC', 520, FLOOR - 60, 5, 150)) } }
    },
    dog: () => { // 제 집에서 나와 핍이 던진 공을 받는다
      const home = prop(back, 'dogHouse', 960, GROUND, 136), ball = put(front, kit.sprite('ball'), 236, FLOOR - 60)
      return { home, come: emerge(960, 660, 3, 40), act: k => { const j = Math.min(1, k / 0.5); once('throw', k, 0, () => { if (!reduced) pip.cell(3) }); if (j < 1) { ball.position.set(lerp(236, 652, j), lerp(FLOOR - 60, FLOOR - 146, j) - 190 * arc(j)); ball.rotation = 9 * j; pose(660, FLOOR, 100 * Math.max(0, Math.sin((j - 0.45) / 0.55 * Math.PI / 2)), 1, -0.05); return } const r = (k - 0.5) / 0.5, l = 100 * (1 - EASE.in(Math.min(1, r * 2))) + 26 * hops(Math.max(0, r - 0.5) * 2, 2); pose(660, FLOOR, l); ball.position.set(652, FLOOR - 46 - l); once('got', k, 0.5, () => burst('bitB', 660, FLOOR - 250, 10, 200, 120)) } }
    },
    bear: () => { // 굴에서 어슬렁 나와 열매를 따 먹는다
      const home = prop(back, 'cave', 950, GROUND, 170); prop(mid, 'bush', 400, FLOOR - 4, 110)
      const berries = ([[356, 92], [398, 116], [446, 88], [420, 56], [370, 50]] as const).map(([x, y]) => { const s = put(mid, kit.sprite('berry'), x, FLOOR - y); s.scale.set(s.scale.x * 1.15); return { s, x, y: FLOOR - y } })
      return { home, come: k => { const s = lerp(0.5, 1, Math.min(1, k * 1.3)); pose(lerp(950, 590, k), lerp(GROUND - 6, FLOOR, k), 10 * hops(k, 4) * s, s, 0.11 * Math.sin(k * 4 * Math.PI)) },
        act: k => { pose(590, FLOOR, 0, 1, 0.06 * Math.sin(k * 6 * Math.PI), 1 - 0.03 * hops(k, 3)); berries.slice(0, 3).forEach((b, i) => { const j = Math.min(1, Math.max(0, (k - 0.05 - i * 0.28) / 0.3)); b.s.position.set(lerp(b.x, 582, j), lerp(b.y, FLOOR - 172, j) - 60 * arc(j)); b.s.visible = j < 1; mid.addChild(b.s); once(`m${i}`, j, 1, () => burst('bitC', 582, FLOOR - 166, 4, 110, 30)) }) } }
    },
  }
  const play = plays[who]()

  const over = (instant: boolean, dur: number, on: (k: number) => void, ease: (t: number) => number = EASE.linear) => { if (instant) on(1); else { on(ease(0)); void tw.run(dur, on, ease) } }
  const perform = (s: Step, instant: boolean, hooks: ShellHooks) => {
    if (!instant && s.sound) hooks.sound(s.sound)
    switch (`${s.part}.${s.move}`) {
      case 'line.say': if (!instant) hooks.say(); break
      case 'pip.look': pip.set('stand'); pip.cue?.('point'); break
      case 'pip.cheer': pip.cheer(); if (!instant) void tw.run(0.45, k => { pip.view.y = feet.y - 40 * Math.sin(Math.PI * k) }, EASE.linear); break
      case 'home.stir': if (play.home && !instant) { const h = play.home, sx = h.scale.x, sy = h.scale.y; void tw.run(0.3, k => { h.scale.set(sx * (1 + 0.03 * Math.sin(k * 4 * Math.PI) * (1 - k)), sy * (1 - 0.05 * Math.sin(k * 4 * Math.PI) * (1 - k))) }, EASE.linear) } break
      case 'animal.come': over(instant, 0.82, play.come); break
      case 'animal.act': over(instant, 1.05, play.act); break
    }
  }
  const relayout = (w: number, h: number) => {
    const fit = fitStage(w, h)
    world.position.set(fit.x, fit.y); world.scale.set(fit.scale)
    let z = Math.max(w / 1500, h / 900, fit.scale * 1.05), y = fit.y + 548 * fit.scale
    if (y - 558 * z > 0) y = 558 * z
    if (y + 342 * z < h) z = Math.max(z, (h - y) / 342)
    for (const s of [sky, field]) { s.scale.set(z); s.position.set(w / 2, y) } flat.print(w, h)
    io.onFit(fit)
  }
  const s0 = size(); relayout(s0.w, s0.h)
  let player: SequencePlayer | null = null
  return {
    urls, used: () => ['animal', ...kit.used()], ambient: reduced ? [] : ['breath'], probe: () => ({ ambientScale: ambientScale(io.listening(), reduced), particles: bits.length }),
    shed(f) { off.add(f) }, resize: relayout, destroy() { flat.clear(); tw.clear(); player = null },
    tick(dt, now) {
      tw.advance(dt); player?.advance(dt); pip.tick(dt, now); shade.alpha = Math.max(0.25, 1 - (feet.y - pip.view.y) / 160)
      for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.life += dt; if (b.life >= b.max) { b.s.destroy(); bits.splice(i, 1); continue } b.vy += b.g * dt; b.s.x += b.vx * dt; b.s.y += b.vy * dt; b.s.rotation += b.spin * dt; b.s.alpha = 1 - (b.life / b.max) ** 2 }
    },
    play(name, hooks) { return new Promise<void>(res => { const q = ANIMALS_SEQUENCES[name as keyof typeof sequences]; if (!q) { res(); return } player = new SequencePlayer(paced(q, io.voice?.()), (s, i) => perform(s, i, hooks), () => { player = null; res() }) }) },
    skip() { if (player) { tw.finish(); player.skip() } },
  }
}
