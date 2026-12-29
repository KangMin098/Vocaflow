// apps/web/src/components/kids/papercut/motion/letters/letters-scene.ts
// 글자 친구 — build: 떨어져 있던 글자가 차례로 깨어나 붙고, 낱말을 들려준 뒤 카드가 뒤집혀 그 물건이 된다 · swap: 글자 하나가 바뀌면 다른 낱말, 다른 물건이 된다.
// 글자의 자리와 몸짓은 여기서 셈하고, 그리는 것은 화면(SVG 글자)이 한다.
// 낱소리 녹음이 없어도 「글자마다 소리가 하나 · 이으면 낱말」이 보이게 한다: 글자 밑에 소리 단추가 하나씩 놓이고(짧게 터지는 소리는 점, 길게 나는 소리는 띠, 모음은 고리),
// 주인공의 입이 그 모양을 따라 하고, 붙으면 단추가 한 줄로 이어지고, 낱말이 들리는 동안(voice-window) 구슬이 그 줄을 왼쪽에서 오른쪽으로 훑는다.
import { gameUrl } from '../world/ground'
import type { Container, Graphics, Sprite, Texture } from 'pixi.js'
import { fitStage } from '../castle/gate-scene'
import { BODY_RIG, makeBodyKit } from '../body/parts'
import { SequencePlayer, type Sequence, type Step } from '../castle/sequence'
import { EASE, Tweens } from '../castle/tweens'
import { ambientScale, seeded, type Feature } from '../core'
import { artSheet, BODY_SHEET } from '../grow/cast'
import { leadNow } from '../grow/growth'
import { clamp, glad, moveReach, rest } from '../grow/stances'
import type { ShellHandle, ShellHooks, ShellIO } from '../MomentShell'
import type { SceneContext } from '../PixiStage'
import sequences from './letters-sequences.json'
import { pictureTexture, type PictureRef } from '../picture'
import { friendRig, type FriendInput } from '../rig/friend-rig'
import { pipRig } from '../rig/pip-rig'
import { layoutX, makeLettersKit, moveOf, swapAt } from './parts'

export type LettersAssets = { atlas: string; bg: string; pipSheet: string; pipSit: string; pipCheer: string; /** 곁에서 보는 섬 친구(있으면) */ friend?: FriendInput }
export const LETTERS_SEQUENCES = sequences as Record<keyof typeof sequences, Sequence>
/** 글자 하나의 모습: 밑줄 가운데가 (x, y) */
export type Pose = { x: number; y: number; sx: number; sy: number; r: number; on: boolean }
export type LettersInput = {
  assets: LettersAssets
  units: readonly string[]
  /** 그림 한 장의 주소, 또는 앱 낱말 그림의 한 칸 */
  picture: string | PictureRef
  /** 바꾸기 전 낱말. 글자 조각 하나만 다르다 */
  from?: { units: readonly string[]; picture: string | PictureRef }
  /** 조각마다의 너비(장면 단위). from 이 있으면 끝에 나갈 조각의 너비가 하나 더 */
  measure: () => Promise<number[]>
  place: (i: number, pose: Pose) => void
  /** 조각마다의 글자 색(소리 단추가 같은 색이다) */
  fills?: readonly string[]
}
export const LINE = 604
export const MID = 660
export const APART = 74
/** 소리 단추가 놓이는 높이 */
export const BEADS = 654
/** 소리가 없을 때 훑는 시간(초) */
export const SWEEP_S = 0.34
/** 낱말이 들리는 동안 구슬이 줄의 어디에 있나(0~1). at = 말을 틀기 시작한 뒤의 초 */
export const sweepAt = (at: number, voice?: { start: number; end: number; missing?: true } | null): number => { const [a, b] = voice && !voice.missing ? [voice.start, Math.max(voice.start + 0.2, voice.end)] : [0, SWEEP_S]; return clamp((at - a) / (b - a)) }
export const CARD = { x: MID, y: 200, w: 340 } as const

const srcOf = (p: string | PictureRef) => (typeof p === 'string' ? p : p.src)

export async function buildLettersScene(ctx: SceneContext, io: ShellIO, input: LettersInput): Promise<ShellHandle> {
  const { PIXI, root, size, reduced } = ctx
  const A = { ...input.assets, bg: gameUrl(input.assets.bg) }, urls = [A.atlas, A.bg, BODY_SHEET, ...(artSheet(leadNow()) ? [artSheet(leadNow())!] : []), srcOf(input.picture), ...(input.from ? [srcOf(input.from.picture)] : []), ...(A.friend ? [A.friend.atlas] : [])]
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
  const picture = (p: string | PictureRef) => { const t = typeof p === 'string' ? tex(p) : pictureTexture(PIXI, tex(p.src), p), s = new PIXI.Sprite(t); s.anchor.set(0.5); s.scale.set(244 / Math.max(t.width, t.height)); s.y = 160; return s }
  const now1 = picture(input.picture), was = input.from ? picture(input.from.picture) : null
  face.addChild(kit.sprite('cardFront', 0.5, 0), now1); if (was) { face.addChild(was); now1.visible = false }
  face.visible = !!was; blank.visible = !was
  const turner = new PIXI.Container(); turner.addChild(blank, face); card.addChild(turner)
  for (const x of [-112, 112]) { const p = kit.sprite('peg', 0.5, 0.42); p.position.set(x, 4); card.addChild(p) }
  const glow = kit.sprite('glow'); glow.blendMode = 'add'; glow.alpha = 0; glow.scale.set(6); put(back, glow, CARD.x, CARD.y); back.setChildIndex(glow, 0)

  // ── 핍 ──
  const TALL = 232, me = pipRig(PIXI, BODY_RIG, makeBodyKit(PIXI, tex(BODY_SHEET)).sprite, TALL), mk = TALL / BODY_RIG.height, feet = { x: 122, y: LINE }
  let cheer = 0, hop = 0, sounding: { i: number; k: number } | null = null, said = -1, sweep = 0, merge = 0
  const shade = put(actors, new PIXI.Graphics().ellipse(0, 0, 50, 9).fill({ color: 0x5b3516, alpha: 0.26 }), feet.x, LINE + 3); put(actors, me.view, feet.x, feet.y)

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

  // ── 소리 단추 ──
  const row = put(actors, new PIXI.Graphics(), 0, 0), knob = put(actors, new PIXI.Graphics(), 0, 0), lit = letters.map(() => 0), ink = (i: number) => input.fills?.[i] ?? '#ffcf47'
  const half = (i: number) => { const m = moveOf(letters[i].unit), w = widths[i] ?? 120; return m === 'long' ? Math.max(36, w * 0.36) : m === 'round' ? 21 : 13 }
  const drawRow = () => {
    row.clear(); knob.clear(); const y = BEADS, live = letters.map((l, i) => ({ l, i })).filter(q => q.l.on && (q.i < N || swap)), main = live.filter(q => q.i < N), a = main[0], b = main[main.length - 1]
    // 이어진 줄: 단추들을 꿴 종이 띠
    if (merge > 0 && a && b) { const x0 = a.l.x - half(a.i) - 24, x1 = b.l.x + half(b.i) + 24, xm = (x0 + x1) / 2, hw = ((x1 - x0) / 2) * merge; row.roundRect(xm - hw, y - 25, hw * 2, 58, 27).fill({ color: 0x5b3516, alpha: 0.2 }).roundRect(xm - hw, y - 29, hw * 2, 56, 27).fill(0xfff8e6); if (sweep > 0) row.roundRect(x0 + 6, y - 23, Math.max(44, (x1 - x0 - 12) * sweep), 44, 22).fill({ color: 0xffd869, alpha: 0.55 }) }
    for (const { l, i } of live) {
      const m = moveOf(l.unit), v = lit[i], h = half(i), k = 1 + 0.32 * (sounding?.i === i ? Math.sin(Math.PI * sounding.k) : 0), fade = i >= N ? Math.max(0, 1 - l.hop / 160) : 1, c = v > 0 ? ink(i) : '#fffaf0', al = (0.72 + 0.28 * v) * fade
      const shape = (g: Graphics, dy: number) => (m === 'long' ? g.roundRect(l.x - h * k, y - 9 * k + dy, 2 * h * k, 18 * k, 9 * k) : g.circle(l.x, y + dy, h * k))
      shape(row, 4).fill({ color: 0x4a3018, alpha: 0.34 * fade }); shape(row, 0).fill({ color: c, alpha: al }); shape(row, 0).stroke({ width: 3, color: 0xffffff, alpha: 0.8 * fade }); if (m === 'round') row.circle(l.x, y, 8 * k).fill({ color: 0xfff8e6, alpha: fade })
    }
    if (said >= 0 && a && b && !reduced) { const x = a.l.x - half(a.i) + (b.l.x + half(b.i) - a.l.x + half(a.i)) * sweep; if (sweep > 0 && sweep < 1) { knob.circle(x, y + 5, 23).fill({ color: 0x4a3018, alpha: 0.3 }); knob.circle(x, y, 23).fill(0xffffff).circle(x, y, 15).fill(0xff8f5a) } }
  }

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
    const m = moveOf(l.unit), s = (k: number) => Math.sin(Math.PI * k), i = letters.indexOf(l); lit[i] = 1; if (!instant) { sounding = { i, k: 0 }; void tw.run(m === 'pop' ? 0.24 : 0.36, k => { sounding = k >= 1 ? null : { i, k } }, EASE.linear) }
    if (m === 'pop') over(instant, 0.3, k => { l.hop = 64 * s(k); l.sx = 1 - 0.1 * s(k); l.sy = 1 + 0.16 * s(k) }, EASE.linear)
    else if (m === 'long') over(instant, 0.42, k => { l.sx = 1 + 0.3 * s(k); l.sy = 1 - 0.12 * s(k); l.lean = 5 * Math.sin(k * 6 * Math.PI) * s(k) }, EASE.linear)
    else over(instant, 0.38, k => { l.sx = l.sy = 1 + 0.26 * s(k) }, EASE.linear)
  }
  const perform = (s: Step, instant: boolean, hooks: ShellHooks) => {
    if (!instant && s.sound) hooks.sound(s.sound)
    switch (`${s.part}.${s.move}`) {
      case 'line.say': if (!instant) { said = 0; hooks.say() } else sweep = 1; break
      case 'pip.look': cheer = 0; if (swap) letters.forEach((l, i) => { if (i !== at) lit[i] = 1 }); if (swap) merge = 1; break
      case 'pip.cheer': if (pal) over(instant, 0.2, k => { joy = k }, EASE.out); over(instant, 0.2, k => { cheer = k }, EASE.out); if (!instant) void tw.run(0.45, k => { hop = 42 * Math.sin(Math.PI * k) }, EASE.linear); break
      case 'letter.wake': { const l = letters[s.n ?? 0]; if (l) wake(l, instant); if (pal && !instant) void tw.run(0.34, k => { nod = Math.sin(Math.PI * k) }, EASE.linear); break }
      case 'letter.leave': if (swap) { const l = letters[N], x0 = l.x; over(instant, 0.5, k => { l.x = x0 - side * 300 * k; l.hop = 210 * Math.sin(Math.PI * Math.min(1, k * 0.62)) + 620 * Math.max(0, k - 0.5); l.r = -side * 50 * k; if (k >= 1) l.on = false }, EASE.linear) } break
      case 'letter.arrive': if (swap) { const l = letters[at]; l.on = true; const x1 = joined[at]; over(instant, 0.42, k => { l.x = x1 - side * 250 * (1 - k); l.hop = 250 * (1 - k) + 40 * Math.sin(Math.PI * k); l.r = -side * 24 * (1 - k) }, EASE.out); if (!instant) void tw.wait(0.4).then(() => { wake(l, false); burst('puff', x1, LINE - 6, 6, 90) }) } break
      case 'letters.join':
        over(instant, 0.3, k => { merge = Math.max(merge, k) }, EASE.out); letters.slice(0, N).forEach((l, i) => { const x0 = l.x; over(instant, 0.26, k => { l.x = x0 + (joined[i] - x0) * k }, EASE.in) })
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
    spots.clear(); drawRow()
    letters.forEach((l, i) => { input.place(i, { x: l.x, y: l.y - l.hop, sx: l.sx, sy: l.sy, r: l.r + l.lean, on: l.on }); if (l.on) { const near = Math.max(0, 1 - l.hop / 240); spots.ellipse(l.x, LINE + 6, (widths[i] ?? 120) * 0.46 * l.sx * (0.6 + 0.4 * near), 9).fill({ color: 0x5b3516, alpha: 0.26 * near }) } })
  }
  /** 주인공: 깨어나는 글자를 보며 입으로 그 모양을 따라 하고, 훑는 동안 손으로 줄을 따라간다. 뜻이 나오면 기뻐한다 */
  const hero = (clock: number) => {
    const o = rest(me, clock, reduced), s = sounding, m = s ? moveOf(letters[s.i].unit) : null, going = said >= 0 && sweep < 1 && cheer <= 0
    me.turn(0.75 * (1 - cheer)); me.eyes((clock + 0.4) % 3.9 < 3.76, 8 * (1 - cheer), s ? 3 : 0)
    if (s && m) { const v = Math.sin(Math.PI * s.k); if (m === 'round') me.face('oh'); me.mouth(m === 'round' ? 'mouthOpen' : m === 'pop' ? (s.k > 0.3 ? 'mouthOpen' : 'mouthChew') : 'mouthChew'); if (!reduced) { me.joint('head').rotation += (m === 'pop' ? 0.09 : 0.05) * v; me.joint('body').rotation += 0.05 * v } }
    if ((going || s) && !reduced) { me.front('arm-upper-r', true); moveReach(me, 'r', 1330, 1240 - (going ? 60 * Math.sin(Math.PI * sweep) : 40), going ? 1 : 0.8, -1); me.hand('r', 'open') }
    if (going) me.mouth(Math.sin(said * 16) > -0.2 ? 'mouthOpen' : 'mouthSmile')
    if (cheer > 0) { me.face('happy'); glad(me, cheer, Math.sin(clock * 9)) }
    me.view.position.set(feet.x + o.x * mk, feet.y + o.y * mk - hop); me.view.scale.set(mk)
  }
  hero(0); show(); pal?.pose(0, { look: -0.8 })
  let player: SequencePlayer | null = null
  return {
    urls, used: () => ['letter', ...kit.used()], ambient: reduced ? [] : ['breath', 'card'], probe: () => ({ ambientScale: ambientScale(io.listening(), reduced), particles: bits.length }),
    shed(f) { off.add(f) }, resize: relayout, destroy() { tw.clear(); player = null },
    tick(dt, clock) {
      tw.advance(dt); player?.advance(dt)
      card.rotation = Math.sin(clock * 1.1) * 0.014 * ambientScale(io.listening(), reduced)
      if (pal) { pal.pose(clock, { joy, nod, look: -0.8, still: reduced }); pal.view.y = spot.y - hop * 0.8 }
      // 낱말이 들리는 동안 구슬이 줄을 훑고, 지나는 글자가 살짝 들린다
      if (said >= 0 && cheer <= 0) { said += dt; const was = sweep, x = (v: number) => letters[0].x - half(0) + (letters[N - 1].x + half(N - 1) - letters[0].x + half(0)) * v; sweep = Math.max(sweep, sweepAt(said, io.voice?.())); if (!reduced) for (const l of letters.slice(0, N)) if (x(was) < l.x && x(sweep) >= l.x) void tw.run(0.24, k => { l.hop = 22 * Math.sin(Math.PI * k) }, EASE.linear) }
      hero(clock); shade.alpha = Math.max(0.25, 1 - (feet.y - me.view.y) / 160); show()
      for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.life += dt; if (b.life >= b.max) { b.s.destroy(); bits.splice(i, 1); continue } b.vy += b.g * dt; b.s.x += b.vx * dt; b.s.y += b.vy * dt; b.s.rotation += b.spin * dt; b.s.alpha = 1 - (b.life / b.max) ** 2 }
    },
    play(name, hooks) { return new Promise<void>(res => { const q = LETTERS_SEQUENCES[name as keyof typeof sequences]; if (!q) { res(); return } player = new SequencePlayer(q, (s, i) => perform(s, i, hooks), () => { player = null; res() }) }) },
    skip() { if (player) { tw.finish(); player.skip() } },
  }
}
