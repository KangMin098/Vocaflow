// apps/web/src/components/kids/papercut/motion/weather/weather-scene.ts
// 날씨 한 무대 — 같은 들판에서 하늘빛 · 구름 · 해와 달 · 비 · 눈 · 바람만 바뀐다. hot / cold 는 물건 앞에 선 핍의 몸짓으로 가른다.
// 낱말을 다 들려준 뒤(가장 긴 말 0.83초) 움직인다.
import type { Container, Sprite, Texture } from 'pixi.js'
import { fitStage } from '../castle/gate-scene'
import { pipMaker } from '../castle/pip-actor'
import { SequencePlayer, type Sequence, type Step } from '../castle/sequence'
import { paced } from '../voice-window'
import { EASE, Tweens } from '../castle/tweens'
import { ambientScale, seeded, type Feature } from '../core'
import { artFoot } from '../machine/machine-scene'
import type { ShellHandle, ShellHooks, ShellIO } from '../MomentShell'
import type { SceneContext } from '../PixiStage'
import { makeWeatherKit } from './parts'
import sequences from './weather-sequences.json'
import { animeNow } from '../world/anime'
import { gameUrl, grounded, groundPair, inked } from '../world/ground'

export type WeatherAssets = { atlas: string; sky: string; field: string; snowField: string; pipSheet: string; pipSit: string; pipCheer: string }
export const WEATHER_SEQUENCES = sequences as Record<keyof typeof sequences, Sequence>
export type WeatherName = keyof typeof sequences
/** 그 낱말의 그림이 있어야 하는 것(앱의 낱말 그림을 그대로 쓴다)과 무대 그림만으로 되는 것 */
export const NEEDS_PICTURE = ['sun', 'moon', 'star', 'hot', 'cold'] as const
export type WeatherInput = { assets: WeatherAssets } & ({ word: (typeof NEEDS_PICTURE)[number]; picture: string } | { word: 'rain' | 'snow' | 'wind'; picture?: undefined })
export const GROUND = 606
/** 하늘 · 들판 · 핍에 곱하는 빛깔 */
export const TONES = { clear: [0xffffff, 0xffffff, 0xffffff], dull: [0xc9d3da, 0xd5dbd6, 0xffffff], grey: [0x9fb0bd, 0xa9b8b0, 0xe6edf2], night: [0x4d57a0, 0x6a76a8, 0xcfd2f2], snowy: [0xd4dde6, 0xffffff, 0xffffff], icy: [0xbccbe6, 0xc6d6e6, 0xdbe6ff] } as const
type Tone = keyof typeof TONES
export const mix = (a: number, b: number, k: number) => [16, 8, 0].reduce((o, sh) => o | (Math.round(((a >> sh) & 255) + (((b >> sh) & 255) - ((a >> sh) & 255)) * Math.min(1, Math.max(0, k))) << sh), 0)
/** 자막이 놓이는 자리(위 가운데). 해·달·별은 여기를 비켜 뜬다 */
export const CAPTION = { left: 500, right: 780, bottom: 150 } as const
export const ORB = { x: 900, y: 270, sun: 290, moon: 250 } as const
export const STARS = [[900, 262, 230], [440, 236, 96], [1100, 190, 104], [680, 336, 74], [1060, 372, 80]] as const
export const THING = { x: 800, stop: 590, back: 452 } as const

export async function buildWeatherScene(ctx: SceneContext, io: ShellIO, input: WeatherInput): Promise<ShellHandle> {
  const { PIXI, root, size, reduced } = ctx
  const W = input.word, A = W === 'snow' && !animeNow() ? inked(input.assets) : grounded(input.assets), snowUrl = gameUrl(A.snowField), urls = [A.atlas, A.sky, A.field, ...(W === 'snow' ? [snowUrl] : []), A.pipSheet, A.pipSit, A.pipCheer, ...(input.picture ? [input.picture] : [])]
  await PIXI.Assets.load(urls)
  const tex = (u: string) => PIXI.Assets.get<Texture>(u), tw = new Tweens(reduced), rnd = seeded(61), kit = makeWeatherKit(PIXI, tex(A.atlas))
  // 하늘 그림(1500×900)과 들판(380줄부터)은 같은 자리에 겹친다. 해·달은 그 사이에서 뜬다
  const { sky, field } = groundPair(PIXI, tex(A.sky), tex(A.field)), white = W === 'snow' ? new PIXI.Sprite(tex(snowUrl)) : null
  if (white) white.anchor.set(0.5, (558 - 380) / 520)
  const high = new PIXI.Container(), world = new PIXI.Container(), back = new PIXI.Container(), actors = new PIXI.Container(), front = new PIXI.Container(), fx = new PIXI.Container()
  root.addChild(sky, high, field); if (white) { white.alpha = 0; root.addChild(white) } root.addChild(world); world.addChild(back, actors, front, fx)
  const put = <T extends Container>(to: Container, s: T, x: number, y: number) => { s.position.set(x, y); to.addChild(s); return s }
  const picture = (w: number, ax = 0.5, ay = 0.5) => { const t = tex(input.picture as string), s = new PIXI.Sprite(t); s.anchor.set(ax, ay); s.scale.set(w / Math.max(t.width, t.height)); return s }
  const shadow = (to: Container, x: number, y: number, w: number) => put(to, new PIXI.Graphics().ellipse(0, 0, w, 9).fill({ color: 0x2c4a1c, alpha: 0.26 }), x, y)

  // ── 꽃 ──
  const blooms: { view: Container; head: Sprite; unit: number; seed: number }[] = []
  for (const [x, y, k, art] of [[866, 622, 0.9, 'bloomA'], [948, 640, 1.05, 'bloomB'], [1036, 618, 0.85, 'bloomA'], [214, 628, 0.95, 'bloomB'], [130, 646, 1.05, 'bloomA']] as const) {
    if (W === 'hot' || W === 'cold' || W === 'snow' || (W === 'wind' && x > 500)) break
    const view = put(back, new PIXI.Container(), x, y), head = kit.sprite(art); view.scale.set(k); view.addChild(kit.sprite('stem', 0.5, 1)); head.y = -96; view.addChild(head)
    blooms.push({ view, head, unit: head.scale.x, seed: x }); if (W === 'sun') head.scale.set(head.scale.x * 0.36)
  }

  // ── 핍 ──
  const pip = pipMaker(PIXI, { sheet: tex(A.pipSheet), sit: tex(A.pipSit), cheer: tex(A.pipCheer) }, reduced)(206)
  const feet = { x: W === 'hot' || W === 'cold' ? 330 : 430, y: GROUND }
  const shade = shadow(actors, feet.x, GROUND + 3, 54); put(actors, pip.view, feet.x, feet.y)
  const brolly = kit.sprite('umbrella', 0.5, 0.94), hand = put(actors, new PIXI.Container(), feet.x + 72, GROUND - 78); hand.addChild(brolly); brolly.visible = false

  // ── 하늘에 걸리는 것 ──
  const strings = put(high, new PIXI.Graphics(), 0, 0)
  const orb = W === 'sun' || W === 'moon' ? put(high, new PIXI.Container(), ORB.x, 770) : null, halo = kit.sprite('glow')
  if (orb) { halo.blendMode = 'add'; halo.alpha = 0; halo.scale.set(W === 'sun' ? 7.5 : 5); orb.addChild(halo, picture(W === 'sun' ? ORB.sun : ORB.moon)) }
  const stars = W === 'star' ? STARS.map(([x, y, w], i) => ({ s: put(high, picture(w), x, -200), x, y, w, i, k: 0 })) : []
  type Puffy = { s: Sprite; x: number; y: number; to: number; k: number; seed: number }
  const clouds: Puffy[] = []
  const cloud = (art: 'cloudWhite' | 'cloudGrey', x: number, y: number, u: number, to: number) => { const s = put(high, kit.sprite(art), x, y); s.scale.set(s.scale.x * u); clouds.push({ s, x, y, to, k: 0, seed: x }) }
  if (W === 'sun') { cloud('cloudGrey', 560, 232, 1.05, -900); cloud('cloudGrey', 960, 222, 1.1, 900); cloud('cloudWhite', 760, 292, 0.95, 940) }
  else if (W === 'rain') { cloud('cloudGrey', 450, 178, 1.15, 0); cloud('cloudGrey', 930, 150, 1.0, 0); cloud('cloudGrey', 700, 210, 1.3, 0) }
  else if (W === 'wind') { cloud('cloudWhite', 300, 150, 0.8, 760); cloud('cloudWhite', 900, 210, 0.62, 760) }
  else if (W === 'hot' || W === 'cold') { cloud('cloudWhite', 260, 160, 0.62, 0); cloud('cloudWhite', 1030, 130, 0.72, 0) }

  // ── 비 · 눈 ──
  type Fall = { s: Sprite; v: number; x: number; y: number; sway: number }
  const fall: Fall[] = [], N = reduced ? 26 : W === 'rain' ? 46 : 54
  let pour = 0
  if (W === 'rain' || W === 'snow') for (let i = 0; i < N; i++) {
    const s = kit.sprite(W === 'rain' ? 'drop' : 'flake'); s.scale.set(s.scale.x * (W === 'rain' ? 0.62 + rnd() * 0.4 : 0.42 + rnd() * 0.62)); s.alpha = 0; fx.addChild(s)
    fall.push({ s, x: -60 + (1400 * (i + rnd())) / N, y: rnd() * 640, v: W === 'rain' ? 640 + rnd() * 220 : 110 + rnd() * 90, sway: rnd() * 6 })
  }
  const puddles = W === 'rain' ? ([[760, 652, 1], [980, 690, 0.7], [240, 684, 0.66]] as const).map(([x, y, k]) => { const s = put(back, kit.sprite('puddle'), x, y); s.scale.set(0); return { s, k: k * kit.unit } }) : []

  // ── 바람 ──
  const mill = W === 'wind' ? put(back, new PIXI.Container(), 850, GROUND) : null, wheel = kit.sprite('wheel')
  const gusts: { s: Sprite; y: number; d: number }[] = [], leaves: { s: Sprite; y: number; d: number; a: number }[] = []
  if (mill) {
    shadow(mill, 0, 3, 36); mill.addChild(kit.sprite('stick', 0.5, 1)); wheel.y = -300; wheel.scale.set(kit.unit * 1.25); mill.addChild(wheel)
    for (const [y, d] of [[196, 0], [330, 0.28], [452, 0.12]] as const) { const s = kit.sprite('gust'); s.alpha = 0; s.scale.set(s.scale.x * 1.35); fx.addChild(s); gusts.push({ s, y, d }) }
    for (let i = 0; i < 9; i++) { const s = kit.sprite((['leafA', 'leafB', 'leafC'] as const)[i % 3]); s.visible = false; fx.addChild(s); leaves.push({ s, y: 200 + ((i * 97) % 340), d: (i * 0.37) % 1, a: rnd() * 6 }) }
  }
  let blow = 0, spin = 0

  // ── hot / cold: 그루터기 위의 물건 ──
  const thing = W === 'hot' || W === 'cold' ? picture(236, 0.5, artFoot(tex(input.picture as string))) : null, wash = kit.sprite('glow')
  if (thing) { shadow(back, THING.x, GROUND + 6, 128); put(back, kit.sprite('stump', 0.5, 1), THING.x, GROUND + 6); wash.scale.set(6.5); wash.alpha = 0; wash.tint = 0xff8a3c; put(back, wash, THING.x, GROUND - 190); put(back, thing, THING.x, GROUND - 74) }

  const off = new Set<Feature>(), bits: { s: Sprite; vx: number; vy: number; g: number; life: number; max: number; grow: number }[] = []
  const puff = (art: 'puff' | 'flake', x: number, y: number, n: number, up: number, tint = 0xffffff) => {
    if (reduced) return // 김과 서리는 뜻이라, 느린 기기에서도 줄이지 않고 수만 던다
    if (off.has('particles')) n = Math.ceil(n / 2)
    for (let i = 0; i < n; i++) { const s = put(fx, kit.sprite(art), x + (rnd() - 0.5) * (art === 'flake' ? 520 : 120), y + (art === 'flake' ? rnd() * 150 : 0)); s.tint = tint; s.scale.set(s.scale.x * (0.6 + rnd() * 0.8) * (art === 'flake' ? 1.05 : 1.5)); bits.push({ s, vx: (rnd() - 0.5) * 90, vy: -up * (0.6 + rnd() * 0.7), g: 0, life: 0, max: 1.1, grow: art === 'puff' ? 1.1 : 0 }) }
  }
  let shiver = 0
  const tone = { from: 'clear' as Tone, to: 'clear' as Tone }
  const paint = (k: number) => { const [s0, f0, p0] = TONES[tone.from], [s1, f1, p1] = TONES[tone.to]; sky.tint = mix(s0, s1, k); field.tint = mix(f0, f1, k); back.tint = mix(f0, f1, k); if (!shiver) pip.body.tint = mix(p0, p1, k); if (white) white.alpha = k }
  tone.from = W === 'sun' ? 'dull' : 'clear'; tone.to = tone.from; paint(0); if (white) white.alpha = 0
  const over = (instant: boolean, dur: number, on: (k: number) => void, ease: (t: number) => number = EASE.out) => { if (instant) on(1); else { on(ease(0)); void tw.run(dur, on, ease) } }
  let bouncing = false
  const shake = put(actors, new PIXI.Graphics(), 0, 0) // 떨림 줄: 핍 양옆의 꼬불한 종이 줄
  const skyTo = (t: Tone, instant: boolean, dur: number) => { tone.to = t; over(instant, dur, paint, EASE.inOut) }
  const walk = (instant: boolean, to: number, dur: number) => { const x0 = pip.view.x; over(instant, dur, k => { pip.view.x = shade.x = x0 + (to - x0) * k }, EASE.inOut) }
  const perform = (s: Step, instant: boolean, hooks: ShellHooks) => {
    if (!instant && s.sound) hooks.sound(s.sound)
    switch (`${s.part}.${s.move}`) {
      case 'line.say': if (!instant) hooks.say(); break
      case 'pip.look': pip.set('stand'); break
      case 'pip.cheer': bouncing = true; pip.cheer(); if (!instant) void tw.run(0.45, k => { pip.view.y = feet.y - 40 * Math.sin(Math.PI * k) }, EASE.linear); break
      case 'sky.clear': skyTo('clear', instant, 0.9); break
      case 'sky.night': skyTo('night', instant, 0.7); break
      case 'sky.grey': skyTo('grey', instant, 0.6); break
      case 'sky.snowy': skyTo('snowy', instant, 1.6); break
      case 'clouds.part': for (const c of clouds) over(instant, 0.95, k => { c.k = k }, EASE.inOut); break
      case 'clouds.come': for (const c of clouds) over(instant, 0.5, k => { c.k = k }, EASE.back); break
      case 'light.rise': if (orb) over(instant, 0.95, k => { orb.y = 770 - (770 - ORB.y) * k; halo.alpha = 0.6 * Math.min(1, k) }, EASE.back); break
      case 'stars.lower': for (const t of stars) { if (instant) t.k = 1; else void tw.run(0.75, k => { t.k = k }, EASE.back, t.i * 0.14) } break
      case 'flowers.open': for (const b of blooms) over(instant, 0.5, k => b.head.scale.set(b.unit * (0.36 + 0.64 * k)), EASE.back); break
      case 'rain.fall': over(instant, 0.35, k => { pour = k }); for (const p of puddles) over(instant, 1.2, k => p.s.scale.set(p.k * k)); break
      case 'snow.fall': over(instant, 0.5, k => { pour = k }); break
      case 'pip.umbrella': pip.cell(3); brolly.visible = true; over(instant, 0.35, k => { brolly.scale.set(kit.unit * (0.24 + 0.76 * k), kit.unit * (0.8 + 0.2 * k)) }, EASE.back); break
      case 'wind.blow': over(instant, 0.5, k => { blow = k }); if (!instant) pip.cell(2); break
      case 'pip.near': if (!instant) pip.set('walk'); walk(instant, THING.stop, 0.55); if (!instant) void tw.wait(0.56).then(() => { if (!bouncing) pip.cell(3) }); break
      case 'thing.steam': over(instant, 0.4, k => { wash.alpha = 0.75 * k }); if (!instant) for (const d of [0.01, 0.2, 0.42, 0.7, 0.95]) void tw.wait(d).then(() => puff('puff', THING.x, GROUND - 290, 5, 150)); break
      case 'thing.frost': skyTo('icy', instant, 0.5); if (!instant) for (const d of [0.01, 0.2, 0.4, 0.6, 0.8, 1]) void tw.wait(d).then(() => puff('flake', THING.x - 110, GROUND - 400, 5, -110)); break
      // 닿기 전에 물러난다 — 뜨거운 것을 만지는 모습은 보이지 않는다
      case 'pip.jump-back': bouncing = true; if (!instant) pip.cell(9); { const x0 = THING.stop; over(instant, 0.42, k => { pip.view.x = shade.x = x0 + (THING.back - x0) * k; pip.view.y = feet.y - 74 * Math.sin(Math.PI * k); pip.body.tint = mix(0xffffff, 0xffc2ad, k) }, EASE.linear) } if (instant) pip.set('stand'); else void tw.wait(0.44).then(() => pip.set('stand')); break
      case 'pip.shiver': bouncing = true; pip.cell(14); over(instant, 1.1, k => { shiver = k < 1 || instant ? 1 : 0; pip.body.tint = mix(0xffffff, 0xc9d8ff, Math.min(1, k * 2.5)) }, EASE.linear); break
    }
  }
  const relayout = (w: number, h: number) => {
    const fit = fitStage(w, h)
    for (const c of [world, high]) { c.position.set(fit.x, fit.y); c.scale.set(fit.scale) }
    let u = Math.max(w / 1500, h / 900, fit.scale * 1.05), y = fit.y + 548 * fit.scale
    if (y - 558 * u > 0) y = 558 * u
    if (y + 342 * u < h) u = Math.max(u, (h - y) / 342)
    for (const s of [sky, field, white]) if (s) { s.scale.set(u); s.position.set(w / 2, y) }
    io.onFit(fit)
  }
  const s0 = size(); relayout(s0.w, s0.h)
  let player: SequencePlayer | null = null
  return {
    urls, used: () => kit.used(), ambient: reduced ? [] : ['clouds', 'breath', ...(fall.length ? ['fall'] : [])], probe: () => ({ ambientScale: ambientScale(io.listening(), reduced), particles: bits.length + (pour > 0 ? fall.length : 0) }),
    shed(f) { off.add(f) }, resize: relayout, destroy() { tw.clear(); player = null },
    tick(dt, now) {
      tw.advance(dt); player?.advance(dt)
      const calm = ambientScale(io.listening(), reduced), go = reduced ? 0 : 1
      for (const c of clouds) { c.s.x = c.x + c.to * (W === 'wind' ? blow * Math.min(1, spin * 0.02) : c.k) + Math.sin(now * 0.5 + c.seed) * 6 * calm; c.s.y = c.y - (W === 'rain' ? 460 * (1 - c.k) : 0) }
      // 별은 하늘에서 실에 매달려 내려온다
      if (stars.length) { strings.clear(); for (const t of stars) { t.s.y = t.y - (t.y + 220) * (1 - t.k); const sw = Math.sin(now * 1.3 + t.i * 1.7) * 0.05 * calm; t.s.rotation = sw; t.s.x = t.x; if (t.k > 0) strings.moveTo(t.x, -400).lineTo(t.x, t.s.y - t.w * 0.42).stroke({ width: 3, color: 0xf4ead2, alpha: 0.7 }) } }
      if (orb) orb.rotation = Math.sin(now * 0.9) * 0.03 * calm
      for (const f of fall) {
        f.s.alpha = pour; f.y += f.v * dt * go * (pour > 0 ? 1 : 0)
        if (f.y > (W === 'rain' ? 640 : 700)) f.y = W === 'rain' ? 200 + ((f.y * 7) % 60) : -60
        f.s.x = f.x + (W === 'snow' ? Math.sin(now * 1.2 + f.sway) * 22 : 0); f.s.y = f.y
        // 우산 아래에는 비가 들지 않는다
        if (W === 'rain') { if (brolly.visible && Math.abs(f.x - hand.x) < 140 && f.y > GROUND - 270) f.s.alpha = 0; if (f.y < 262) f.s.alpha = 0 } else f.s.rotation = Math.sin(now + f.sway) * 0.6
      }
      if (blow > 0) {
        spin += dt * go * blow * 13; wheel.rotation = reduced ? 0.4 : spin
        for (const g of gusts) { const t = ((spin * 0.052 + g.d) % 1); g.s.position.set(-160 + 1600 * t, g.y + Math.sin(t * 7) * 14); g.s.alpha = 0.9 * blow * Math.min(1, Math.min(t, 1 - t) * 6) }
        for (const l of leaves) { const t = (spin * 0.06 + l.d) % 1; l.s.visible = true; l.s.position.set(-120 + 1540 * t, l.y + 60 * Math.sin(t * 9 + l.a)); l.s.rotation = t * 14 + l.a }
        pip.view.rotation = 0.17 * blow + 0.03 * Math.sin(now * 9) * calm; pip.view.x = shade.x = feet.x + 70 * Math.min(1, spin / 16)
      }
      for (const b of blooms) b.view.rotation = Math.sin(now * (1.2 + blow * 6) + b.seed) * (0.03 + 0.05 * blow) * calm + 0.34 * blow
      shake.clear()
      if (shiver) {
        const j = reduced ? 0 : Math.sin(now * 58); pip.view.x = THING.stop + j * 6
        for (const side of [-1, 1]) for (const d of [0, 26]) { const x = THING.stop + side * (112 + d) - 6 + j * 4, y = GROUND - 176 + d * 0.5; shake.moveTo(x, y).bezierCurveTo(x + 16, y + 14, x - 12, y + 28, x + 4, y + 42).bezierCurveTo(x + 18, y + 56, x - 10, y + 70, x + 4, y + 84) }
        shake.stroke({ width: 7, color: 0xffffff, cap: 'round' })
      }
      pip.cue?.(bouncing || shiver ? 'surprise' : now < .85 ? 'think' : 'point')
      pip.tick(dt, now); shade.alpha = Math.max(0.25, 1 - (feet.y - pip.view.y) / 160)
      for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.life += dt; if (b.life >= b.max) { b.s.destroy(); bits.splice(i, 1); continue } b.vy += b.g * dt; b.s.x += b.vx * dt; b.s.y += b.vy * dt; b.s.scale.set(b.s.scale.x * (1 + b.grow * dt)); b.s.alpha = 1 - (b.life / b.max) ** 2 }
    },
    play(name, hooks) { return new Promise<void>(res => { const q = WEATHER_SEQUENCES[name as WeatherName]; if (!q) { res(); return } player = new SequencePlayer(paced(q, io.voice?.()), (s, i) => perform(s, i, hooks), () => { player = null; res() }) }) },
    skip() { if (player) { tw.finish(); player.skip() } },
  }
}
