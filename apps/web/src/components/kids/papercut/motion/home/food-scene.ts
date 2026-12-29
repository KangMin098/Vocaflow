// apps/web/src/components/kids/papercut/motion/home/food-scene.ts
// 먹을 것 — milk · water: 병(물병)을 기울여 컵에 따르고 핍이 빨대로 마신다. 둘은 똑같이 움직이고 담긴 것만 다르다. rice: 쌀자루에서 그릇으로 쏟아져 소복해지고 한 입 먹는다. egg: 하나가 깨져 달걀부침이 되고 하나는 그대로 남는다.
import { inked } from '../world/ground'
import { EASE } from '../castle/tweens'
import type { ShellHandle, ShellIO } from '../MomentShell'
import type { SceneContext } from '../PixiStage'
import { stageAct, type Act, type Desk } from './act'
import { cutFood, HOME_SEQUENCES, type Cut, type FoodArt, type FoodWord } from './parts'

export type FoodAssets = { pip: string; food: string; kitchen: string }
const TOP = 624, PIP = { x: 300, h: 350 }, CUP = { x: 640, k: 1.12 }, HUE = { milk: 0xffffff, water: 0x7fd0f2 } as const
const lerp = (a: number, b: number, k: number) => a + (b - a) * k, arc = (k: number) => Math.sin(Math.PI * k)
/** 조립 판에서 핍의 입 */
const MOUTH = [966, 838] as const

export function buildFoodScene(ctx: SceneContext, io: ShellIO, input: { assets: FoodAssets; word: FoodWord }): Promise<ShellHandle> {
  const A = inked(input.assets), w = input.word, PIXI = ctx.PIXI
  return stageAct(ctx, io, { back: { kind: 'kitchen', url: A.kitchen }, pip: A.pip, sheet: A.food, height: PIP.h, plays: HOME_SEQUENCES }, (d, sheet) => {
    const cut = cutFood(PIXI, sheet); d.world.addChild(shade(ctx, PIP.x, 74), d.pip.view); d.pip.view.position.set(PIP.x, TOP)
    return w === 'egg' ? eggAct(ctx, d, cut) : w === 'rice' ? riceAct(ctx, d, cut) : drinkAct(ctx, d, cut, w)
  })
}
const shade = (ctx: SceneContext, x: number, w: number) => new ctx.PIXI.Graphics().ellipse(x, TOP + 2, w, 9).fill({ color: 0x5a3a1c, alpha: 0.26 })

/** 기울여 쏟는 그릇. 주둥이를 축으로 돈다. 서 있을 때는 오른쪽 탁자 위 */
function vessel(ctx: SceneContext, d: Desk, cut: Cut<FoodArt>, art: 'bottle' | 'jug' | 'sack', over: { x: number; y: number }) {
  const spec = { bottle: { ax: 0.5, ay: 0.02, h: 250, turn: -1.95, k: 1.15 }, jug: { ax: 0.02, ay: 0.04, h: 210, turn: -1.12, k: 1.15 }, sack: { ax: 0.06, ay: 0.06, h: 220, turn: -1.5, k: 1.2 } }[art]
  const s = cut(art, spec.ax, spec.ay), stand = { x: art === 'bottle' ? 1010 : 930, y: TOP - spec.h * (1 - spec.ay) * spec.k }, foot = shade(ctx, 1010, 84); s.scale.set(s.scale.x * spec.k); d.world.addChild(foot, s)
  return (k: number) => { s.position.set(lerp(stand.x, over.x, k), lerp(stand.y, over.y, k) - 90 * arc(k)); s.rotation = spec.turn * k; foot.alpha = 1 - k }
}

function drinkAct(ctx: SceneContext, d: Desk, cut: Cut<FoodArt>, word: 'milk' | 'water'): Act {
  const PIXI = ctx.PIXI, hue = HUE[word], h = 232 * CUP.k, rim = TOP - h, add = (n: FoodArt) => { const s = cut(n, 0.5, 1); s.scale.set(s.scale.x * CUP.k); s.position.set(CUP.x, TOP); return s }
  d.world.addChild(shade(ctx, CUP.x, 96)); const back = add('glassBack'), full = add('fill'), top = new PIXI.Graphics(), mask = new PIXI.Graphics(), front = add('glassFront'), stream = new PIXI.Graphics(), straw = new PIXI.Graphics()
  full.tint = hue; full.mask = mask; d.world.addChild(back, straw, full, mask, top, front, stream)
  const spout = { x: CUP.x + 26, y: rim - 96 }, put = vessel(ctx, d, cut, word === 'milk' ? 'bottle' : 'jug', spout)
  const tache = new PIXI.Graphics().moveTo(884, 812).quadraticCurveTo(926, 770, 966, 800).quadraticCurveTo(1006, 770, 1048, 812).quadraticCurveTo(1006, 836, 966, 822).quadraticCurveTo(926, 836, 884, 812).fill(0xffffff).stroke({ width: 5, color: 0xd9d3e0 }); tache.position.set(-966, -1024); tache.zIndex = 6; d.pip.joint('head').addChild(tache)
  let tip = 0, level = 0, flow = 0, sip = 0, stick = 0, joy = 0, drops = 0
  return {
    draw() {
      const t = d.clock(); d.breathe(joy); put(tip)
      if (stick > 0 && joy < 0.1) { d.pip.joint('head').rotation = 0.07 * stick; d.pip.mouth('none') }
      if (word === 'milk' && joy > 0.5) d.pip.mouth('mouthSmile') // 벌린 입 위에서는 수염이 이처럼 보인다
      tache.visible = word === 'milk' && sip > 0.9
      const y = TOP - 10 - (h - 18) * level, half = (85 - 18 * ((y - rim) / h)) * CUP.k - 4; mask.clear().rect(CUP.x - 120, y, 240, TOP - y + 4).fill(0xffffff)
      top.clear(); if (level > 0.02) top.ellipse(CUP.x, y, half, 9).fill(word === 'milk' ? 0xf1ecf4 : 0x9adcf7)
      stream.clear(); if (flow > 0) { const wob = d.still ? 0 : 3 * Math.sin(t * 30), sx = spout.x - 6, ex = CUP.x + 4; stream.moveTo(sx - 12, spout.y).quadraticCurveTo(ex - 13 + wob, spout.y + 40, ex - 11, y).lineTo(ex + 11, y).quadraticCurveTo(ex + 15 + wob, spout.y + 40, sx + 12, spout.y + 4).closePath().fill(hue).stroke({ width: 3, color: word === 'milk' ? 0xddd6e4 : 0x3a9fd6 }) }
      straw.clear(); if (stick > 0) { const m = d.pip.at(d.world, 'head', MOUTH[0] + 30, MOUTH[1] + 30), up = 260 * (1 - stick), bx = CUP.x - 62, by = rim - 22 - up, end = { x: lerp(bx - 90, m.x, stick), y: lerp(by, m.y, stick) }; for (const [wd, c] of [[15, 0xffffff], [9, 0xf0806a]] as const) straw.moveTo(CUP.x + 30, TOP - 26 - up).lineTo(bx, by).lineTo(end.x + 96 * stick, end.y + 4 * stick).lineTo(end.x, end.y).stroke({ width: wd, color: c, cap: 'round', join: 'round' }) }
    },
    perform(move, _n, instant) {
      if (move === 'vessel.tip') d.over(instant, 0.42, k => { tip = k }, EASE.inOut)
      else if (move === 'vessel.pour') { d.over(instant, 1.05, k => { level = 0.84 * k; flow = instant || k >= 1 ? 0 : 1; const n = Math.floor(k * 8); if (!instant && n !== drops) { drops = n; const s = cut('grain'); s.tint = hue; d.toss(s, CUP.x + 4, rim + 20, (d.rnd() - 0.5) * 260, -260 - 120 * d.rnd(), 1100, 0.6) } }, EASE.linear) }
      else if (move === 'vessel.stand') d.over(instant, 0.4, k => { tip = 1 - k }, EASE.inOut)
      else if (move === 'pip.sip') { d.over(instant, 0.22, k => { stick = k }); d.over(instant, 0.75, k => { sip = k; level = 0.84 - 0.44 * k }, EASE.inOut, instant ? 0 : 0.24) }
      else if (move === 'pip.cheer') d.over(instant, 0.22, k => { joy = k; stick = 1 - k })
    },
  }
}

function riceAct(ctx: SceneContext, d: Desk, cut: Cut<FoodArt>): Act {
  const K = 1.22, x = 660, rim = TOP - 150 * K, add = (n: FoodArt, ax = 0.5, ay = 1) => { const s = cut(n, ax, ay); s.scale.set(s.scale.x * K); return s }
  const mound = add('mound'), bowl = add('bowl'), fog = [0, 1, 2].map(() => cut('steam', 0.5, 1)), bite = cut('ball'), pour = new ctx.PIXI.Container(), fall = Array.from({ length: 34 }, () => { const s = cut('grain'); s.scale.set(s.scale.x * 1.9); s.rotation = d.rnd() * 3; pour.addChild(s); return { s, at: d.rnd(), dx: (d.rnd() - 0.5) * 34 } }); bowl.position.set(x, TOP); mound.x = x; const lid = new ctx.PIXI.Graphics().rect(x - 260, rim - 400, 520, 412).fill(0xffffff); mound.mask = lid; bite.visible = false; d.world.addChild(shade(ctx, x, 110), pour, mound, lid, bowl, ...fog)
  const spout = { x: x + 30, y: rim - 150 }, put = vessel(ctx, d, cut, 'sack', spout); d.world.addChild(bite)
  let tip = 0, heap = 0, eat = 0, joy = 0, last = -1
  return {
    draw() {
      const t = d.clock(); d.breathe(joy); put(tip); mound.y = rim + 26 + 124 * K * (1 - heap); mound.visible = heap > 0
      pour.visible = heap > 0 && heap < 1; if (pour.visible) for (const g of fall) { const k = (t * 2.4 + g.at) % 1; g.s.position.set(spout.x - 12 - 20 * k + g.dx * (0.4 + k), spout.y + 10 + 190 * k * k + 20 * k) }
      fog.forEach((s, i) => { const k = d.still ? 0.4 : (t * 0.5 + i / 3) % 1; s.position.set(x - 70 + 70 * i, rim - 118 - 40 * k); s.alpha = heap < 1 || tip > 0.05 ? 0 : 0.8 * arc(k) })
      const m = d.pip.at(d.world, 'head', MOUTH[0], MOUTH[1] + 20), k = Math.min(1, eat / 0.45); bite.visible = eat > 0 && eat < 0.47; bite.position.set(lerp(x - 40, m.x, k), lerp(rim - 90, m.y, k) - 130 * arc(k)); bite.scale.set((1 / 1.7) * (1 - 0.35 * k))
      if (joy < 0.1 && eat > 0.15) d.pip.mouth(eat < 0.47 ? 'mouthOpen' : Math.floor(eat * 14) % 2 ? 'mouthChew' : 'mouthSmile')
    },
    perform(move, _n, instant) {
      if (move === 'vessel.tip') d.over(instant, 0.42, k => { tip = k }, EASE.inOut)
      else if (move === 'vessel.pour') d.over(instant, 1.15, k => { heap = k; const n = Math.floor(k * 9); if (!instant && n !== last) { last = n; d.toss(cut('grain'), x + 60 * (d.rnd() - 0.5), rim - 30, 320 * (d.rnd() - 0.5), -240, 1100, 0.6) } }, EASE.linear)
      else if (move === 'vessel.stand') d.over(instant, 0.4, k => { tip = 1 - k }, EASE.inOut)
      else if (move === 'pip.bite') d.over(instant, 1, k => { eat = k }, EASE.linear)
      else if (move === 'pip.cheer') d.over(instant, 0.22, k => { joy = k })
    },
  }
}

function eggAct(ctx: SceneContext, d: Desk, cut: Cut<FoodArt>): Act {
  const EGG = 0.86, PAN = { x: 900, k: 1.12 }, lip = TOP - 86 * PAN.k, mid = PAN.x - 54 * PAN.k // 손잡이를 뺀 팬의 가운데
  const pan = cut('pan', 0.5, 1), rest = cut('egg', 0.5, 1), egg = cut('egg', 0.5, 0.5), upper = cut('shellTop'), lower = cut('shellBot'), yolk = cut('yolk'), done = cut('fried'), shadeA = shade(ctx, 480, 46), shadeB = shade(ctx, 604, 42), fog = [0, 1].map(() => cut('steam', 0.5, 1))
  pan.scale.set(pan.scale.x * PAN.k); pan.position.set(PAN.x, TOP); rest.position.set(480, TOP); d.world.addChild(shade(ctx, mid, 150), shadeA, shadeB, pan, done, yolk, rest, lower, upper, egg, ...fog)
  const from = { x: 604, y: TOP - 95 * EGG }, at = { x: mid, y: lip - 190 }, one = 1 / 1.7; for (const s of [rest, egg, upper, lower]) s.scale.set(one * EGG)
  let hop = 0, open = 0, fry = 0, joy = 0
  return {
    draw() {
      const t = d.clock(), knock = open > 0 && open < 0.25 ? Math.sin(open * 100) * 6 : 0; d.breathe(joy)
      egg.position.set(lerp(from.x, at.x, hop) + knock, lerp(from.y, at.y, hop) - 110 * arc(hop)); egg.rotation = 0.25 * arc(hop); egg.visible = open < 0.25; shadeB.alpha = 1 - hop
      const o = Math.max(0, (open - 0.25) / 0.75), fall = o * o; upper.visible = lower.visible = open >= 0.25
      // 두 껍데기는 갈라져 팬 양옆 탁자에 떨어진다
      upper.position.set(lerp(at.x, at.x - 60, o), at.y - 50 * arc(o)); upper.rotation = -0.9 * o; lower.position.set(lerp(at.x, at.x + 60, o), at.y - 30 * arc(o)); lower.rotation = 0.9 * o; upper.alpha = lower.alpha = 1 - fry
      yolk.visible = o > 0.05 && fry < 0.2; yolk.position.set(mid, lerp(at.y + 20, lip - 14, fall))
      done.visible = fry > 0; const s = one * PAN.k * EASE.back(Math.min(1, fry)); done.scale.set(s * 1.16, s * 0.62); done.position.set(mid, lip - 14)
      rest.y = TOP - (d.still ? 0 : 26 * joy * Math.abs(Math.sin(t * 6)))
      fog.forEach((f, i) => { const k = d.still ? 0.4 : (t * 0.6 + i / 2) % 1; f.position.set(mid - 50 + 100 * i, lip - 90 - 40 * k); f.alpha = fry < 1 ? 0 : 0.75 * arc(k) })
    },
    perform(move, _n, instant) {
      if (move === 'egg.hop') d.over(instant, 0.62, k => { hop = k }, EASE.inOut)
      else if (move === 'egg.crack') d.over(instant, 0.62, k => { open = k }, EASE.linear)
      else if (move === 'egg.fry') d.over(instant, 0.4, k => { fry = k }, EASE.linear)
      else if (move === 'pip.cheer') d.over(instant, 0.22, k => { joy = k })
    },
  }
}
