// apps/web/src/components/kids/papercut/motion/stage/stage-scenes.ts
// 문장 기차(칸마다 낱말 하나, 문장을 들려주고 떠난다)와 팝업 책(책이 펼쳐지며 첫 그림이 서고, 그 속으로 들어간다).
import type { Container, FillInput, Graphics, Sprite, Texture } from 'pixi.js'
import { fitStage, type Fit } from '../castle/gate-scene'
import { pipMaker } from '../castle/pip-actor'
import { SequencePlayer, type PartSpec, type Sequence, type Step } from '../castle/sequence'
import { EASE, Tweens } from '../castle/tweens'
import { ambientScale, type Feature } from '../core'
import type { ShellHandle, ShellHooks, ShellIO } from '../MomentShell'
import type { SceneContext } from '../PixiStage'
import { makeStageKit } from './kit'
import sequences from './stage-sequences.json'
import type { StageArtUrls } from './world-transition'

export const STAGE_SEQUENCES = sequences as Record<keyof typeof sequences, Sequence>
export const STAGE_PARTS = {
  train: { moves: ['arrive', 'puff', 'depart'], uses: ['learn', 'transition', 'event'] },
  book: { moves: ['open', 'close'], uses: ['story', 'transition', 'learn'] },
  popup: { moves: ['rise', 'enter', 'leave', 'fold'], uses: ['story', 'transition', 'event'] },
} as const satisfies Record<string, PartSpec>
export const STAGE_SCENE_CATALOG: Record<string, PartSpec> = { ...STAGE_PARTS, pip: { moves: ['cheer'], uses: ['learn', 'story', 'growth'] }, line: { moves: ['say'], uses: ['learn', 'story'] } }
export type StageAssets = StageArtUrls & { bg: string; pipSheet: string; pipSit: string; pipCheer: string }

/** 기차 한 줄: 장면 안에 다 들어오게 칸 크기를 줄인다. words 는 문장 차례, 기관차가 맨 오른쪽 */
export function trainLayout(words: number): { scale: number; cars: number[]; engine: number; stop: number } {
  const CAR = 186, ENGINE = 312, n = Math.max(1, words), len = n * CAR + ENGINE, scale = Math.min(1, 1216 / len)
  return { scale, cars: Array.from({ length: n }, (_, i) => (i + 0.5) * CAR), engine: n * CAR + ENGINE / 2, stop: (1280 - len * scale) / 2 }
}
const RAIL_Y = 640
const CAR_TINTS = [0xf08a6a, 0xf6c445, 0x7cc7bf, 0x9cb8e0, 0xc3a6dc, 0xf4a7b9]

function player(tw: Tweens, act: (s: Step, instant: boolean, hooks: ShellHooks) => void) {
  let p: SequencePlayer | null = null
  return {
    advance: (dt: number) => p?.advance(dt), stop: () => { p = null },
    play: (name: string, hooks: ShellHooks) => new Promise<void>(res => { const q = STAGE_SEQUENCES[name as keyof typeof sequences]; if (!q) { res(); return } p = new SequencePlayer(q, (s, i) => { if (!i && s.sound) hooks.sound(s.sound); if (s.part === 'line') { if (!i) hooks.say(); return } act(s, i, hooks) }, () => { p = null; res() }) }),
    skip: () => { if (p) { tw.finish(); p.skip() } },
  }
}

/** place: 칸의 가운데(장면 좌표)와 크기 — 낱말은 DOM 글자라 화면이 그 자리로 옮긴다 */
export async function buildTrainScene(ctx: SceneContext, io: ShellIO, input: { assets: StageAssets; words: number; place: (i: number, x: number, y: number, scale: number) => void }): Promise<ShellHandle> {
  const { PIXI, root, size, reduced } = ctx, A = input.assets, urls = [A.atlas, A.paper, A.bg, A.pipSheet, A.pipSit, A.pipCheer]
  await PIXI.Assets.load(urls)
  const tex = (u: string) => PIXI.Assets.get<Texture>(u), tw = new Tweens(reduced), kit = makeStageKit(PIXI, tex(A.atlas)), paper = tex(A.paper)
  paper.source.addressMode = 'repeat'
  const bg = new PIXI.Sprite(tex(A.bg)); bg.anchor.set(0.5, 0.62)
  const world = new PIXI.Container(); root.addChild(bg, world)
  const land = new PIXI.Graphics().rect(-1600, 566, 4480, 1400).fill({ texture: paper, color: 0x86bf57, textureSpace: 'global' }).rect(-1600, RAIL_Y + 34, 4480, 1300).fill({ texture: paper, color: 0x6fab48, textureSpace: 'global' })
  world.addChild(land)
  for (const [n, x, y, s] of [['bushB', 90, 578, 1], ['bushA', 330, 580, 0.8], ['bushA', 1010, 578, 1.05], ['bushB', 1220, 582, 0.85], ['bushB', -260, 580, 1], ['bushA', 1560, 580, 1]] as const) { const b = kit.sprite(n, 0.5, 1); b.scale.set(b.scale.x * s); b.position.set(x, y); world.addChild(b) }
  for (let x = -1600; x < 2880; x += 160) { const r = kit.sprite('rail', 0, 0); r.position.set(x, RAIL_Y - 2); world.addChild(r) }

  const L = trainLayout(input.words), train = new PIXI.Container(), wheels: Sprite[] = [], R = 27
  train.scale.set(L.scale); train.y = RAIL_Y; world.addChild(train)
  const wheel = (x: number) => { const w = kit.sprite('wheel'); w.position.set(x, -R); wheels.push(w); return w }
  L.cars.forEach((x, i) => { const c = kit.sprite('car', 0.5, 1); c.tint = CAR_TINTS[i % CAR_TINTS.length]; c.position.set(x, -24); train.addChild(c, wheel(x - 48), wheel(x + 48)) })
  const pip = pipMaker(PIXI, { sheet: tex(A.pipSheet), sit: tex(A.pipSit), cheer: tex(A.pipCheer) }, reduced)(136), seat = { x: L.engine - 92, y: -96 }
  pip.view.position.set(seat.x, seat.y)
  const engine = kit.sprite('engine', 0.5, 1); engine.position.set(L.engine, -18)
  train.addChild(pip.view, engine, wheel(L.engine - 92), wheel(L.engine), wheel(L.engine + 84))

  const from = -1500, to = 1500 / 1 + 200
  let x = from
  const setX = (v: number) => { x = v; train.x = v; for (const w of wheels) w.rotation = v / (R * L.scale); L.cars.forEach((c, i) => input.place(i, v + c * L.scale, RAIL_Y - 94 * L.scale, L.scale)) }
  setX(reduced ? L.stop : from)
  const puffs: { s: Sprite; life: number; vx: number }[] = [], off = new Set<Feature>()
  let steam = 0
  const puff = () => { if (reduced || off.has('particles')) return; const s = kit.sprite('puff'); s.position.set(x + (L.engine + 62) * L.scale, RAIL_Y - 216 * L.scale); s.scale.set(s.scale.x * 0.5); world.addChild(s); puffs.push({ s, life: 0, vx: -30 - Math.random() * 30 }) }
  const over = (instant: boolean, dur: number, on: (k: number) => void, ease = EASE.out) => { if (instant) on(1); else void tw.run(dur, on, ease) }
  const seq = player(tw, (s, instant) => {
    switch (`${s.part}.${s.move}`) {
      case 'train.arrive': steam = 3; over(instant, 1.2, k => setX(from + (L.stop - from) * k)); break
      case 'train.puff': if (!instant) for (let i = 0; i < 3; i++) void tw.wait(0.12 * i).then(puff); break
      case 'train.depart': steam = 5; if (reduced) break; over(instant, 1.2, k => setX(L.stop + (to - L.stop) * k), EASE.in); break
      case 'pip.cheer': pip.cheer(); break
    }
  })
  const relayout = (w: number, h: number) => {
    const fit = fitStage(w, h); world.position.set(fit.x, fit.y); world.scale.set(fit.scale)
    bg.scale.set(Math.max(w / 1500, h / 900, fit.scale * 1.05)); bg.position.set(w / 2, fit.y + 572 * fit.scale); if (bg.y - bg.height * 0.62 > 0) bg.y = bg.height * 0.62
    io.onFit(fit)
  }
  const s0 = size(); relayout(s0.w, s0.h)
  let gap = 0
  return {
    urls, used: () => kit.used(), ambient: [], probe: () => ({ ambientScale: ambientScale(io.listening(), reduced), particles: puffs.length }), shed(f) { off.add(f) }, resize: relayout,
    destroy() { tw.clear(); seq.stop() }, play: seq.play, skip: seq.skip,
    tick(dt, now) {
      const x0 = x
      tw.advance(dt); seq.advance(dt); pip.tick(dt, now)
      gap += dt; if (steam > 0 && Math.abs(x - x0) > 2 && gap > 0.17) { gap = 0; steam--; puff() }
      train.children.forEach((c, i) => { if (Math.abs(x - x0) > 1 && c === engine) c.y = -18 - Math.abs(Math.sin(now * 16 + i)) * 2 })
      for (let i = puffs.length - 1; i >= 0; i--) { const p = puffs[i]; p.life += dt; if (p.life > 1.2) { p.s.destroy(); puffs.splice(i, 1); continue } p.s.x += p.vx * dt; p.s.y -= 70 * dt; p.s.scale.set(kit.unit * (0.5 + p.life)); p.s.alpha = 1 - (p.life / 1.2) ** 2 }
    },
  }
}

/** 책의 자리(장면 1280×800): 책등 가운데, 한쪽 폭, 세로(눕혀 보이는 만큼) */
export const BOOK = { x: 640, y: 640, w: 400, d: 150 } as const
/** 표지의 네 귀 — a: 0 = 닫힘(오른쪽에 포개짐) · 1 = 활짝(왼쪽에 누움) */
export function coverQuad(a: number): number[] {
  const t = Math.PI * a, dx = Math.cos(t) * BOOK.w, up = Math.sin(t) * BOOK.w * 0.92, n = 1.06 // 앞쪽 변이 조금 넓다
  return [BOOK.x, BOOK.y, BOOK.x + dx * n, BOOK.y - up, BOOK.x + dx * 0.94, BOOK.y - BOOK.d - up * 0.94, BOOK.x, BOOK.y - BOOK.d]
}
/** 팝업 그림의 화면 자리: k 0 = 책 위에 선 카드 · 1 = 영상이 놓일 자리(3:2 를 다 보이게) */
export function cardRect(k: number, fit: Fit, w: number, h: number): { x: number; y: number; w: number; h: number } {
  const cw = 630 * fit.scale, a = { x: fit.x + 640 * fit.scale - cw / 2, y: fit.y + (BOOK.y - 62) * fit.scale - cw / 1.5, w: cw, h: cw / 1.5 }
  const s = Math.min(w / 3, h / 2), b = { w: s * 3, h: s * 2, x: (w - s * 3) / 2, y: (h - s * 2) / 2 }, m = (p: number, q: number) => p + (q - p) * k
  return { x: m(a.x, b.x), y: m(a.y, b.y), w: m(a.w, b.w), h: m(a.h, b.h) }
}

export async function buildBookScene(ctx: SceneContext, io: ShellIO, input: { assets: StageAssets; picture: string; start: 'closed' | 'inside'; cover?: number }): Promise<ShellHandle> {
  const { PIXI, root, size, reduced } = ctx, A = input.assets, urls = [A.atlas, A.paper, input.picture]
  await PIXI.Assets.load(urls)
  const tex = (u: string) => PIXI.Assets.get<Texture>(u), tw = new Tweens(reduced), kit = makeStageKit(PIXI, tex(A.atlas)), paper = tex(A.paper), COLOR = input.cover ?? 0x4f8fc0
  paper.source.addressMode = 'repeat'
  const fill = (color: number) => ({ texture: paper, color, textureSpace: 'global' as const })
  const back = new PIXI.Graphics(), world = new PIXI.Container(), stand = new PIXI.Container(), veil = new PIXI.Graphics()
  root.addChild(back, world, stand, veil)
  const board = new PIXI.Graphics(), pages = new PIXI.Graphics(), lid = new PIXI.Graphics(), badge = kit.sprite('star')
  const bushes: Container[] = []
  world.addChild(board, pages)
  const quad = (g: Graphics, p: number[], f: FillInput) => g.poly(p).fill(f)
  const inset = (p: number[], m: number) => { const cx = (p[0] + p[2] + p[4] + p[6]) / 4, cy = (p[1] + p[3] + p[5] + p[7]) / 4; return p.map((v, i) => (i % 2 ? cy + (v - cy) * m : cx + (v - cx) * m)) }
  let a = 0, up = 0, zoom = 0
  // 팝업 그림: 카드(흰 테 + 그림)와 뒤 받침
  const card = new PIXI.Container(), rim = new PIXI.Graphics(), pic = new PIXI.Sprite(tex(input.picture))
  card.addChild(rim, pic); stand.addChild(card)
  for (const [n, x, s] of [['bushB', 372, 0.62], ['bushA', 470, 0.5], ['bushA', 905, 0.66], ['bushB', 806, 0.46]] as const) { const b = kit.sprite(n, 0.5, 1), c = new PIXI.Container(); b.scale.set(b.scale.x * s); c.addChild(b); c.position.set(x, BOOK.y - 22); bushes.push(c) }
  const frontLayer = new PIXI.Container(); frontLayer.addChild(...bushes, lid, badge); root.addChildAt(frontLayer, 3)
  const layout = () => {
    const { w, h } = size(), fit = fitStage(w, h)
    for (const c of [world, frontLayer]) { c.position.set(fit.x, fit.y); c.scale.set(fit.scale) }
    const ty = fit.y + 520 * fit.scale
    back.clear().rect(0, 0, w, h).fill(fill(0xcfe3ea)).rect(0, ty, w, Math.max(0, h - ty)).fill(fill(0xd9a566)).rect(0, ty, w, 7 * fit.scale).fill({ color: 0xffffff, alpha: 0.25 })
    // 책: 아래 표지, 종이 묶음, 넘어간 표지
    board.clear(); pages.clear(); lid.clear()
    const flat = coverQuad(0), open = coverQuad(1), drop = (p: number[], d: number) => p.map((v, i) => (i % 2 ? v + d : v))
    board.poly(drop(inset(flat, 1.05), 20)).fill({ color: 0x3a2a18, alpha: 0.22 }); quad(board, drop(inset(flat, 1.05), 9), fill(COLOR))
    for (let i = 3; i >= 0; i--) quad(pages, drop(inset(flat, 0.985), i * 2), fill(i % 2 ? 0xe9dcc0 : 0xfff7e6))
    if (a > 0.5) { const back2 = drop(inset(coverQuad(a), 1.05), 9 * a); board.poly(drop(inset(open, 1.05), 20)).fill({ color: 0x3a2a18, alpha: 0.22 * (a - 0.5) * 2 }); quad(board, back2, fill(COLOR)); quad(pages, inset(coverQuad(a), 0.985), fill(0xfff7e6)) }
    else { const q = coverQuad(a), o = inset(q, 1.05); quad(lid, drop(o, 4), fill(0x3c749f)); quad(lid, o, fill(COLOR)); quad(lid, inset(q, 0.86), { color: 0xffffff, alpha: 0.16 }) }
    lid.visible = badge.visible = a <= 0.5
    const c = coverQuad(a), sq = Math.max(0.02, Math.cos(Math.PI * a)); badge.position.set((c[0] + c[2] + c[4] + c[6]) / 4, (c[1] + c[3] + c[5] + c[7]) / 4); badge.scale.set(kit.unit * sq, kit.unit * (0.42 + 0.4 * Math.sin(Math.PI * a)))
    pages.moveTo(BOOK.x, BOOK.y).lineTo(BOOK.x, BOOK.y - BOOK.d).stroke({ width: 3, color: 0xcbb98e, alpha: a > 0.5 ? 1 : 0 })
    // 카드: 아랫변을 축으로 일어선다
    const r = cardRect(zoom, fit, w, h), t = 10 * fit.scale * (1 - zoom)
    card.visible = up > 0.01
    rim.clear().rect(-t, -r.h - t, r.w + 2 * t, r.h + 2 * t).fill(0xffffff); pic.width = r.w; pic.height = r.h; pic.position.set(0, -r.h)
    card.position.set(r.x + r.w / 2, r.y + r.h); card.pivot.set(r.w / 2, 0); card.scale.set(1 - 0.05 * (1 - up), Math.max(0.001, up)); card.skew.x = 0.28 * (1 - up) * (1 - zoom)
    bushes.forEach((b, i) => { const k = Math.min(1, Math.max(0, up * 1.5 - 0.12 * i - 0.1)); b.visible = k > 0.01; b.scale.set(1, Math.max(0.001, k)); b.alpha = Math.max(0, 1 - zoom * 5) })
    veil.clear(); if (zoom > 0) { const s = Math.min(1, zoom * 1.15); for (const [x, y, ww, hh] of [[0, 0, w, r.y], [0, r.y + r.h, w, h - r.y - r.h], [0, r.y, r.x, r.h], [r.x + r.w, r.y, w - r.x - r.w, r.h]]) if (ww > 0 && hh > 0) veil.rect(x, y, ww, hh).fill({ color: 0xfdf0d2, alpha: s * s }) }
    io.onFit(fit)
  }
  const over = (instant: boolean, dur: number, on: (k: number) => void, ease = EASE.out) => { if (instant) { on(1); layout() } else void tw.run(dur, k => { on(k); dirty = true }, ease) }
  let dirty = true
  if (input.start === 'inside') { a = up = zoom = 1 }
  const seq = player(tw, (s, instant) => {
    switch (`${s.part}.${s.move}`) {
      case 'book.open': over(instant, 0.7, k => { a = k }, EASE.inOut); break
      case 'book.close': over(instant, 0.6, k => { a = 1 - k }, EASE.inOut); break
      case 'popup.rise': over(instant, 0.6, k => { up = k }, EASE.back); break
      case 'popup.fold': over(instant, 0.45, k => { up = 1 - k }, EASE.in); break
      case 'popup.enter': over(instant, 0.6, k => { zoom = k }, EASE.inOut); break
      case 'popup.leave': over(instant, 0.6, k => { zoom = 1 - k }, EASE.inOut); break
    }
  })
  layout()
  return {
    urls, used: () => kit.used(), ambient: [], probe: () => ({ ambientScale: 0, particles: 0 }), resize: () => { dirty = true }, destroy() { tw.clear(); seq.stop() }, play: seq.play, skip: () => { seq.skip(); dirty = true },
    tick(dt) { tw.advance(dt); seq.advance(dt); if (dirty) { dirty = false; layout() } },
  }
}
