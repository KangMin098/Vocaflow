// apps/web/src/components/kids/papercut/motion/castle/moment-scene.ts
// 큰 순간 셋(유닛 마침 · 레벨 승급 · 깜짝 손님) — 「성문 다리」의 부품·땅·핍을 고치지 않고 다시 쓴다.
import type { Container, Sprite, Texture, TilingSprite } from 'pixi.js'
import { ambientScale, seeded, type Feature } from '../core'
import type { SceneContext, SceneHandle } from '../PixiStage'
import { gameUrl } from '../world/ground'
import atlas from './castle-atlas.json'
import { builtPieces, type Bit } from './build'
import { fitStage, type Fit, type GateAssets, type HitBox } from './gate-scene'
import sequences from './moment-sequences.json'
import { cutFrames, makeBox, makeKit, STAGE_CATALOG, type FrameName, type Kit } from './parts'
import { pipMaker } from './pip-actor'
import { SequencePlayer, type PartSpec, type Sequence, type Step } from './sequence'
import { EASE, Tweens } from './tweens'

export type MomentName = 'unit-done' | 'level-up' | 'guest'
export type MomentSequence = keyof typeof sequences
export const MOMENT_SEQUENCES = sequences as Record<MomentSequence, Sequence>
export const MOMENT_CATALOG: Record<string, PartSpec> = {
  ...STAGE_CATALOG,
  build: { moves: ['land'], uses: ['growth'] },
  guest: { moves: ['arrive', 'open', 'leave'], uses: ['event'] },
  line: { moves: ['say'], uses: ['learn', 'growth', 'event'] },
}
export type MomentHooks = { say: () => void; sound: (name: string) => void }
export type MomentHandle = SceneHandle & {
  play: (name: MomentSequence, hooks: MomentHooks) => Promise<void>
  skip: () => void
  /** 손님 상자를 누를 자리 */
  guestHit: HitBox
  /** 이 장면이 실제로 꺼내 쓴 그림 이름(부품을 몇 자리에서 썼는지 세는 데 쓴다) */
  used: () => FrameName[]
}
/** 손님 발판 자리 — 지은 발판(272)과 겹치지 않게 물가 쪽 */
const GUEST = { x: 452, top: 330 }

export async function buildMomentScene(ctx: SceneContext, input: { assets: GateAssets; name: MomentName; unitsDone: number; guestArt?: string; listening: () => boolean; onFit: (fit: Fit) => void }): Promise<MomentHandle> {
  const { PIXI, root, size, reduced } = ctx
  const A = { ...input.assets, atlas: gameUrl(input.assets.atlas) }
  const urls = [A.atlas, A.bg, ...A.waves, A.pipSheet, A.pipSit, A.pipCheer, ...(input.guestArt ? [input.guestArt] : [])]
  await PIXI.Assets.load(urls)
  const tex = (u: string) => PIXI.Assets.get<Texture>(u)
  const tw = new Tweens(reduced), rnd = seeded(23), used = new Set<FrameName>()
  const plain = makeKit(PIXI, cutFrames(PIXI, tex(A.atlas)), tw)
  const kit: Kit = { ...plain, sprite: (name, ax, ay) => { used.add(name); return plain.sprite(name, ax, ay) } }
  const U = 1 / atlas.scale

  const bg = new PIXI.Sprite(tex(A.bg)); bg.anchor.set(0.5, 0.62)
  const world = new PIXI.Container(); root.addChild(bg, world)
  const back = new PIXI.Container(), banks = new PIXI.Container(), built = new PIXI.Container(), actors = new PIXI.Container(), front = new PIXI.Container(), fx = new PIXI.Container()
  built.sortableChildren = true
  world.addChild(back, banks, built, actors, front, fx)
  const waves: TilingSprite[] = A.waves.map((u, i) => { const t = new PIXI.TilingSprite({ texture: tex(u), width: 3600, height: 87 }); t.tilePosition.y = -1.5; t.position.set(-1160, 648 + i * 44); (i === 0 ? back : front).addChild(t); return t })
  front.addChild(new PIXI.Graphics().rect(-1160, 812, 3600, 1600).fill(0x358dbb))
  const bankL = kit.sprite('bankL', 1, 0), bankR = kit.sprite('bankR', 0, 0)
  bankL.position.set(534, 560); bankR.position.set(776, 560); banks.addChild(bankL, bankR)

  // ── 지은 조각 ──
  type Live = { bit: Bit; view: Container; on?: Sprite; glow?: Sprite; sprite: Sprite }
  const live: Live[] = []
  const stagePiece = (bits: readonly Bit[]): Live[] => bits.map(bit => {
    const view = new PIXI.Container(); view.position.set(bit.x, bit.y); view.zIndex = bit.z
    const s = kit.sprite(bit.art, bit.ax ?? 0.5, bit.ay ?? 1)
    if (bit.sx) s.scale.set(s.scale.x * bit.sx, bit.art === 'plank' ? s.scale.y : s.scale.y * bit.sx)
    if (bit.tint !== undefined) s.tint = bit.tint
    view.addChild(s)
    const item: Live = { bit, view, sprite: s }
    if (bit.role === 'window' || bit.role === 'lantern') {
      const on = kit.sprite(bit.role === 'window' ? 'windowOn' : 'lanternOn', bit.ax ?? 0.5, bit.ay ?? 1); on.alpha = 0
      const glow = new PIXI.Sprite(kit.tex.glow); glow.anchor.set(0.5); glow.blendMode = 'add'; glow.alpha = 0; if (bit.role === 'lantern') { glow.y = -90; glow.scale.set(1.3) }
      view.addChild(on, glow); item.on = on; item.glow = glow
    }
    built.addChild(view); live.push(item)
    return item
  })
  const pieces = builtPieces(input.unitsDone)
  const landing = input.name === 'guest' ? null : pieces[pieces.length - 1] ?? null
  for (const p of pieces) if (p !== landing) stagePiece(p.bits)
  const fresh = landing ? stagePiece(landing.bits) : []
  for (const f of fresh) f.view.visible = false

  // ── 핍: 조각을 가리지 않는 물가에 선다 ──
  const pip = pipMaker(PIXI, { sheet: tex(A.pipSheet), sit: tex(A.pipSit), cheer: tex(A.pipCheer) }, reduced)(172)
  const spot = { x: 372, y: 560 }
  const shade = new PIXI.Graphics().ellipse(0, 0, 46, 8).fill({ color: 0x2c4a1c, alpha: 0.28 }); shade.position.set(spot.x, 562)
  pip.view.position.set(spot.x, spot.y); actors.addChild(shade, pip.view)

  // ── 손님: 구름 발판이 상자를 싣고 내려온다 ──
  const guest = new PIXI.Container(); guest.position.set(GUEST.x, GUEST.top); guest.visible = false
  let guestBox: ReturnType<typeof makeBox> | null = null, guestPic: Sprite | null = null
  if (input.name === 'guest') {
    const l = kit.sprite('ledge', 0.5, 160 / 214)
    guestBox = makeBox(kit, 0xf6c445, 0.95); guest.addChild(l, guestBox.view); actors.addChild(guest)
    if (input.guestArt) { guestPic = new PIXI.Sprite(tex(input.guestArt)); guestPic.anchor.set(0.5); guestPic.visible = false; fx.addChild(guestPic) }
  }

  const off = new Set<Feature>()
  const bits: { s: Sprite; vx: number; vy: number; g: number; spin: number; life: number; max: number }[] = []
  const burst = (kind: 'puff' | 'confetti', x: number, y: number, n: number) => {
    if (reduced || off.has('particles')) return
    for (let i = 0; i < n; i++) {
      const s = kit.sprite(kind === 'confetti' ? (['bitA', 'bitB', 'bitC'] as const)[i % 3] : 'puff', 0.5, 0.5)
      const a = kind === 'puff' ? (i % 2 ? 0 : Math.PI) : -Math.PI * (0.2 + 0.6 * rnd()), v = kind === 'puff' ? 60 + rnd() * 80 : 200 + rnd() * 260
      s.position.set(x + (rnd() - 0.5) * 40, y); s.scale.set(s.scale.x * (0.6 + rnd() * 0.7))
      bits.push({ s, vx: Math.cos(a) * v, vy: kind === 'puff' ? -20 - rnd() * 30 : Math.sin(a) * v, g: kind === 'puff' ? 0 : 520, spin: (rnd() - 0.5) * 8, life: 0, max: kind === 'confetti' ? 1.6 : 0.5 })
      fx.addChild(s)
    }
  }
  const mix = (a: number, b: number, k: number) => [16, 8, 0].reduce((o, sh) => o | (Math.round(((a >> sh) & 255) + (((b >> sh) & 255) - ((a >> sh) & 255)) * k) << sh), 0)
  const times = (a: number, b: number) => [16, 8, 0].reduce((o, sh) => o | (Math.round((((a >> sh) & 255) * ((b >> sh) & 255)) / 255) << sh), 0)
  const setDusk = (k: number) => {
    bg.tint = mix(0xffffff, 0x7d7cc4, k)
    for (const c of [back, banks, front]) c.tint = mix(0xffffff, 0x9d97d6, k)
    for (const l of live) l.sprite.tint = times(l.bit.tint ?? 0xffffff, mix(0xffffff, 0xb3a9dc, k))
    pip.body.tint = mix(0xffffff, 0xe6def6, k)
  }
  const over = (instant: boolean, dur: number, on: (k: number) => void, ease = EASE.out) => { if (instant) on(1); else void tw.run(dur, on, ease) }

  let player: SequencePlayer | null = null
  const perform = (s: Step, instant: boolean, hooks: MomentHooks) => {
    if (!instant && s.sound) hooks.sound(s.sound)
    switch (`${s.part}.${s.move}`) {
      case 'line.say': if (!instant) hooks.say(); break
      case 'build.land':
        for (const f of fresh) {
          f.view.visible = true
          const y = f.bit.y
          over(instant, 0.45, k => { f.view.y = y - 300 * (1 - k); f.view.alpha = Math.min(1, k * 4) }, EASE.bounce)
        }
        if (!instant && fresh[0]) { const b = fresh[0].bit; void tw.wait(0.2).then(() => burst('puff', b.x, Math.min(b.y, 566), 8)) }
        break
      case 'sky.dusk': over(instant, 0.9, setDusk, EASE.inOut); break
      case 'castle.gate.open':
        for (const l of live) if (l.bit.role === 'gateL' || l.bit.role === 'gateR') { const d = l.bit.role === 'gateL' ? -1 : 1; over(instant, 0.8, k => { l.sprite.scale.x = U * (1 - 0.8 * k); l.sprite.skew.y = 0.1 * d * k }, EASE.inOut) }
        break
      case 'castle.window.light': case 'castle.lantern.light':
        for (const l of live) if (l.on && l.glow && l.bit.role === s.part.split('.')[1]) { const { on, glow } = l; over(instant, 0.4, k => { on.alpha = k; glow.alpha = 0.65 * k }) }
        break
      case 'castle.flag.raise':
        for (const l of live) if (l.bit.role === 'flag') { const y = l.bit.y; over(instant, 0.5, k => { l.view.y = y + 38 * (1 - k) }, EASE.back) }
        if (!instant) burst('confetti', 1030, 330, 30)
        break
      case 'pip.cheer': pip.cheer(); if (!instant) { const y0 = spot.y; void tw.run(0.5, k => { pip.view.y = y0 - 40 * Math.sin(Math.PI * k) }, EASE.linear) } break
      case 'pip.startle': if (!instant) { pip.cell(9); void tw.run(0.4, k => { pip.view.y = spot.y - 30 * Math.sin(Math.PI * k) }, EASE.linear).then(() => pip.set('stand')) } break
      case 'guest.arrive': guest.visible = true; over(instant, 1.0, k => { guest.y = GUEST.top - 620 * (1 - k); guest.rotation = 0.05 * Math.sin(k * 9) * (1 - k) }); break
      case 'guest.open': {
        if (!instant) void guestBox?.open()
        const g = guestPic
        if (g) { const u = 150 / Math.max(g.texture.width, g.texture.height); if (!instant) void tw.wait(0.25).then(() => { g.visible = true; return tw.run(0.45, k => { g.scale.set(u * (0.2 + 0.95 * k)); g.position.set(GUEST.x, GUEST.top - 60 - 40 * k) }, EASE.back) }) }
        break
      }
      case 'guest.leave': {
        // 빈 상자는 먼저 납작하게 접혀 사라지고, 손님은 핍 옆(가리지 않는 자리)으로 뛰어내린다
        const g = guestPic, x0 = g?.x ?? 0, y0 = g?.y ?? 0, x1 = pip.view.x + 112, box = guestBox
        if (box) over(instant, 0.2, k => { box.view.scale.y = 1 - k; box.view.alpha = 1 - k * k }, EASE.in)
        over(instant, 0.65, k => { guest.y = GUEST.top - 620 * Math.max(0, (k - 0.3) / 0.7); if (g) g.position.set(x0 + (x1 - x0) * k, y0 + (490 - y0) * k - 50 * Math.sin(Math.PI * k)) }, EASE.inOut)
        break
      }
    }
  }
  const relayout = (w: number, h: number) => {
    const fit = fitStage(w, h)
    world.position.set(fit.x, fit.y); world.scale.set(fit.scale)
    bg.scale.set(Math.max(w / 1500, h / 900, fit.scale * 1.05)); bg.position.set(w / 2, fit.y + 560 * fit.scale)
    if (bg.y - bg.height * 0.62 > 0) bg.y = bg.height * 0.62
    input.onFit(fit)
  }
  const s0 = size(); relayout(s0.w, s0.h)

  return {
    urls, used: () => [...used], guestHit: { x: GUEST.x - 90, y: GUEST.top - 130, w: 180, h: 180 },
    ambient: reduced ? [] : ['waves', 'breath'],
    probe: () => ({ ambientScale: ambientScale(input.listening(), reduced), particles: bits.length }),
    shed(f) { off.add(f) }, resize: relayout, destroy() { tw.clear(); player = null },
    tick(dt, now) {
      tw.advance(dt); player?.advance(dt)
      const calm = ambientScale(input.listening(), reduced)
      waves.forEach((w, i) => { w.tilePosition.x = Math.sin(now * (0.35 + i * 0.12) + i) * (18 + i * 8) * calm + now * (i % 2 ? -6 : 6) * (reduced ? 0 : 1); w.y = 648 + i * 44 + Math.sin(now * 1.1 + i * 1.7) * 3 * calm })
      live.forEach((l, i) => { if (l.bit.role === 'flag') l.sprite.skew.y = Math.sin(now * 2.4 + i) * 0.09 * calm })
      pip.tick(dt, now); shade.alpha = Math.max(0.2, 1 - (spot.y - pip.view.y) / 160)
      for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.life += dt; if (b.life >= b.max) { b.s.destroy(); bits.splice(i, 1); continue } b.vy += b.g * dt; b.s.x += b.vx * dt; b.s.y += b.vy * dt; b.s.rotation += b.spin * dt; b.s.alpha = 1 - (b.life / b.max) ** 2 }
    },
    play(name, hooks) { return new Promise<void>(res => { player = new SequencePlayer(MOMENT_SEQUENCES[name], (s, i) => perform(s, i, hooks), () => { player = null; res() }) }) },
    skip() { if (player) { tw.finish(); player.skip() } },
  }
}
