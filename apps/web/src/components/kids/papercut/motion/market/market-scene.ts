// apps/web/src/components/kids/papercut/motion/market/market-scene.ts
// 가게와 부엌 — oven: 반죽을 화덕에 넣으면 구워져 나온다 · scale: 하나씩 올릴 때마다 접시가 내려가고 눈금이 는다(수) · 저울 없이 쟁반에 수북이 쌓인다(more — 눈금이 있으면 「무겁다」로 읽힌다) · hand: 들고 가서 손님에게 건넨다(give) · 바구니에 넣는다(in).
// 눈금판에는 숫자를 쓰지 않는다. 점 다섯 가운데 올린 만큼 불이 들어온다.
import type { Container, Sprite, Texture } from 'pixi.js'
import { fitStage } from '../castle/gate-scene'
import { pipMaker } from '../castle/pip-actor'
import { SequencePlayer, type Sequence, type Step } from '../castle/sequence'
import { EASE, Tweens } from '../castle/tweens'
import { ambientScale, seeded, type Feature } from '../core'
import { artFoot, BENCH, TALLER } from '../machine/machine-scene'
import type { ShellHandle, ShellHooks, ShellIO } from '../MomentShell'
import { benchUrl } from '../world/ground'
import type { SceneContext } from '../PixiStage'
import { stageNow } from '../grow/stages'
import sequences from './market-sequences.json'
import { makeMarketKit } from './parts'

export type MarketAssets = { atlas: string; kitchen: string; market: string; pipSheet: string; pipSit: string; pipCheer: string }
export const MARKET_SEQUENCES = sequences as Record<keyof typeof sequences, Sequence>
export type MarketInput = { assets: MarketAssets; item: string } & ({ name: 'oven' } | { name: 'scale'; standing: number; total: number; tray?: boolean } | { name: 'hand'; guest?: string })
export const OVEN = { x: 760, mouth: BENCH - 18, tin: 448 } as const
/** 저울: 접시의 처음 높이 · 하나에 내려가는 만큼 · 물건 너비와 사이 */
export const SCALE = { x: 760, pan: 322, sink: 9, w: 106, gap: 110, max: 5 } as const
export const HAND = { from: 366, stop: 590, to: 830, guest: 960 } as const
/** 수북이 쌓을 때: 아래 줄 다섯, 그 위에 넷 */
export const ROW = 5
/** 접시 위 i 번째 물건의 자리. 다 올렸을 때 가운데가 맞는다 */
export const slotX = (i: number, total: number) => { const row = Math.floor(i / ROW), n = row ? ROW - 1 : Math.min(ROW, total); return SCALE.x + ((i % ROW) - (n - 1) / 2) * SCALE.gap }
export const slotY = (i: number) => 5 - 46 * Math.floor(i / ROW)
/** 올린 수 → 바늘 각(라디안). 점과 점 사이가 한 칸 */
export const needleAt = (count: number) => ((count - 3) * 54 * Math.PI) / 180

export async function buildMarketScene(ctx: SceneContext, io: ShellIO, input: MarketInput): Promise<ShellHandle> {
  const { PIXI, root, size, reduced } = ctx
  const A = input.assets, back0 = benchUrl(input.name === 'oven' ? A.kitchen : A.market)
  const urls = [A.atlas, back0, A.pipSheet, A.pipSit, A.pipCheer, input.item, ...(input.name === 'hand' && input.guest ? [input.guest] : [])]
  await PIXI.Assets.load(urls)
  const tex = (u: string) => PIXI.Assets.get<Texture>(u), tw = new Tweens(reduced), rnd = seeded(53), kit = makeMarketKit(PIXI, tex(A.atlas))
  const bg = new PIXI.Sprite(tex(back0)); bg.anchor.set(0.5, 0.62)
  const world = new PIXI.Container(), back = new PIXI.Container(), mid = new PIXI.Container(), front = new PIXI.Container(), actors = new PIXI.Container(), fx = new PIXI.Container()
  root.addChild(bg, world); world.addChild(back, mid, front, actors, fx)
  const shadow = (to: Container, x: number, w: number, y = BENCH + 2) => { const g = new PIXI.Graphics().ellipse(0, 0, w, 10).fill({ color: 0x5b3516, alpha: 0.26 }); g.position.set(x, y); to.addChild(g); return g }
  const put = <T extends Container>(to: Container, s: T, x: number, y: number) => { s.position.set(x, y); to.addChild(s); return s }
  /** 낱말 그림: 발이 y 에 닿고 긴 쪽이 w */
  const foot = new Map<string, number>()
  const picture = (url: string, w: number) => { const t = tex(url); if (!foot.has(url)) foot.set(url, artFoot(t)); const s = new PIXI.Sprite(t); s.anchor.set(0.5, foot.get(url)); s.scale.set(w / Math.max(t.width, t.height)); return s }

  // ── 핍 ──
  const pip = pipMaker(PIXI, { sheet: tex(A.pipSheet), sit: tex(A.pipSit), cheer: tex(A.pipCheer) }, reduced)((input.name === 'hand' ? 208 : 184) * TALLER[stageNow()])
  const feet = { x: input.name === 'hand' ? 262 : input.name === 'oven' ? 236 : 300, y: BENCH }
  const shade = shadow(actors, feet.x, 50, BENCH + 3); put(actors, pip.view, feet.x, feet.y)

  // ── 화덕 ──
  const load = new PIXI.Container(), cue = kit.sprite('glow'), fire = kit.sprite('heat', 0.5, 1), door = kit.sprite('door', 0.5, 1), ovenView = new PIXI.Container()
  const itemUnit = 1, baked = input.name === 'oven' ? picture(input.item, 236) : null, bakedScale = baked?.scale.x ?? itemUnit, halo = kit.sprite('glow')
  /** 문은 아래를 축으로 앞으로 눕는다: 1 = 닫힘, 0 = 열림 */
  const setDoor = (k: number) => { door.scale.y = kit.unit * (-0.16 + 1.16 * k); door.tint = k < 0.14 ? 0xcfa77e : 0xffffff }
  if (input.name === 'oven') {
    shadow(back, OVEN.x, 232); put(mid, ovenView, OVEN.x, BENCH); ovenView.addChild(kit.sprite('oven', 0.5, 1))
    put(ovenView, fire, 0, OVEN.mouth - BENCH); fire.alpha = 0
    const dough = kit.sprite('dough', 0.5, 1), tin = kit.sprite('tin', 0.5, 1); dough.y = -44; load.addChild(dough, tin)
    cue.blendMode = 'add'; cue.scale.set(3.4); cue.alpha = 0.6; put(back, cue, OVEN.tin, BENCH - 60)
    put(mid, load, OVEN.tin, BENCH); put(mid, door, OVEN.x, OVEN.mouth); setDoor(0)
    halo.blendMode = 'add'; halo.alpha = 0; put(front, halo, OVEN.x, BENCH - 90)
    if (baked) { baked.visible = false; put(front, baked, OVEN.x, OVEN.mouth) }
  }

  // ── 저울 ──
  const pan = new PIXI.Container(), needle = kit.sprite('needle', 0.5, 1), lit: Sprite[] = []
  let count = 0
  const slots: Sprite[] = []
  const tray = input.name === 'scale' && !!input.tray, panY = tray ? BENCH - 40 : SCALE.pan
  if (input.name === 'scale') {
    shadow(back, SCALE.x, tray ? 280 : 168); put(mid, pan, SCALE.x, panY)
    const post = kit.sprite('post', 0.5, 0); post.y = 14; post.scale.y *= 1.5; if (!tray) pan.addChild(post); pan.addChild(kit.sprite('pan', 0.5, 0))
    const cy = BENCH - 96
    if (!tray) put(mid, kit.sprite('scaleBody', 0.5, 1), SCALE.x, BENCH)
    if (!tray) for (let i = 0; i < SCALE.max; i++) { const a = needleAt(i + 1), x = SCALE.x + 55 * Math.sin(a), y = cy - 55 * Math.cos(a); put(mid, kit.sprite('dotOff'), x, y); const on = put(mid, kit.sprite('dotOn'), x, y); on.alpha = 0; lit.push(on) }
    needle.scale.set(kit.unit * 0.62); needle.rotation = needleAt(0); if (!tray) { put(mid, needle, SCALE.x, cy); put(mid, kit.sprite('cap'), SCALE.x, cy) }
    for (let i = 0; i < input.total; i++) { const s = picture(input.item, SCALE.w); s.x = slotX(i, input.total) - SCALE.x; s.visible = false; pan.addChild(s); slots.push(s) }
  }
  /** 올린 수만큼 접시·바늘·점을 놓는다. 눈금은 다섯에서 멈춘다. shown 은 용수철로 count 를 따라간다 */
  let shown = 0, speed = 0
  const settle = (n: number) => { shown = n; pan.y = panY + (tray ? 0 : SCALE.sink * n); needle.rotation = needleAt(n); lit.forEach((d, i) => { d.alpha = Math.min(1, Math.max(0, (n - i) * 2 - 1)) }) }
  if (input.name === 'scale') { for (let i = 0; i < input.standing; i++) { slots[i].visible = true; slots[i].y = slotY(i) } count = input.standing; settle(count) }

  // ── 건네기 ──
  const hand = input.name === 'hand', parcel = hand ? picture(input.item, 150) : null, guest = input.name === 'hand' && input.guest ? picture(input.guest, 268) : null, wicker = new PIXI.Container()
  if (parcel) {
    if (guest) { shadow(back, HAND.guest, 92); put(back, guest, HAND.guest, BENCH) }
    else { shadow(back, HAND.to, 104); put(mid, kit.sprite('basketBack', 0.5, 0.5), HAND.to, BENCH - 108); put(front, wicker, HAND.to, BENCH); wicker.addChild(kit.sprite('basketFront', 0.5, 1)) }
    put(mid, parcel, HAND.from, BENCH)
  }

  const off = new Set<Feature>(), bits: { s: Sprite; vx: number; vy: number; g: number; spin: number; life: number; max: number }[] = []
  const burst = (kind: 'puff' | 'confetti', x: number, y: number, n: number) => {
    if (reduced || off.has('particles')) return
    for (let i = 0; i < n; i++) {
      const s = kit.sprite(kind === 'confetti' ? (['bitA', 'bitB', 'bitC'] as const)[i % 3] : 'puff'), a = -Math.PI * (kind === 'confetti' ? 0.15 + 0.7 * rnd() : 0.38 + 0.24 * rnd()), v = kind === 'confetti' ? 190 + rnd() * 240 : 70 + rnd() * 70
      s.position.set(x + (rnd() - 0.5) * 30, y); s.scale.set(s.scale.x * (0.6 + rnd() * 0.8))
      bits.push({ s, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: kind === 'confetti' ? 520 : 0, spin: (rnd() - 0.5) * 8, life: 0, max: kind === 'confetti' ? 1.4 : 0.9 }); fx.addChild(s)
    }
  }
  /** 첫 모습을 바로 놓고 시작한다 — 안 그러면 끝 자리에 한 칸 번쩍 보인다 */
  const over = (instant: boolean, dur: number, on: (k: number) => void, ease: (t: number) => number = EASE.out) => { if (instant) on(1); else { on(ease(0)); void tw.run(dur, on, ease) } }
  let short = false, bouncing = false
  const perform = (s: Step, instant: boolean, hooks: ShellHooks) => {
    if (!instant && s.sound) hooks.sound(s.sound)
    switch (`${s.part}.${s.move}`) {
      case 'line.say': if (!instant) hooks.say(); break
      case 'pip.look': pip.set('stand'); break
      case 'pip.push': if (!instant) { pip.cell(2); void tw.run(0.32, k => { pip.view.x = feet.x + 26 * Math.sin(Math.PI * k) }, EASE.linear).then(() => { if (!bouncing) pip.set('stand') }) } break
      case 'pip.cheer': bouncing = true; pip.cheer(); if (!instant) void tw.run(0.45, k => { pip.view.y = feet.y - 42 * Math.sin(Math.PI * k) }, EASE.linear); break
      case 'oven.tray.in': cue.alpha = 0; over(instant, short ? 0.2 : 0.46, k => { load.position.set(OVEN.tin + (OVEN.x - OVEN.tin) * k, BENCH + (OVEN.mouth - BENCH) * k - 54 * Math.sin(Math.PI * k)); load.scale.set(1 - 0.14 * k) }, EASE.inOut); break
      case 'oven.door.close': over(instant, 0.16, setDoor, EASE.in); break
      case 'oven.fire.bake':
        load.visible = false; fire.alpha = 1
        // 문틈으로 불빛이 새고 굴뚝에서 김이 난다
        over(instant, 0.66, k => { ovenView.scale.set(1 + 0.018 * Math.sin(k * 22) * (k < 1 ? 1 : 0), 1 + 0.03 * Math.sin(k * 22 + 1) * (k < 1 ? 1 : 0)); if (k < 1) setDoor(1 - 0.12 * Math.abs(Math.sin(k * 11))) }, EASE.linear)
        if (!instant) for (const d of [0, 0.22, 0.44]) void tw.wait(d + 0.01).then(() => burst('puff', OVEN.x + 86, BENCH - 398, 4))
        break
      case 'oven.door.open': load.visible = false; fire.alpha = 1; over(instant, 0.16, k => setDoor(1 - k)); break
      case 'item.show': if (baked) {
        baked.visible = true
        over(instant, 0.42, k => { baked.scale.set(bakedScale * (0.5 + 0.5 * k)); baked.position.set(OVEN.x, OVEN.mouth + 46 * k); halo.scale.set(5 * k); halo.alpha = 0.55 * k; fire.alpha = 1 - 0.7 * k }, EASE.back)
        if (!instant) burst('confetti', OVEN.x, BENCH - 190, 22)
      } break
      case 'scale.pan.take': {
        const i = s.n ?? 0, it = slots[i]
        if (!it) break
        it.visible = true; const u = it.scale.x, y = slotY(i)
        if (instant) { it.y = y; count = Math.max(count, i + 1); break }
        const fall = (k: number) => { it.y = y - 190 * (1 - k); it.scale.set(u * (0.55 + 0.45 * k)) }
        fall(0)
        void tw.run(0.2, fall, EASE.in).then(() => { count = Math.max(count, i + 1); return tw.run(0.26, k => { it.scale.y = u * (1 - 0.16 * Math.sin(Math.PI * k)) }, EASE.linear) })
        break
      }
      // 던지지 않는다. 들고 걸어가서 준다 — give 와 throw 가 갈린다
      case 'pip.carry':
        if (!instant) { bouncing = true; pip.set('walk') }
        over(instant, 0.86, k => { pip.view.x = shade.x = feet.x + (HAND.stop - feet.x) * k; if (parcel) parcel.position.set(pip.view.x + 104, BENCH - 62 * Math.min(1, k * 5) + (k < 1 ? 5 * Math.sin(k * 30) : 0)); if (k >= 1) pip.set('stand') }, EASE.inOut)
        break
      case 'item.into': if (parcel) over(instant, 0.36, k => { parcel.position.set(HAND.stop + 104 + (HAND.to - HAND.stop - 104) * k, BENCH - 62 - 20 * k - 100 * Math.sin(Math.PI * k)) }, EASE.inOut); break
      // 받는 이의 발 앞에 놓인다
      case 'item.give': if (parcel) over(instant, 0.36, k => { parcel.position.set(HAND.stop + 104 + (HAND.guest - 96 - HAND.stop - 104) * k, BENCH - 62 + 66 * k - 26 * Math.sin(Math.PI * k)) }, EASE.inOut); break
      case 'basket.receive': if (!instant) void tw.run(0.3, k => { wicker.scale.set(1 + 0.05 * Math.sin(Math.PI * k), 1 - 0.09 * Math.sin(Math.PI * k)) }, EASE.linear); break
      case 'guest.hop': if (guest && !instant) { void tw.run(0.5, k => { guest.y = BENCH - 40 * Math.abs(Math.sin(2 * Math.PI * k)) }, EASE.linear); burst('confetti', HAND.guest, BENCH - 250, 14) } break
    }
  }
  const relayout = (w: number, h: number) => {
    const fit = fitStage(w, h)
    world.position.set(fit.x, fit.y); world.scale.set(fit.scale)
    bg.scale.set(Math.max(w / 1500, h / 900, fit.scale * 1.05)); bg.position.set(w / 2, fit.y + 566 * fit.scale)
    if (bg.y - bg.height * 0.62 > 0) bg.y = bg.height * 0.62
    if (bg.y + bg.height * 0.38 < h) bg.scale.set(bg.scale.x * Math.max(1, (h - bg.y) / (bg.height * 0.38)))
    io.onFit(fit)
  }
  const s0 = size(); relayout(s0.w, s0.h)
  let player: SequencePlayer | null = null
  return {
    urls, used: () => kit.used(), ...(input.name === 'oven' ? { hit: { x: OVEN.tin - 120, y: BENCH - 190, w: 240, h: 220 } } : {}),
    ambient: reduced ? [] : ['breath'], probe: () => ({ ambientScale: ambientScale(io.listening(), reduced), particles: bits.length }),
    shed(f) { off.add(f) }, resize: relayout, destroy() { tw.clear(); player = null },
    tick(dt, now) {
      tw.advance(dt); player?.advance(dt)
      const want = Math.min(SCALE.max, count)
      if (input.name === 'scale' && (shown !== want || speed)) { if (reduced) settle(want); else { const h = Math.min(dt, 0.03); speed += ((want - shown) * 260 - speed * 20) * h; const next = shown + speed * h; if (Math.abs(want - next) < 0.004 && Math.abs(speed) < 0.05) { speed = 0; settle(want) } else settle(next) } }
      if (input.name === 'oven' && cue.alpha > 0 && !reduced) cue.alpha = 0.45 + 0.2 * Math.sin(now * 2.4)
      pip.tick(dt, now); shade.alpha = Math.max(0.25, 1 - (feet.y - pip.view.y) / 160)
      for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.life += dt; if (b.life >= b.max) { b.s.destroy(); bits.splice(i, 1); continue } b.vy += b.g * dt; b.s.x += b.vx * dt; b.s.y += b.vy * dt; b.s.rotation += b.spin * dt; b.s.alpha = 1 - (b.life / b.max) ** 2 }
    },
    play(name, hooks) { short = name.endsWith('-short'); return new Promise<void>(res => { const q = MARKET_SEQUENCES[name as keyof typeof sequences]; if (!q) { res(); return } player = new SequencePlayer(q, (s, i) => perform(s, i, hooks), () => { player = null; res() }) }) },
    skip() { if (player) { tw.finish(); player.skip(); settle(Math.min(SCALE.max, count)) } },
  }
}
