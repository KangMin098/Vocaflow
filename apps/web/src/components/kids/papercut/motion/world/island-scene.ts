// apps/web/src/components/kids/papercut/motion/world/island-scene.ts
// 새 섬이 열리는 순간(설계 §5 섬 열림, 6초) — 종이배를 탄 핍이 구름 앞에 닿으면 구름이 걷히고 다음 섬이 선다.
// 섬·구름·배는 바다 지도와 같은 그림이다. 새로 그린 것은 바다 바탕과 물결뿐(art-src/game/world/make_sea.py).
import type { Container, Sprite, Texture } from 'pixi.js'
import { fitStage } from '../castle/gate-scene'
import { pipMaker } from '../castle/pip-actor'
import { SequencePlayer, type PartSpec, type Sequence, type Step } from '../castle/sequence'
import { EASE, Tweens } from '../castle/tweens'
import { ambientScale, seeded, type Feature } from '../core'
import { isCut } from '../cuts'
import type { ShellHandle, ShellHooks, ShellIO } from '../MomentShell'
import type { SceneContext } from '../PixiStage'
import { airNow, gradeOf, isDark, ISLE6_LIGHTS, orbOf, soften, worldTier } from './air'
import { animeNow } from './anime'
import { seaUrl } from './ground'
import { seaArt, type SeaArt } from './sea-art'
import { FLAG_CLOTH, FLAG_SPOTS, flagsBefore } from './flag-spots'
import sequences from './island-sequences.json'
import { friendRig, type FriendInput } from '../rig/friend-rig'

export type IslandAssets = { bg: string; waves: readonly [string, string]; clouds: readonly [string, string, string]; boat: string; pipSheet: string; pipSit: string; pipCheer: string }
export const ISLAND_SEQUENCES = sequences as Record<keyof typeof sequences, Sequence>
export const ISLAND_CATALOG: Record<string, PartSpec> = {
  boat: { moves: ['arrive'], uses: ['transition', 'story', 'growth'] },
  clouds: { moves: ['part'], uses: ['transition', 'story', 'growth'] },
  island: { moves: ['appear', 'stand'], uses: ['growth'] },
  flag: { moves: ['show', 'fly', 'stand'], uses: ['growth', 'event', 'story'] },
  flags: { moves: ['wave'], uses: ['growth'] },
  pip: { moves: ['look', 'cheer'], uses: ['learn', 'story', 'growth'] },
  line: { moves: ['say'], uses: ['growth'] },
}
/** 섬이 서는 자리와 크기(장면 1280×800) */
export const ISLAND = { x: 800, y: 604, w: 560 } as const
/** 구름 덩이: 그림 · 자리 · 크기 · 걷히는 쪽. 섬을 다 가리도록 놓는다(시험이 지킨다) */
export const CLOUDS: readonly { art: 0 | 1 | 2; x: number; y: number; w: number; to: -1 | 1; flip?: boolean }[] = [
  { art: 0, x: 640, y: 210, w: 520, to: -1 }, { art: 0, x: 960, y: 200, w: 520, to: 1, flip: true },
  { art: 1, x: 570, y: 380, w: 420, to: -1 }, { art: 1, x: 1040, y: 380, w: 430, to: 1, flip: true }, { art: 1, x: 810, y: 350, w: 460, to: 1 },
  { art: 0, x: 620, y: 545, w: 520, to: -1, flip: true }, { art: 0, x: 1000, y: 548, w: 540, to: 1 }, { art: 0, x: 810, y: 520, w: 480, to: -1 },
]

/** 유닛 마침: 이 섬(1~6)의 길가에 깃발 하나가 새로 선다. picture = 그 유닛의 낱말 그림(투명) */
export type FlagInput = { islandNo: 1 | 2 | 3 | 4 | 5 | 6; unitInLevel: number; flags: readonly [string, string, string]; picture?: string; friend?: FriendInput }
/** 깃발 장면에서는 섬을 크게 본다 */
export const ISLAND_NEAR = { x: 760, y: 664, w: 690 } as const
/** 새 깃발을 크게 보여 주는 자리(핍의 배 뒤 — 깃대 밑의 풀은 물결에 가린다)와 배율 · 꽂힌 뒤의 배율 */
const HELD = { x: 268, y: 676, k: 3.4 } as const, NEW_K = 1.25

/** 새 그림의 섬은 가운데가 큰 것 하나다. 깃발은 발치의 풀밭을 따라 선다 */
const DRAWN_SPOTS = [[0.2, 0.87], [0.8, 0.87], [0.31, 0.935], [0.69, 0.935], [0.42, 0.965], [0.58, 0.965]] as const

export async function buildIslandScene(ctx: SceneContext, io: ShellIO, input: { assets: IslandAssets; island: string; flag?: FlagInput }): Promise<ShellHandle> {
  const { PIXI, root, size, reduced } = ctx
  const F = input.flag ? { ...input.flag, flags: input.flag.flags.map(seaUrl) as unknown as FlagInput['flags'] } : undefined, drawn = animeNow(), ISLE_URL = seaUrl(input.island), ISLE = F ? ISLAND_NEAR : ISLAND
  const tier = worldTier(F?.islandNo), sea2: SeaArt = drawn ? { extra: [] } : seaArt(input.assets.bg, tier), air = airNow(), A: IslandAssets = drawn ? { ...input.assets, bg: seaUrl(input.assets.bg), waves: input.assets.waves.map(seaUrl) as unknown as IslandAssets['waves'], clouds: input.assets.clouds.map(seaUrl) as unknown as IslandAssets['clouds'], boat: seaUrl(input.assets.boat) } : { ...input.assets, bg: sea2.bg ?? input.assets.bg, waves: sea2.waves ?? input.assets.waves }, urls = [...sea2.extra, A.bg, ...A.waves, ...A.clouds, A.boat, A.pipSheet, A.pipSit, A.pipCheer, ISLE_URL, ...(F ? [...F.flags, ...(F.picture ? [F.picture] : []), ...(F.friend ? [F.friend.atlas] : [])] : [])]
  await PIXI.Assets.load(urls)
  const tex = (u: string) => PIXI.Assets.get<Texture>(u), tw = new Tweens(reduced), rnd = seeded(77)
  const bg = new PIXI.Sprite(tex(A.bg)); bg.anchor.set(0.5, 400 / 900)
  const world = new PIXI.Container(), far = new PIXI.Container(), sky = new PIXI.Container(), sea = new PIXI.Container(), near = new PIXI.Container()
  root.addChild(bg, world); world.addChild(far, sky, sea, near)
  if (sea2.far) { const t = tex(sea2.far), s = new PIXI.TilingSprite({ texture: t, width: 4200, height: t.height * 0.86 }); s.tileScale.set(0.86); s.alpha = 0.9; s.position.set(-1460, 402 - t.height * 0.86); s.tilePosition.x = 200; if (tier === 3) s.tint = gradeOf(air); world.addChildAt(s, 0) }
  const orb = tier === 3 && sea2.light ? orbOf(PIXI, tex(sea2.light), air, { x: 200, y: 140, w: 1700, h: 300 }) : null; if (orb) world.addChildAt(orb.view, 0)
  if (tier === 3 && !drawn) { const g = gradeOf(air); bg.tint = near.tint = g; sky.tint = soften(g, 0.72); far.tint = soften(g, 0.5); sea.tint = soften(g, 0.28) }

  // ── 섬: 물에서 조금 잠긴 채 있다가 솟는다 ──
  const isle = new PIXI.Sprite(tex(ISLE_URL)); isle.anchor.set(0.5, 0.965)
  const unit = ISLE.w / isle.texture.width
  const setIsle = (k: number) => { isle.scale.set(unit * (0.9 + 0.1 * k)); isle.position.set(ISLE.x, ISLE.y + 26 * (1 - k)) }
  setIsle(F ? 1 : 0); far.addChild(isle)
  const companion = F?.friend ? friendRig(PIXI, F.friend.name, tex(F.friend.atlas), 190) : null
  if (companion) { companion.view.position.set(ISLE.x + 210, ISLE.y - 30); far.addChild(companion.view) }
  const mirror = new PIXI.Graphics().ellipse(ISLE.x, ISLE.y - 26, ISLE.w * 0.47, 34).fill({ color: 0x0f5f5f, alpha: 0.32 }); far.addChildAt(mirror, 0)

  if (F && tier === 3 && sea2.light && isDark(air.time) && input.island.endsWith('map-island-6.webp')) for (const [u, v, k] of ISLE6_LIGHTS.filter((_, i) => !isCut('glow') || i % 3 === 0)) { const s = new PIXI.Sprite(tex(sea2.light)); s.anchor.set(0.5); s.blendMode = 'add'; s.tint = 0xffbf5c; s.alpha = 0.9; s.scale.set((180 * k) / s.texture.width); s.position.set(ISLE.x + (u - 0.5) * ISLE.w, ISLE.y + (v - 0.965) * isle.texture.height * unit); far.addChild(s) }

  // ── 깃발: 앞서 마친 유닛은 이미 서 있고, 이번 것이 날아와 꽂힌다 ──
  type Flag = { view: Container; cloth: Container; seed: number; no: number; art: Sprite }
  const poles: Flag[] = [], wave = { k: 0 }
  let fresh: (Flag & { x: number; y: number }) | null = null
  if (F) {
    const { standing } = flagsBefore(F.unitInLevel), spots = drawn ? DRAWN_SPOTS : FLAG_SPOTS[F.islandNo], W = 96
    for (const i of [...Array(standing + 1).keys()].sort((p, q) => spots[p][1] - spots[q][1])) { // 먼 것부터 그린다
      const tone = i % 3, view = new PIXI.Container(), cloth = new PIXI.Container(), art = new PIXI.Sprite(tex(F.flags[tone])), t = art.texture
      art.anchor.set(0.2, 0.93); cloth.addChild(art); cloth.scale.set(W / t.width); view.addChild(cloth)
      if (i === standing && F.picture) { const p = new PIXI.Sprite(tex(F.picture)), c = FLAG_CLOTH[tone]; p.anchor.set(0.5); p.scale.set((c.w * t.width) / Math.max(p.texture.width, p.texture.height)); p.position.set((c.x - 0.2) * t.width, (c.y - 0.93) * t.height); cloth.addChild(p) }
      const x = ISLE.x + (spots[i][0] - 0.5) * ISLE.w, y = ISLE.y + (spots[i][1] - 0.965) * isle.texture.height * unit
      view.position.set(x, y); far.addChild(view)
      const f = { view, cloth, seed: i * 1.7, no: i, art }; poles.push(f)
      if (i === standing) { fresh = { ...f, x, y }; view.visible = false }
    }
  }

  // 깃대 밑의 풀은 땅에 꽂힌 뒤에만 보인다(바다 위를 풀이 날아가지 않게)
  const bare = (f: Flag): (() => void) => {
    const full = f.art.texture, h = Math.round(full.frame.height * 0.75)
    f.art.texture = new PIXI.Texture({ source: full.source, frame: new PIXI.Rectangle(full.frame.x, full.frame.y, full.frame.width, h) }); f.art.anchor.set(0.2, (0.93 * full.frame.height) / h)
    return () => { f.art.texture = full; f.art.anchor.set(0.2, 0.93) }
  }
  const root0 = fresh ? bare(fresh) : () => undefined

  const puffs = (F ? [] : CLOUDS).map(c => { const s = new PIXI.Sprite(tex(A.clouds[c.art])); s.anchor.set(0.5); const u = c.w / s.texture.width; s.scale.set(c.flip ? -u : u, u); s.position.set(c.x, c.y); sky.addChild(s); return { s, c, away: 0 } })
  const setClouds = (k: number) => { for (const p of puffs) { p.away = k; p.s.alpha = k > 0.75 ? 1 - (k - 0.75) / 0.25 : 1 } }

  const waves = A.waves.map((u, i) => { const t = new PIXI.TilingSprite({ texture: tex(u), width: 4200, height: 148 }); t.tilePosition.y = -1; t.position.set(-1460, [612, 706][i]); if (tier === 3 && !i && !drawn) t.tint = gradeOf(air); (i ? near : sea).addChild(t); return t })
  near.addChild(new PIXI.Graphics().rect(-1460, 848, 4200, 1600).fill(drawn ? 0x14709e : 0x1a7675))

  // ── 배와 핍: 핍은 뱃전 뒤에 선다 ──
  const boat = new PIXI.Container(), hull = new PIXI.Sprite(tex(A.boat)); hull.anchor.set(0.5, 0.86); const bu = 300 / hull.texture.width; hull.scale.set(bu)
  const pip = pipMaker(PIXI, { sheet: tex(A.pipSheet), sit: tex(A.pipSit), cheer: tex(A.pipCheer) }, reduced)(168)
  const pipBase = drawn ? { x: -66, y: -40 } : { x: -62, y: -58 }; pip.view.position.set(pipBase.x, pipBase.y); pip.sit()
  // 뱃전 앞 종이만 다시 얹어 다리를 가린다
  const hullFront = new PIXI.Sprite(tex(A.boat)); hullFront.anchor.copyFrom(hull.anchor); hullFront.scale.copyFrom(hull.scale)
  const lip = new PIXI.Graphics().poly([-150, -132, -95, -92, -22, -62, 0, -58, 26, -64, 98, -94, 150, -126, 150, 60, -150, 60]).fill(0xffffff); hullFront.mask = lip
  boat.addChild(hull, pip.view, hullFront, lip)
  sea.addChild(boat)
  const DOCK = F ? { x: 222, y: 700 } : { x: 300, y: 680 }
  let sail = 0
  const setSail = (k: number) => { sail = k; boat.x = -260 + (DOCK.x + 260) * k }
  setSail(F ? 1 : 0)

  const off = new Set<Feature>(), bits: { s: Sprite; vx: number; vy: number; life: number; spin: number; max: number }[] = []
  const burst = (x: number, y: number, n: number, spread = ISLE.w * 0.8) => {
    if (reduced || off.has('particles')) return
    for (let i = 0; i < n; i++) { // 구름 조각을 작게 써서 물보라처럼
      const s = new PIXI.Sprite(tex(A.clouds[0])); s.anchor.set(0.5); s.scale.set((0.05 + rnd() * 0.09)); s.position.set(x + (rnd() - 0.5) * spread, y)
      const a = -Math.PI * (0.15 + 0.7 * rnd()), v = 120 + rnd() * 170; bits.push({ s, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, spin: (rnd() - 0.5) * 3, max: 0.9 }); near.addChildAt(s, 0)
    }
  }
  const over = (instant: boolean, dur: number, on: (k: number) => void, ease = EASE.out) => { if (instant) on(1); else void tw.run(dur, on, ease) }
  let short = false, shown = false
  const perform = (s: Step, instant: boolean, hooks: ShellHooks) => {
    if (!instant && s.sound) hooks.sound(s.sound)
    switch (`${s.part}.${s.move}`) {
      case 'line.say': if (!instant) hooks.say(); break
      case 'boat.arrive': over(instant, 1.7, setSail); break
      case 'pip.look': pip.set('stand'); break
      case 'pip.cheer': pip.cheer(); if (!instant) void tw.run(0.5, k => { pip.view.y = pipBase.y - 34 * Math.sin(Math.PI * k) }, EASE.linear); break
      case 'clouds.part': over(instant, short ? 0.8 : 1.7, setClouds, EASE.inOut); break
      case 'island.appear': over(instant, short ? 0.6 : 1.2, k => setIsle(k * 0.7), EASE.inOut); break
      // 먼저 크게 보여 준다: 작은 채로 꽂히면 새 깃발인지, 무슨 그림인지 아이가 모른다(판정 모델 둘이 같은 곳을 짚었다)
      case 'flag.show': if (fresh) { const f = fresh; shown = true; f.view.visible = true; far.addChild(f.view); f.view.position.set(HELD.x, HELD.y); if (!instant) f.view.scale.set(0); over(instant, 0.35, k => f.view.scale.set(HELD.k * k), EASE.back) } break
      case 'flag.fly': if (fresh) {
        const f = fresh, from = shown ? HELD : { x: f.x - 420, y: f.y - 420, k: 1.8 }; f.view.visible = true
        over(instant, 0.55, k => { f.view.position.set(from.x + (f.x - from.x) * k, from.y + (f.y - from.y) * k - 90 * Math.sin(Math.PI * k)); f.view.rotation = -0.3 * Math.sin(Math.PI * k); f.view.scale.set(from.k + (NEW_K - from.k) * k) }, EASE.inOut)
      } break
      case 'flag.stand': if (fresh) { const f = fresh; root0(); over(instant, 0.35, k => { f.view.scale.set(NEW_K * (1 + 0.12 * Math.sin(Math.PI * k)), NEW_K * (1 - 0.18 * Math.sin(Math.PI * k))) }, EASE.linear); if (!instant) burst(f.x, f.y, 7, 40) } break
      // 레벨 끝: 첫 깃발부터 길을 따라 차례로 커졌다 선다 — 「여섯이 다 찼다」
      case 'flags.wave':
        over(instant, 0.5, k => { wave.k = k })
        ;[...poles].sort((p, q) => p.no - q.no).forEach((q, i) => {
          const base = q.view === fresh?.view ? NEW_K : 1, on = (k: number) => q.view.scale.set(base + (NEW_K - base) * k + 0.6 * Math.sin(Math.PI * k))
          if (instant) { on(1); return }
          void tw.run(short ? 0.3 : 0.45, on, EASE.linear, short ? 0 : i * 0.1); if (!short) void tw.wait(0.01 + i * 0.1).then(() => burst(q.view.x, q.view.y - 60, 4, 40))
        })
        break
      case 'island.stand': over(instant, 0.5, k => setIsle(0.7 + 0.3 * k), EASE.back); if (!instant) burst(ISLE.x, ISLE.y, 18); break
    }
    if (short) setSail(1)
  }
  const relayout = (w: number, h: number) => {
    const fit = fitStage(w, h)
    world.position.set(fit.x, fit.y); world.scale.set(fit.scale)
    const hy = fit.y + 400 * fit.scale // 바탕의 물끝을 장면의 물끝에 맞춘다
    bg.scale.set(Math.max(w / 1500, hy / 400, (h - hy) / 500, fit.scale)); bg.position.set(w / 2, hy)
    io.onFit(fit)
  }
  const s0 = size(); relayout(s0.w, s0.h)
  let player: SequencePlayer | null = null
  return {
    urls, used: () => (F ? ['island', 'flag', 'boat'] : ['island', 'clouds', 'boat']),
    ambient: reduced ? [] : ['waves', 'clouds', 'boat'], probe: () => ({ ambientScale: ambientScale(io.listening(), reduced), particles: bits.length }),
    shed(f) { off.add(f) }, resize: relayout, destroy() { tw.clear(); player = null },
    tick(dt, now) {
      tw.advance(dt); player?.advance(dt)
      const calm = ambientScale(io.listening(), reduced); orb?.tick(now)
      waves.forEach((w, i) => { w.tilePosition.x = (now * (i ? 16 : -10) + Math.sin(now * (0.5 + i * 0.2)) * 14) * (reduced ? 0 : 1); w.y = [612, 706][i] + Math.sin(now * 1.1 + i * 1.9) * 4 * calm })
      boat.y = DOCK.y + Math.sin(now * 1.5) * 5 * calm; boat.rotation = Math.sin(now * 1.2) * 0.022 * calm + (sail < 1 ? 0.03 * Math.sin(sail * 9) : 0)
      puffs.forEach((p, i) => { p.s.x = p.c.x + p.c.to * p.away * (780 + (i % 3) * 90) + Math.sin(now * 0.6 + i * 1.3) * 7 * calm; p.s.y = p.c.y - p.away * 60 + Math.sin(now * 0.8 + i) * 4 * calm })
      for (const f of poles) { const amt = (0.05 + 0.12 * wave.k) * calm; f.cloth.skew.y = Math.sin(now * (2.2 + 2 * wave.k) + f.seed) * amt * 0.6; f.cloth.skew.x = Math.sin(now * 1.6 + f.seed) * amt * 0.3 }
      pip.tick(dt, now)
      companion?.pose(now, { joy: wave.k, still: reduced || io.listening() })
      for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.life += dt; if (b.life >= b.max) { b.s.destroy(); bits.splice(i, 1); continue } b.vy += 420 * dt; b.s.x += b.vx * dt; b.s.y += b.vy * dt; b.s.rotation += b.spin * dt; b.s.alpha = 1 - (b.life / b.max) ** 2 }
    },
    play(name, hooks) { short = name.endsWith('-short'); return new Promise<void>(res => { const q = ISLAND_SEQUENCES[name as keyof typeof sequences]; if (!q) { res(); return } player = new SequencePlayer(q, (s, i) => perform(s, i, hooks), () => { player = null; res() }) }) },
    skip() { if (player) { tw.finish(); player.skip() } },
  }
}
