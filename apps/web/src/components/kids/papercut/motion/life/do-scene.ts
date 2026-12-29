// apps/web/src/components/kids/papercut/motion/life/do-scene.ts
// 동작 낱말 — 관절 핍이 직접 한다. run: 나무와 덤불이 뒤로 휙휙 지나간다. sit: 걸상에 한 번, 바닥에 한 번 앉는다(자리가 달라도 같은 sit). eat: 사과가 세 입에 속만 남는다.
import { inked } from '../world/ground'
import type { Container } from 'pixi.js'
import { makeBodyKit } from '../body/parts'
import { EASE } from '../castle/tweens'
import { stageAct, type Act, type Desk } from '../home/act'
import { cutHome } from '../home/parts'
import type { ShellHandle, ShellIO } from '../MomentShell'
import type { SceneContext } from '../PixiStage'
import { LIFE_SEQUENCES, cutLife, type DoWord } from './parts'

export type DoAssets = { pip: string; life: string; home: string; room: string; sky: string; field: string }
const GROUND = 650, lerp = (a: number, b: number, k: number) => a + (b - a) * k, arc = (k: number) => Math.sin(Math.PI * k)

export function buildDoScene(ctx: SceneContext, io: ShellIO, input: { assets: DoAssets; word: DoWord }): Promise<ShellHandle> {
  const A = inked(input.assets), w = input.word
  const back = w === 'run' ? { kind: 'field' as const, sky: A.sky, field: A.field } : { kind: 'room' as const, url: A.room }
  return stageAct(ctx, io, { back, pip: A.pip, sheet: A.life, height: w === 'eat' ? 500 : 400, plays: LIFE_SEQUENCES, more: w === 'run' ? [A.home] : [] }, (d, sheet, tex) => {
    const cut = cutLife(ctx.PIXI, sheet)
    if (w === 'run') return runAct(ctx, d, cut, tex(A.home), makeBodyKit(ctx.PIXI, tex(A.pip)).sprite)
    return w === 'sit' ? sitAct(ctx, d, cut) : eatAct(ctx, d, cut, makeBodyKit(ctx.PIXI, tex(A.pip)).sprite)
  })
}
type Cut = ReturnType<typeof cutLife>
type Bits = ReturnType<typeof makeBodyKit>['sprite']
const shade = (ctx: SceneContext, w: number) => new ctx.PIXI.Graphics().ellipse(0, 0, w, 11).fill({ color: 0x33303c, alpha: 0.25 })

function runAct(ctx: SceneContext, d: Desk, cut: Cut, homeSheet: Parameters<typeof cutHome>[1], bits: Bits): Act {
  const PIXI = ctx.PIXI, tree = cutHome(PIXI, homeSheet), X = 560, SPAN = 2400, own = shade(ctx, 88), far = new PIXI.Container(), near = new PIXI.Container()
  const passing: { s: Container; at: number; layer: number }[] = []
  for (const [i, c] of (['crownA', 'pine', 'crownB', 'crownA'] as const).entries()) {
    const box = new PIXI.Container(), stem = tree('trunk', 0.5, 1), top = tree(c, 0.5, 1), k = c === 'pine' ? 0.5 : 0.9; stem.scale.y *= k; top.y = c === 'pine' ? -84 : -300 * k + 116; box.addChild(stem, top); box.scale.set(0.74); box.y = GROUND - 46; far.addChild(box); passing.push({ s: box, at: 940 + i * 600, layer: 1 })
  }
  for (let i = 0; i < 5; i++) { const s = cut('bush', 0.5, 1); s.y = GROUND + 146; s.scale.set(s.scale.x * 1.2); near.addChild(s); passing.push({ s, at: 200 + i * 480, layer: 1.5 }) }
  // 뒤로 흐르는 바람 줄: 걷는 것이 아니라 달리는 것으로 보이게
  const wind = new PIXI.Graphics(); d.world.addChild(far, wind, own, d.pip.view, near)
  let go = 0, way = 0, step = 0, last = 0, puff = 0
  return {
    draw() {
      const t = d.clock(), dt = Math.min(0.05, Math.max(0, t - last)); last = t; d.breathe(0)
      if (!d.still) { way += dt * 820 * go; step += dt * 15 * go }
      for (const q of passing) { const x = ((((q.at - way * q.layer) + 600) % SPAN) + SPAN) % SPAN - 600; q.s.x = x }
      const s = d.still ? 0.9 : Math.sin(step), up = d.still ? 0.6 : Math.abs(Math.cos(step)), P = d.pip, J = (n: string) => P.joint(n)
      P.view.position.set(X, GROUND - 26 * up * go); P.view.rotation = 0.25 * go; own.position.set(X, GROUND + 2); own.scale.set(1 - 0.2 * up * go)
      wind.clear(); if (go > 0.3) for (let i = 0; i < 6; i++) { const k = d.still ? 0.3 : (t * 1.9 + i * 0.37) % 1, y = GROUND - 330 + i * 56, x = X - 130 - 260 * k - (i % 3) * 36; wind.moveTo(x, y).lineTo(x - 90 - (i % 2) * 50, y).stroke({ width: 9, color: 0xffffff, alpha: 0.6 * arc(k) * go, cap: 'round' }) }
      if (go > 0) { // 옆으로 달리는 종이 인형: 두 다리가 앞뒤로 크게 벌어지고 팔은 굽혀 반대로 흔든다
        J('leg-upper-l').rotation = 1.05 * s * go; J('leg-upper-r').rotation = -1.05 * s * go
        J('leg-lower-l').rotation = (0.25 + 0.75 * Math.max(0, s)) * go; J('leg-lower-r').rotation = (0.25 + 0.75 * Math.max(0, -s)) * go
        P.front('arm-upper-l', true); P.front('arm-upper-r', true)
        J('arm-upper-l').rotation = -0.9 * s * go + 0.1; J('arm-upper-r').rotation = 0.9 * s * go - 0.1; J('arm-lower-l').rotation = -1.25 * go; J('arm-lower-r').rotation = -1.25 * go
        J('head').rotation = -0.14 * go + 0.03 * s; J('tail').rotation = -0.25 * go + 0.12 * s * go
        for (const [i, n] of ['1', '2', '3'].entries()) { J(`gill-l${n}`).rotation = (0.12 + 0.05 * Math.sin(step * 2 + i)) * go; J(`gill-r${n}`).rotation = (0.2 + 0.05 * Math.sin(step * 2 + i)) * go }
        if (go > .25) P.act(Math.cos(step * 2) > 0 ? 'run-a' : 'run-b')
        if (go > 0.6) P.mouth('mouthOpen')
        const n = Math.floor(step / Math.PI); if (!d.still && go > 0.5 && n !== puff) { puff = n; for (let i = 0; i < 6; i++) { const b = bits('dust'); b.scale.set(b.scale.x * (0.7 + 0.8 * d.rnd())); d.toss(b, X - 60 - 60 * d.rnd(), GROUND - 4 - 18 * d.rnd(), -260 - 120 * d.rnd(), -60 - 50 * d.rnd(), 80, 0.6) } }
      }
    },
    perform(move, _n, instant) { if (move === 'pip.run') d.over(instant, 0.6, k => { go = k }, EASE.inOut) },
  }
}

function sitAct(ctx: SceneContext, d: Desk, cut: Cut): Act {
  const SEAT = { x: 330, y: GROUND - 150 * 1.1 }, FLOOR = { x: 880, y: GROUND }, stool = cut('stool', 0.5, 1), own = shade(ctx, 88), foot = shade(ctx, 122); stool.scale.set(stool.scale.x * 1.1); stool.position.set(SEAT.x, GROUND); foot.position.set(SEAT.x, GROUND + 2); d.world.addChild(foot, own, stool, d.pip.view)
  /** 엉덩이 높이(조립 판 기준, 장면 단위): 앉으면 이만큼 내려간다 */
  const HIP = (1760 - 1430) * 400 / 1608, deep = () => HIP + ((d.pip.seat() - 290) * 400) / 1770 // 다리가 자란 만큼 더 내려간다
  let from = { x: 118, y: GROUND }, to = from, walk = 1, fold = 0, dangle = 0, swing = 0
  return {
    draw() {
      const t = d.clock(), P = d.pip, J = (n: string) => P.joint(n), fly = Math.max(0, (walk - 0.22) / 0.78), x = lerp(from.x, to.x, fly), y = lerp(from.y, to.y, fly), treads = !!P.treads?.(); d.breathe(0)
      // 뛰기 전에 땅에서 먼저 웅크린다. 내려올 때는 낮게 뛰어 낱말 판에 얼굴이 가리지 않는다
      P.act(walk > 0 && walk < 0.22 ? 'prepare' : fly > 0 && fly < 0.98 ? 'air' : fold > 0.45 ? 'sit' : walk < 1 ? 'land' : null); const tall = to === SEAT ? 96 : from.y < GROUND ? 26 : 54
      // 앉은 만큼: 허벅지가 앞으로 나와 짧아 보이고, 걸상에서는 종아리가 늘어지고 바닥에서는 두 발이 앞으로 벌어진다
      const low = treads ? (to === FLOOR ? -16 : from === SEAT ? 0 : 20) * fold : (to === FLOOR ? deep() - 26 : deep() - 14) * fold; if (treads) P.view.label = 'seated' /* 앉은 그림의 바닥을 그대로 쓴다 */; P.view.position.set(x, y + low - tall * arc(fly)); own.position.set(x, GROUND + 2); own.alpha = to === SEAT && fly > 0.5 ? 0 : 1; own.scale.set(1 + 0.3 * fold)
      for (const [s, dd] of [['l', 1], ['r', -1]] as const) {
        J(`leg-upper-${s}`).zIndex = fold > 0.3 ? 40 : 1; J(`leg-upper-${s}`).scale.y = 1 - (dangle > 0 ? 0.55 : 0.1) * fold
        if (dangle > 0) { J(`leg-lower-${s}`).scale.y = (1 + 0.45 * fold) / (1 - 0.55 * fold); J(`leg-lower-${s}`).rotation = swing * (d.still ? 0 : 0.28 * Math.sin(t * 5 + (dd > 0 ? 0 : Math.PI))) }
        else { J(`leg-upper-${s}`).rotation = dd * 1.12 * fold; J(`leg-lower-${s}`).rotation = dd * 0.12 * fold }
        // 두 손은 무릎에
        P.front(`arm-upper-${s}`, fold > 0.3); if (fold > 0) P.reach(s, lerp(s === 'l' ? 714 : 1214, dangle > 0 ? (s === 'l' ? 806 : 1122) : s === 'l' ? 876 : 1054, fold), lerp(1345, dangle > 0 ? 1452 : 1400, fold), dd > 0 ? -1 : 1)
      }
      if (arc(fly) > 0.2) P.mouth('mouthOpen')
    },
    perform(move, n, instant) {
      const hopTo = (p: { x: number; y: number }, stoop: boolean) => { from = to; to = p; walk = 0; d.over(instant, 0.62, k => { walk = k }, EASE.inOut); if (stoop) { dangle = p === SEAT ? 1 : 0; d.over(instant, 0.22, k => { fold = k }, EASE.out, instant ? 0 : 0.46) } }
      if (move === 'pip.sit') hopTo(n === 1 ? SEAT : FLOOR, true)
      else if (move === 'pip.stand') { d.over(instant, 0.2, k => { fold = 1 - k }); hopTo({ x: 575, y: GROUND }, false) }
      else if (move === 'pip.swing') d.over(instant, 0.3, k => { swing = k })
    },
  }
}

function eatAct(ctx: SceneContext, d: Desk, cut: Cut, bits: Bits): Act {
  const X = 900, own = shade(ctx, 104), apples = (['apple0', 'apple1', 'apple2', 'apple3'] as const).map(n => cut(n, 0.5, 0.55)); own.position.set(X, GROUND + 2); d.pip.view.position.set(X, GROUND); d.world.addChild(own, d.pip.view, ...apples)
  let near = 0, left = 0, chew = 0, joy = 0
  return {
    draw() {
      const t = d.clock(), P = d.pip; d.breathe(0)
      // 사과는 두 손으로 배 앞에 들고 있다가 입으로 가져간다(조립 판 좌표)
      const ax = 966, ay = lerp(1240, 985, near); P.front('arm-upper-l', true); P.front('arm-upper-r', true); P.reach('l', ax - 92, ay + 60, -1); P.reach('r', ax + 92, ay + 60, 1)
      if (near > 0.55) P.mouth('mouthOpen'); else if (chew > 0 && chew < 1) P.mouth(d.still || Math.floor(t * 9) % 2 ? 'mouthChew' : 'mouthSmile'); if (joy > 0) P.mouth('mouthOpen')
      P.joint('head').rotation = 0.05 * joy * Math.sin(t * 8); P.view.y = GROUND - 30 * joy * Math.abs(Math.sin(t * 6)) * (d.still ? 0 : 1)
      const c = P.spot(ax, ay), x = X + c.x, y = P.view.y + c.y; apples.forEach((a, i) => { a.visible = i === left; a.position.set(x, y); a.scale.set(0.52 / 1.7) })
    },
    perform(move, n, instant) {
      if (move === 'pip.bite') {
        if (instant) { left = n; near = 0; chew = 1; return }
        d.over(false, 0.3, k => { near = k }, EASE.inOut)
        d.over(false, 0.01, k => { if (k >= 1 && left < n) { left = n; for (let i = 0; i < 6; i++) { const c = bits('crumb'); c.tint = 0xfff3d2; d.toss(c, X + (d.rnd() - 0.5) * 60, GROUND - 250, (d.rnd() - 0.5) * 260, -160 * d.rnd(), 1000, 0.6) } } }, EASE.linear, 0.34)
        d.over(false, 0.24, k => { near = 1 - k }, EASE.inOut, 0.42); d.over(false, 0.5, k => { chew = k }, EASE.linear, 0.46)
      } else if (move === 'pip.cheer') d.over(instant, 0.2, k => { joy = k })
    },
  }
}
