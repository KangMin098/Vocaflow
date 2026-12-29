// apps/web/src/components/kids/papercut/motion/machine/machine-scene.ts
// 작업실의 기계 둘 — item: 손잡이를 누르면 톱니가 돌아 물건이 나온다 · crane: 같은 톱니가 줄을 감아 상자를 올리고 내린다(up / down).
// 움직임은 모두 첫 톱니의 각 하나에서 나온다. 톱니 → 띠·줄 → 물건 차례로 밀려, 눈으로 보고 까닭을 알 수 있다.
import type { Container, Sprite, Texture } from 'pixi.js'
import { fitStage } from '../castle/gate-scene'
import { pipMaker } from '../castle/pip-actor'
import { SequencePlayer, type Sequence, type Step } from '../castle/sequence'
import { EASE, Tweens } from '../castle/tweens'
import { ambientScale, seeded, type Feature } from '../core'
import type { ShellHandle, ShellHooks, ShellIO } from '../MomentShell'
import { benchUrl, inked } from '../world/ground'
import type { SceneContext } from '../PixiStage'
import { chain, trainAngles, travel, type Placed } from './gears'
import { pictureTexture, type PictureRef } from '../picture'
import { stageNow } from '../grow/stages'
import sequences from './machine-sequences.json'
import { makeMachineKit } from './parts'

/** 작업대 위에서도 자란 만큼 크다 */
export const TALLER = { 1: 1, 2: 1.1, 3: 1.26 } as const
export type MachineAssets = { atlas: string; bg: string; pipSheet: string; pipSit: string; pipCheer: string }
export type MachineName = 'item' | 'crane'
export type CraneWord = 'up' | 'down'
export const MACHINE_SEQUENCES = sequences as Record<keyof typeof sequences, Sequence>

/** 물건이 선반이 아니라 작업대 위에 선다 */
export const BENCH = 604
/** 몸통 안의 톱니 셋 */
export const TRAIN: Placed[] = chain({ gear: 'gearL', x: 470, y: 442 }, [{ gear: 'gearM', deg: -24 }, { gear: 'gearS', deg: 40 }])
export const BELT = { from: 800, to: 1190, y: 508 } as const
export const ITEM_X = 1040
/** 크레인: 상자의 바닥 높이 — 아래는 작업대, 위는 도르래 바로 밑. 선반은 두지 않는다: 상자가 선반을 뚫고 지나가 보였다 */
export const CRANE = { x: 930, low: BENCH, high: 306 } as const

/** 그림의 빈 여백을 뺀 발 높이(0~1) — 물건이 띠에 딱 놓이게. 읽지 못하면 여백 없음으로 본다 */
export function artFoot(t: Texture): number {
  try {
    const n = 64, c = document.createElement('canvas'); c.width = c.height = n
    const g = c.getContext('2d', { willReadFrequently: true })
    if (!g) return 1
    g.drawImage(t.source.resource as CanvasImageSource, 0, 0, n, n)
    const d = g.getImageData(0, 0, n, n).data
    for (let y = n - 1; y >= 0; y--) for (let x = 0; x < n; x++) if (d[(y * n + x) * 4 + 3] > 90) return (y + 1) / n
  } catch { /* 아래 */ }
  return 1
}

export async function buildMachineScene(ctx: SceneContext, io: ShellIO, input: { name: MachineName; assets: MachineAssets; /** 한 장짜리 그림 주소, 또는 묶음의 한 칸 */ item?: string | PictureRef; word?: CraneWord }): Promise<ShellHandle> {
  const { PIXI, root, size, reduced } = ctx
  const A = { ...inked(input.assets), bg: benchUrl(input.assets.bg) }, urls = [A.atlas, A.bg, A.pipSheet, A.pipSit, A.pipCheer, ...(input.item ? [typeof input.item === 'string' ? input.item : input.item.src] : [])]
  await PIXI.Assets.load(urls)
  const tex = (u: string) => PIXI.Assets.get<Texture>(u)
  const tw = new Tweens(reduced), rnd = seeded(41), kit = makeMachineKit(PIXI, tex(A.atlas)), isItem = input.name === 'item'
  const bg = new PIXI.Sprite(tex(A.bg)); bg.anchor.set(0.5, 0.62)
  const world = new PIXI.Container(), back = new PIXI.Container(), cargo = new PIXI.Container(), front = new PIXI.Container(), actors = new PIXI.Container(), fx = new PIXI.Container()
  root.addChild(bg, world); world.addChild(back, cargo, front, actors, fx)
  const shadow = (to: Container, x: number, y: number, w: number) => { const g = new PIXI.Graphics().ellipse(0, 0, w, 10).fill({ color: 0x5b3516, alpha: 0.26 }); g.position.set(x, y); to.addChild(g); return g }
  const put = (to: Container, s: Sprite, x: number, y: number) => { s.position.set(x, y); to.addChild(s); return s }

  // ── 몸통과 톱니 ──
  shadow(back, 565, BENCH + 2, 262)
  const crown = isItem ? put(front, kit.sprite('funnel', 0.5, 1), 470, 292) : null
  const pipe = put(front, kit.sprite('pipe', 0.5, 1), 712, 292)
  const lamps = [0, 1, 2].map(i => {
    const x = 560 + i * 48, off = put(front, kit.sprite('lampOff', 0.5, 1), x, 288), on = put(front, kit.sprite('lampOn', 0.5, 1), x, 288), glow = new PIXI.Sprite(kit.tex.glow)
    glow.anchor.set(0.5); glow.position.set(x, 262); glow.scale.set(0.8); glow.blendMode = 'add'; on.alpha = glow.alpha = 0; front.addChild(glow)
    return { off, on, glow }
  })
  put(front, kit.sprite('body', 0.5, 1), 565, BENCH)
  const gears = TRAIN.map(g => put(front, kit.sprite(g.gear), g.x, g.y))

  // ── 손잡이 ──
  const lever = new PIXI.Container(); lever.position.set(268, BENCH - 28)
  const arm = kit.sprite('leverArm', 0.5, 1), knob = new PIXI.Sprite(kit.tex.glow)
  knob.anchor.set(0.5); knob.position.set(0, -146); knob.scale.set(1.5); knob.blendMode = 'add'; knob.alpha = isItem ? 0.55 : 0
  const swing = new PIXI.Container(); swing.addChild(knob, arm); swing.rotation = -0.42
  shadow(back, 268, BENCH + 2, 66)
  lever.addChild(swing); front.addChild(lever); put(front, kit.sprite('leverBase', 0.5, 1), 268, BENCH)

  // ── 띠(item) ──
  const slats: Sprite[] = [], rollers: Sprite[] = [], GAP = 34, span = BELT.to - BELT.from, R = 21, loop = span * 2 + 2 * Math.PI * R
  let slide = 0
  const layBelt = () => {
    const n = Math.floor(loop / GAP), step = loop / n
    for (let i = 0; i < slats.length; i++) {
      const d = (((i * step + slide) % loop) + loop) % loop, s = slats[i], arc = Math.PI * R
      if (d < span) { s.position.set(BELT.from + d, BELT.y); s.rotation = 0 }
      else if (d < span + arc) { const a = (d - span) / R - Math.PI / 2; s.position.set(BELT.to + R * Math.cos(a), BELT.y + R + R * Math.sin(a)); s.rotation = a + Math.PI / 2 }
      else if (d < 2 * span + arc) { s.position.set(BELT.to - (d - span - arc), BELT.y + 2 * R); s.rotation = 0 }
      else { const a = (d - 2 * span - arc) / R + Math.PI / 2; s.position.set(BELT.from + R * Math.cos(a), BELT.y + R + R * Math.sin(a)); s.rotation = a + Math.PI / 2 }
    }
    for (const r of rollers) r.rotation = slide / R
  }
  const itemPic = input.item && isItem ? new PIXI.Sprite(typeof input.item === 'string' ? tex(input.item) : pictureTexture(PIXI, tex(input.item.src), input.item)) : null, itemUnit = itemPic ? 118 / Math.max(itemPic.texture.width, itemPic.texture.height) : 1
  const itemGlow = new PIXI.Sprite(kit.tex.glow)
  if (isItem) {
    for (const x of [BELT.from + 70, BELT.to - 40]) { shadow(back, x, BENCH + 2, 26); put(back, kit.sprite('leg', 0.5, 1), x, BENCH) }
    for (let i = 0; i < 4; i++) rollers.push(put(back, kit.sprite('roller'), BELT.from + (span * i) / 3, BELT.y + R))
    for (let i = 0; i < Math.floor(loop / GAP); i++) { const s = kit.sprite('slat'); back.addChild(s); slats.push(s) }
    layBelt()
    itemGlow.anchor.set(0.5); itemGlow.blendMode = 'add'; itemGlow.alpha = 0; cargo.addChild(itemGlow)
    if (itemPic) { itemPic.anchor.set(0.5, artFoot(itemPic.texture)); itemPic.scale.set(itemUnit); itemPic.position.set(690, BELT.y - 6); itemPic.visible = false; cargo.addChild(itemPic) }
  }

  // ── 크레인(crane) ──
  const rope = new PIXI.Graphics(), load = new PIXI.Container()
  const down = input.word === 'down'
  let loadY: number = down ? CRANE.high : CRANE.low
  const layLoad = () => {
    load.position.set(CRANE.x, loadY)
    const g = TRAIN[2], top = 102
    rope.clear().moveTo(g.x + 20, g.y).lineTo(780, 300).lineTo(812, top).lineTo(CRANE.x, top).lineTo(CRANE.x, loadY - 182).stroke({ width: 5, color: 0x7a5230, cap: 'round', join: 'round' })
  }
  if (!isItem) {
    shadow(back, 1120, BENCH + 2, 54)
    const mast = put(back, kit.sprite('mast', 0.5, 1), 1120, BENCH); mast.scale.y *= 1.13; put(back, kit.sprite('boom', 1, 0.5), 1150, 120)
    cargo.addChild(rope)
    for (const [x, y] of [[812, 102], [CRANE.x, 102]] as const) put(cargo, kit.sprite('roller'), x, y + 4)
    const h = kit.sprite('hook', 0.5, 0), c = kit.sprite('crate', 0.5, 1), sling = new PIXI.Graphics().moveTo(-56, -114).lineTo(0, -136).lineTo(56, -114).stroke({ width: 5, color: 0x7a5230, cap: 'round', join: 'round' })
    h.y = -186; load.addChild(sling, h, c); cargo.addChild(load); layLoad()
  }

  // ── 핍 ──
  const pip = pipMaker(PIXI, { sheet: tex(A.pipSheet), sit: tex(A.pipSit), cheer: tex(A.pipCheer) }, reduced)(176 * TALLER[stageNow()])
  const feet = { x: 142, y: BENCH }
  const shade = shadow(actors, feet.x, BENCH + 3, 48); pip.view.position.set(feet.x, feet.y); actors.addChild(pip.view)

  // ── 톱니 각 하나로 모두 돌린다 ──
  let drive = 0
  const setDrive = (a: number) => { drive = a; trainAngles(TRAIN, a).forEach((r, i) => { gears[i].rotation = r }) }
  setDrive(0)

  const off = new Set<Feature>(), bits: { s: Sprite; vx: number; vy: number; g: number; spin: number; life: number; max: number }[] = []
  const burst = (kind: 'puff' | 'confetti', x: number, y: number, n: number) => {
    if (reduced || off.has('particles')) return
    for (let i = 0; i < n; i++) {
      const s = kit.sprite(kind === 'confetti' ? (['bitA', 'bitB', 'bitC'] as const)[i % 3] : 'puff'), a = -Math.PI * (kind === 'confetti' ? 0.15 + 0.7 * rnd() : 0.35 + 0.3 * rnd()), v = kind === 'confetti' ? 190 + rnd() * 240 : 70 + rnd() * 80
      s.position.set(x + (rnd() - 0.5) * 24, y); s.scale.set(s.scale.x * (0.6 + rnd() * 0.8))
      bits.push({ s, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: kind === 'confetti' ? 520 : 0, spin: (rnd() - 0.5) * 8, life: 0, max: kind === 'confetti' ? 1.4 : 0.9 }); fx.addChild(s)
    }
  }
  const over = (instant: boolean, dur: number, on: (k: number) => void, ease = EASE.out) => { if (instant) on(1); else void tw.run(dur, on, ease) }
  /** 톱니가 도는 시간과 크기: 띠는 물건이 ITEM_X 까지 가는 만큼, 줄은 상자가 오르내리는 만큼 */
  const RUN = isItem ? 350 : CRANE.low - CRANE.high
  let short = false
  const turnTo = (k: number, sign: number) => setDrive((sign * RUN * k) / travel('gearL', 1))
  const perform = (s: Step, instant: boolean, hooks: ShellHooks) => {
    if (!instant && s.sound) hooks.sound(s.sound)
    switch (`${s.part}.${s.move}`) {
      case 'line.say': if (!instant) hooks.say(); break
      case 'pip.push': if (!instant) { pip.cell(2); void tw.run(0.3, k => { pip.view.x = feet.x + 26 * Math.sin(Math.PI * k) }, EASE.linear).then(() => { if (!bouncing) pip.set('stand') }) } break
      case 'pip.look': pip.set('stand'); break
      case 'pip.cheer': cheer(instant); break
      case 'machine.lever.pull': over(instant, 0.32, k => { swing.rotation = -0.42 + 0.84 * k; knob.alpha = (isItem ? 0.55 : 0) * (1 - k) }, EASE.back); break
      case 'machine.gears.turn': {
        // item 은 물건과 같은 시계로, crane 은 상자와 같은 시계로 돈다
        if (isItem) over(instant, short ? 0.62 : 1.25, k => { turnTo(k, 1); slide = RUN * k; layBelt() }, EASE.inOut)
        else over(instant, 1.1, k => turnTo(k, down ? -1 : 1), EASE.inOut)
        break
      }
      case 'machine.lamp.light': { const l = lamps[s.n ?? 0]; if (l) over(instant, 0.18, k => { l.on.alpha = k; l.glow.alpha = 0.4 * k }) ; break }
      case 'machine.pipe.puff': if (!instant) { burst('puff', pipe.x, 196, 9); void tw.run(0.3, k => { pipe.scale.y = kit.unit * (1 + 0.14 * Math.sin(Math.PI * k)) }, EASE.linear) } break
      case 'machine.belt.carry': if (itemPic) { itemPic.visible = true; const x0 = 690; over(instant, short ? 0.52 : 0.65, k => { itemPic.x = x0 + (ITEM_X - x0) * k }, EASE.out) } break
      case 'item.show':
        if (itemPic) { itemPic.visible = true; itemPic.x = ITEM_X; over(instant, 0.38, k => { itemPic.scale.set(itemUnit * (1 + 0.55 * k)); itemPic.y = BELT.y - 6 - (instant ? 0 : 60 * Math.sin(Math.PI * Math.min(1, k))); itemGlow.position.set(ITEM_X, BELT.y - 96); itemGlow.scale.set(4.2 * k); itemGlow.alpha = 0.55 * k }, EASE.back) }
        if (!instant) burst('confetti', ITEM_X, BELT.y - 150, 22)
        break
      case 'machine.crane.lift': case 'machine.crane.lower': { const y0 = loadY, y1 = s.move === 'lift' ? CRANE.high : CRANE.low; over(instant, 1.1, k => { loadY = y0 + (y1 - y0) * k; layLoad() }, EASE.inOut); break }
    }
  }
  let bouncing = false, told = 0
  const cheer = (instant: boolean) => { bouncing = true; pip.cheer(); if (!instant) void tw.run(0.5, k => { pip.view.y = feet.y - 42 * Math.sin(Math.PI * k) }, EASE.linear) }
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
    urls, used: () => kit.used(), ...(isItem ? { hit: { x: 178, y: 372, w: 180, h: 240 } } : {}),
    ambient: reduced ? [] : ['breath'], probe: () => ({ ambientScale: ambientScale(io.listening(), reduced), particles: bits.length }),
    shed(f) { off.add(f) }, resize: relayout, destroy() { tw.clear(); player = null },
    tick(dt, now) {
      tw.advance(dt); player?.advance(dt)
      if (crown) crown.rotation = Math.sin(now * 1.3) * 0.012 * ambientScale(io.listening(), reduced) + Math.sin(drive * 9) * 0.02
      // 낱말이 들리는 동안 그 물건이 살랑거린다: 말과 물건이 한 짝으로 보이고, 긴 낱말에도 멈춰 서지 않는다
      if (itemPic && !reduced) { told += ((io.voice?.() && io.listening() ? 1 : 0) - told) * Math.min(1, dt * 9); itemPic.rotation = 0.07 * told * Math.sin(now * 6.4) }
      pip.tick(dt, now); shade.alpha = Math.max(0.25, 1 - (feet.y - pip.view.y) / 160)
      for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.life += dt; if (b.life >= b.max) { b.s.destroy(); bits.splice(i, 1); continue } b.vy += b.g * dt; b.s.x += b.vx * dt; b.s.y += b.vy * dt; b.s.rotation += b.spin * dt; b.s.alpha = 1 - (b.life / b.max) ** 2 }
    },
    play(name, hooks) { short = name.endsWith('-short'); return new Promise<void>(res => { const q = MACHINE_SEQUENCES[name as keyof typeof sequences]; if (!q) { res(); return } player = new SequencePlayer(q, (s, i) => perform(s, i, hooks), () => { player = null; res() }) }) },
    skip() { if (player) { tw.finish(); player.skip() } },
  }
}
