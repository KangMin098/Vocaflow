// apps/web/src/components/kids/papercut/motion/letters/letters-scene.ts
// 글자 친구 — build: 떨어져 있던 글자가 차례로 깨어나 붙고, 낱말을 들려준 뒤 카드가 뒤집혀 그 물건이 된다 · swap: 글자 하나가 바뀌면 다른 낱말, 다른 물건이 된다.
// 글자의 자리와 몸짓은 여기서 셈하고, 그리는 것은 화면(SVG 글자)이 한다.
import type { Container, Sprite, Texture } from 'pixi.js'
import { fitStage } from '../castle/gate-scene'
import { pipMaker } from '../castle/pip-actor'
import { SequencePlayer, type Sequence, type Step } from '../castle/sequence'
import { EASE, Tweens } from '../castle/tweens'
import { ambientScale, seeded, type Feature } from '../core'
import type { ShellHandle, ShellHooks, ShellIO } from '../MomentShell'
import type { SceneContext } from '../PixiStage'
import sequences from './letters-sequences.json'
import { friendRig, type FriendInput } from '../rig/friend-rig'
import { layoutX, makeLettersKit, moveOf, swapAt } from './parts'

export type LettersAssets = { atlas: string; bg: string; pipSheet: string; pipSit: string; pipCheer: string; /** 곁에서 보는 섬 친구(있으면) */ friend?: FriendInput }
export const LETTERS_SEQUENCES = sequences as Record<keyof typeof sequences, Sequence>
/** 글자 하나의 모습: 밑줄 가운데가 (x, y) */
export type Pose = { x: number; y: number; sx: number; sy: number; r: number; on: boolean }
export type LettersInput = {
  assets: LettersAssets
  units: readonly string[]
  picture: string
  /** 바꾸기 전 낱말. 글자 조각 하나만 다르다 */
  from?: { units: readonly string[]; picture: string }
  /** 조각마다의 너비(장면 단위). from 이 있으면 끝에 나갈 조각의 너비가 하나 더 */
  measure: () => Promise<number[]>
  place: (i: number, pose: Pose) => void
}
export const LINE = 604
export const MID = 660
export const APART = 74
export const CARD = { x: MID, y: 200, w: 340 } as const

export async function buildLettersScene(ctx: SceneContext, io: ShellIO, input: LettersInput): Promise<ShellHandle> {
  const { PIXI, root, size, reduced } = ctx
  const A = input.assets, urls = [A.atlas, A.bg, A.pipSheet, A.pipSit, A.pipCheer, input.picture, ...(input.from ? [input.from.picture] : []), ...(A.friend ? [A.friend.atlas] : [])]
  await PIXI.Assets.load(urls)
  const widths = await input.measure()
  const tex = (u: string) => PIXI.Assets.get<Texture>(u), tw = new Tweens(reduced), rnd = seeded(29), kit = makeLettersKit(PIXI, tex(A.atlas))
  const bg = new PIXI.Sprite(tex(A.bg)); bg.anchor.set(0.5, 0.62)
  const world = new PIXI.Container(), back = new PIXI.Container(), actors = new PIXI.Container(), fx = new PIXI.Container()
  root.addChild(bg, world); world.addChild(back, actors, fx)
  const put = <T extends Container>(to: Container, s: T, x: number, y: number) => { s.position.set(x, y); to.addChild(s); return s }

  // ── 빨랫줄에 걸린 카드 ──
  back.addChild(new PIXI.Graphics().moveTo(-1500, -40).quadraticCurveTo(MID, 78, 2800, -40).stroke({ width: 5, color: 0xb9773a }))
  const card = put(back, new PIXI.Container(), CARD.x, 26), face = new PIXI.Container(), blank = kit.sprite('cardBack', 0.5, 0)
  const picture = (url: string) => { const t = tex(url), s = new PIXI.Sprite(t); s.anchor.set(0.5); s.scale.set(244 / Math.max(t.width, t.height)); s.y = 160; return s }
  const now1 = picture(input.picture), was = input.from ? picture(input.from.picture) : null
  face.addChild(kit.sprite('cardFront', 0.5, 0), now1); if (was) { face.addChild(was); now1.visible = false }
  face.visible = !!was; blank.visible = !was
  const turner = new PIXI.Container(); turner.addChild(blank, face); card.addChild(turner)
  for (const x of [-112, 112]) { const p = kit.sprite('peg', 0.5, 0.42); p.position.set(x, 4); card.addChild(p) }
  const glow = kit.sprite('glow'); glow.blendMode = 'add'; glow.alpha = 0; glow.scale.set(6); put(back, glow, CARD.x, CARD.y); back.setChildIndex(glow, 0)

  // ── 핍 ──
  const pip = pipMaker(PIXI, { sheet: tex(A.pipSheet), sit: tex(A.pipSit), cheer: tex(A.pipCheer) }, reduced)(190)
  const feet = { x: 178, y: LINE }
  const shade = put(actors, new PIXI.Graphics().ellipse(0, 0, 50, 9).fill({ color: 0x5b3516, alpha: 0.26 }), feet.x, LINE + 3); put(actors, pip.view, feet.x, feet.y)

  // ── 섬 친구: 오른쪽에서 글자를 보다가 같이 기뻐한다 ──
  const pal = A.friend ? friendRig(PIXI, A.friend.name, tex(A.friend.atlas), 236) : null, spot = { x: 1186, y: LINE }
  let joy = 0, nod = 0
  if (pal) { put(actors, new PIXI.Graphics().ellipse(0, 0, 46, 8).fill({ color: 0x5b3516, alpha: 0.26 }), spot.x, LINE + 3); put(actors, pal.view, spot.x, spot.y) }

  // ── 글자 ──
  const N = input.units.length, at = input.from ? swapAt(input.from.units, input.units) : null, swap = input.from !== undefined && at !== null
  const now = widths.slice(0, N), old = [...now]; if (swap) old[at] = widths[N] ?? now[at]
  const apart = layoutX(now, APART, MID), joined = layoutX(now, 2, MID), before = layoutX(old, 2, MID)
  /** 오른쪽 끝 글자는 오른쪽으로 드나든다 — 카드와 남은 글자를 가리지 않게 */
  const side = at !== null && at === N - 1 ? -1 : 1
  type L = Pose & { unit: string; hop: number; lean: number }
  const letters: L[] = input.units.map((unit, i) => ({ unit, x: swap ? before[i] : apart[i], y: LINE, sx: 1, sy: 1, r: 0, on: !(swap && i === at), hop: 0, lean: 0 }))
  if (swap && input.from) letters.push({ unit: input.from.units[at], x: before[at], y: LINE, sx: 1, sy: 1, r: 0, on: true, hop: 0, lean: 0 })
  const spots = put(actors, new PIXI.Graphics(), 0, 0); actors.setChildIndex(spots, 0)

  const off = new Set<Feature>(), bits: { s: Sprite; vx: number; vy: number; g: number; spin: number; life: number; max: number }[] = []
  const burst = (kind: 'puff' | 'confetti', x: number, y: number, n: number, spread = 30) => {
    if (reduced || off.has('particles')) return
    for (let i = 0; i < n; i++) {
      const s = put(fx, kit.sprite(kind === 'confetti' ? (['bitA', 'bitB', 'bitC'] as const)[i % 3] : 'puff'), x + (rnd() - 0.5) * spread, y), a = -Math.PI * (0.1 + 0.8 * rnd()), v = kind === 'confetti' ? 190 + rnd() * 240 : 50 + rnd() * 60
      s.scale.set(s.scale.x * (0.5 + rnd() * 0.7)); bits.push({ s, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: kind === 'confetti' ? 520 : 0, spin: (rnd() - 0.5) * 8, life: 0, max: kind === 'confetti' ? 1.4 : 0.6 })
    }
  }
  const over = (instant: boolean, dur: number, on: (k: number) => void, ease: (t: number) => number = EASE.out) => { if (instant) on(1); else { on(ease(0)); void tw.run(dur, on, ease) } }
  const wake = (l: L, instant: boolean) => {
    const m = moveOf(l.unit), s = (k: number) => Math.sin(Math.PI * k)
    if (m === 'pop') over(instant, 0.3, k => { l.hop = 64 * s(k); l.sx = 1 - 0.1 * s(k); l.sy = 1 + 0.16 * s(k) }, EASE.linear)
    else if (m === 'long') over(instant, 0.42, k => { l.sx = 1 + 0.3 * s(k); l.sy = 1 - 0.12 * s(k); l.lean = 5 * Math.sin(k * 6 * Math.PI) * s(k) }, EASE.linear)
    else over(instant, 0.38, k => { l.sx = l.sy = 1 + 0.26 * s(k) }, EASE.linear)
  }
  const perform = (s: Step, instant: boolean, hooks: ShellHooks) => {
    if (!instant && s.sound) hooks.sound(s.sound)
    switch (`${s.part}.${s.move}`) {
      case 'line.say': if (!instant) hooks.say(); break
      case 'pip.look': pip.set('stand'); break
      case 'pip.cheer': if (pal) over(instant, 0.2, k => { joy = k }, EASE.out); pip.cheer(); if (!instant) void tw.run(0.45, k => { pip.view.y = feet.y - 42 * Math.sin(Math.PI * k) }, EASE.linear); break
      case 'letter.wake': { const l = letters[s.n ?? 0]; if (l) wake(l, instant); if (pal && !instant) void tw.run(0.34, k => { nod = Math.sin(Math.PI * k) }, EASE.linear); break }
      case 'letter.leave': if (swap) { const l = letters[N], x0 = l.x; over(instant, 0.5, k => { l.x = x0 - side * 300 * k; l.hop = 210 * Math.sin(Math.PI * Math.min(1, k * 0.62)) + 620 * Math.max(0, k - 0.5); l.r = -side * 50 * k; if (k >= 1) l.on = false }, EASE.linear) } break
      case 'letter.arrive': if (swap) { const l = letters[at]; l.on = true; const x1 = joined[at]; over(instant, 0.42, k => { l.x = x1 - side * 250 * (1 - k); l.hop = 250 * (1 - k) + 40 * Math.sin(Math.PI * k); l.r = -side * 24 * (1 - k) }, EASE.out); if (!instant) void tw.wait(0.4).then(() => { wake(l, false); burst('puff', x1, LINE - 6, 6, 90) }) } break
      case 'letters.join':
        letters.slice(0, N).forEach((l, i) => { const x0 = l.x; over(instant, 0.26, k => { l.x = x0 + (joined[i] - x0) * k }, EASE.in) })
        if (!instant) void tw.wait(0.26).then(() => { burst('puff', MID, LINE - 10, 8, 260); void tw.run(0.24, k => { for (const l of letters.slice(0, N)) { l.sx = 1 - 0.08 * Math.sin(Math.PI * k); l.sy = 1 + 0.08 * Math.sin(Math.PI * k) } }, EASE.linear) })
        break
      case 'letters.dance': letters.slice(0, N).forEach((l, i) => { if (!instant) void tw.run(0.36, k => { l.hop = 40 * Math.sin(Math.PI * k) }, EASE.linear, i * 0.09) }); break
      // 글자가 떠나면 그림도 가린다 — hat 위에 고양이가 남아 있지 않게
      case 'card.hide': over(instant, 0.36, k => { if (k >= 0.5) { face.visible = false; blank.visible = true } turner.scale.x = Math.max(0.02, Math.abs(1 - 2 * Math.min(1, k))) }, EASE.inOut); break
      case 'card.turn':
        // 앞뒤로 넘어가며 가운데서 그림이 바뀐다
        over(instant, 0.46, k => { const half = k < 0.5; if (!half) { face.visible = true; blank.visible = false; now1.visible = true; if (was) was.visible = false } turner.scale.x = Math.max(0.02, Math.abs(1 - 2 * Math.min(1, k))); glow.alpha = 0.7 * k }, EASE.inOut)
        if (!instant) void tw.wait(0.3).then(() => { burst('confetti', CARD.x, CARD.y, 24, 200); void tw.run(0.34, k => { now1.scale.set((244 / Math.max(now1.texture.width, now1.texture.height)) * (1 + 0.16 * Math.sin(Math.PI * k))) }, EASE.linear) })
        break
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
  const show = () => {
    spots.clear()
    letters.forEach((l, i) => { input.place(i, { x: l.x, y: l.y - l.hop, sx: l.sx, sy: l.sy, r: l.r + l.lean, on: l.on }); if (l.on) { const near = Math.max(0, 1 - l.hop / 240); spots.ellipse(l.x, LINE + 6, (widths[i] ?? 120) * 0.46 * l.sx * (0.6 + 0.4 * near), 9).fill({ color: 0x5b3516, alpha: 0.26 * near }) } })
  }
  show(); pal?.pose(0, { look: -0.8 })
  let player: SequencePlayer | null = null
  return {
    urls, used: () => ['letter', ...kit.used()], ambient: reduced ? [] : ['breath', 'card'], probe: () => ({ ambientScale: ambientScale(io.listening(), reduced), particles: bits.length }),
    shed(f) { off.add(f) }, resize: relayout, destroy() { tw.clear(); player = null },
    tick(dt, clock) {
      tw.advance(dt); player?.advance(dt)
      card.rotation = Math.sin(clock * 1.1) * 0.014 * ambientScale(io.listening(), reduced)
      if (pal) { pal.pose(clock, { joy, nod, look: -0.8, still: reduced }); pal.view.y = spot.y - (feet.y - pip.view.y) * 0.8 }
      pip.tick(dt, clock); shade.alpha = Math.max(0.25, 1 - (feet.y - pip.view.y) / 160); show()
      for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.life += dt; if (b.life >= b.max) { b.s.destroy(); bits.splice(i, 1); continue } b.vy += b.g * dt; b.s.x += b.vx * dt; b.s.y += b.vy * dt; b.s.rotation += b.spin * dt; b.s.alpha = 1 - (b.life / b.max) ** 2 }
    },
    play(name, hooks) { return new Promise<void>(res => { const q = LETTERS_SEQUENCES[name as keyof typeof sequences]; if (!q) { res(); return } player = new SequencePlayer(q, (s, i) => perform(s, i, hooks), () => { player = null; res() }) }) },
    skip() { if (player) { tw.finish(); player.skip() } },
  }
}
