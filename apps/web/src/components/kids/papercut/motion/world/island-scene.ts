// apps/web/src/components/kids/papercut/motion/world/island-scene.ts
// 새 섬이 열리는 순간(설계 §5 섬 열림, 6초) — 종이배를 탄 핍이 구름 앞에 닿으면 구름이 걷히고 다음 섬이 선다.
// 섬·구름·배는 바다 지도와 같은 그림이다. 새로 그린 것은 바다 바탕과 물결뿐(art-src/game/world/make_sea.py).
import type { Sprite, Texture } from 'pixi.js'
import { fitStage } from '../castle/gate-scene'
import { pipMaker } from '../castle/pip-actor'
import { SequencePlayer, type PartSpec, type Sequence, type Step } from '../castle/sequence'
import { EASE, Tweens } from '../castle/tweens'
import { ambientScale, seeded, type Feature } from '../core'
import type { ShellHandle, ShellHooks, ShellIO } from '../MomentShell'
import type { SceneContext } from '../PixiStage'
import sequences from './island-sequences.json'

export type IslandAssets = { bg: string; waves: readonly [string, string]; clouds: readonly [string, string, string]; boat: string; pipSheet: string; pipSit: string; pipCheer: string }
export const ISLAND_SEQUENCES = sequences as Record<keyof typeof sequences, Sequence>
export const ISLAND_CATALOG: Record<string, PartSpec> = {
  boat: { moves: ['arrive'], uses: ['transition', 'story', 'growth'] },
  clouds: { moves: ['part'], uses: ['transition', 'story', 'growth'] },
  island: { moves: ['appear', 'stand'], uses: ['growth'] },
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

export async function buildIslandScene(ctx: SceneContext, io: ShellIO, input: { assets: IslandAssets; island: string }): Promise<ShellHandle> {
  const { PIXI, root, size, reduced } = ctx
  const A = input.assets, urls = [A.bg, ...A.waves, ...A.clouds, A.boat, A.pipSheet, A.pipSit, A.pipCheer, input.island]
  await PIXI.Assets.load(urls)
  const tex = (u: string) => PIXI.Assets.get<Texture>(u), tw = new Tweens(reduced), rnd = seeded(77)
  const bg = new PIXI.Sprite(tex(A.bg)); bg.anchor.set(0.5, 400 / 900)
  const world = new PIXI.Container(), far = new PIXI.Container(), sky = new PIXI.Container(), sea = new PIXI.Container(), near = new PIXI.Container()
  root.addChild(bg, world); world.addChild(far, sky, sea, near)

  // ── 섬: 물에서 조금 잠긴 채 있다가 솟는다 ──
  const isle = new PIXI.Sprite(tex(input.island)); isle.anchor.set(0.5, 0.965)
  const unit = ISLAND.w / isle.texture.width
  const setIsle = (k: number) => { isle.scale.set(unit * (0.9 + 0.1 * k)); isle.position.set(ISLAND.x, ISLAND.y + 26 * (1 - k)) }
  setIsle(0); far.addChild(isle)
  const mirror = new PIXI.Graphics().ellipse(ISLAND.x, ISLAND.y - 26, ISLAND.w * 0.47, 34).fill({ color: 0x0f5f5f, alpha: 0.32 }); far.addChildAt(mirror, 0)

  const puffs = CLOUDS.map(c => { const s = new PIXI.Sprite(tex(A.clouds[c.art])); s.anchor.set(0.5); const u = c.w / s.texture.width; s.scale.set(c.flip ? -u : u, u); s.position.set(c.x, c.y); sky.addChild(s); return { s, c, away: 0 } })
  const setClouds = (k: number) => { for (const p of puffs) { p.away = k; p.s.alpha = k > 0.75 ? 1 - (k - 0.75) / 0.25 : 1 } }

  const waves = A.waves.map((u, i) => { const t = new PIXI.TilingSprite({ texture: tex(u), width: 4200, height: 148 }); t.tilePosition.y = -1; t.position.set(-1460, [612, 706][i]); (i ? near : sea).addChild(t); return t })
  near.addChild(new PIXI.Graphics().rect(-1460, 848, 4200, 1600).fill(0x1a7675))

  // ── 배와 핍: 핍은 뱃전 뒤에 선다 ──
  const boat = new PIXI.Container(), hull = new PIXI.Sprite(tex(A.boat)); hull.anchor.set(0.5, 0.86); const bu = 300 / hull.texture.width; hull.scale.set(bu)
  const pip = pipMaker(PIXI, { sheet: tex(A.pipSheet), sit: tex(A.pipSit), cheer: tex(A.pipCheer) }, reduced)(168)
  const pipBase = { x: -62, y: -58 }; pip.view.position.set(pipBase.x, pipBase.y); pip.sit()
  // 뱃전 앞 종이만 다시 얹어 다리를 가린다
  const hullFront = new PIXI.Sprite(tex(A.boat)); hullFront.anchor.copyFrom(hull.anchor); hullFront.scale.copyFrom(hull.scale)
  const lip = new PIXI.Graphics().poly([-150, -132, -95, -92, -22, -62, 0, -58, 26, -64, 98, -94, 150, -126, 150, 60, -150, 60]).fill(0xffffff); hullFront.mask = lip
  boat.addChild(hull, pip.view, hullFront, lip)
  sea.addChild(boat)
  const DOCK = { x: 300, y: 680 }
  let sail = 0
  const setSail = (k: number) => { sail = k; boat.x = -260 + (DOCK.x + 260) * k }
  setSail(0)

  const off = new Set<Feature>(), bits: { s: Sprite; vx: number; vy: number; life: number; spin: number; max: number }[] = []
  const burst = (x: number, y: number, n: number) => {
    if (reduced || off.has('particles')) return
    for (let i = 0; i < n; i++) { // 구름 조각을 작게 써서 물보라처럼
      const s = new PIXI.Sprite(tex(A.clouds[0])); s.anchor.set(0.5); s.scale.set((0.05 + rnd() * 0.09)); s.position.set(x + (rnd() - 0.5) * ISLAND.w * 0.8, y)
      const a = -Math.PI * (0.15 + 0.7 * rnd()), v = 120 + rnd() * 170; bits.push({ s, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, spin: (rnd() - 0.5) * 3, max: 0.9 }); near.addChildAt(s, 0)
    }
  }
  const over = (instant: boolean, dur: number, on: (k: number) => void, ease = EASE.out) => { if (instant) on(1); else void tw.run(dur, on, ease) }
  let short = false
  const perform = (s: Step, instant: boolean, hooks: ShellHooks) => {
    if (!instant && s.sound) hooks.sound(s.sound)
    switch (`${s.part}.${s.move}`) {
      case 'line.say': if (!instant) hooks.say(); break
      case 'boat.arrive': over(instant, 1.7, setSail); break
      case 'pip.look': pip.set('stand'); break
      case 'pip.cheer': pip.cheer(); if (!instant) void tw.run(0.5, k => { pip.view.y = pipBase.y - 34 * Math.sin(Math.PI * k) }, EASE.linear); break
      case 'clouds.part': over(instant, short ? 0.8 : 1.7, setClouds, EASE.inOut); break
      case 'island.appear': over(instant, short ? 0.6 : 1.2, k => setIsle(k * 0.7), EASE.inOut); break
      case 'island.stand': over(instant, 0.5, k => setIsle(0.7 + 0.3 * k), EASE.back); if (!instant) burst(ISLAND.x, ISLAND.y, 18); break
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
    urls, used: () => ['island', 'clouds', 'boat'],
    ambient: reduced ? [] : ['waves', 'clouds', 'boat'], probe: () => ({ ambientScale: ambientScale(io.listening(), reduced), particles: bits.length }),
    shed(f) { off.add(f) }, resize: relayout, destroy() { tw.clear(); player = null },
    tick(dt, now) {
      tw.advance(dt); player?.advance(dt)
      const calm = ambientScale(io.listening(), reduced)
      waves.forEach((w, i) => { w.tilePosition.x = (now * (i ? 16 : -10) + Math.sin(now * (0.5 + i * 0.2)) * 14) * (reduced ? 0 : 1); w.y = [612, 706][i] + Math.sin(now * 1.1 + i * 1.9) * 4 * calm })
      boat.y = DOCK.y + Math.sin(now * 1.5) * 5 * calm; boat.rotation = Math.sin(now * 1.2) * 0.022 * calm + (sail < 1 ? 0.03 * Math.sin(sail * 9) : 0)
      puffs.forEach((p, i) => { p.s.x = p.c.x + p.c.to * p.away * (780 + (i % 3) * 90) + Math.sin(now * 0.6 + i * 1.3) * 7 * calm; p.s.y = p.c.y - p.away * 60 + Math.sin(now * 0.8 + i) * 4 * calm })
      pip.tick(dt, now)
      for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.life += dt; if (b.life >= b.max) { b.s.destroy(); bits.splice(i, 1); continue } b.vy += 420 * dt; b.s.x += b.vx * dt; b.s.y += b.vy * dt; b.s.rotation += b.spin * dt; b.s.alpha = 1 - (b.life / b.max) ** 2 }
    },
    play(name, hooks) { short = name.endsWith('-short'); return new Promise<void>(res => { const q = ISLAND_SEQUENCES[name as keyof typeof sequences]; if (!q) { res(); return } player = new SequencePlayer(q, (s, i) => perform(s, i, hooks), () => { player = null; res() }) }) },
    skip() { if (player) { tw.finish(); player.skip() } },
  }
}
