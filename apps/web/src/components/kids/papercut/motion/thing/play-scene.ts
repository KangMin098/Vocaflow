// apps/web/src/components/kids/papercut/motion/thing/play-scene.ts
// 소리 나는 것: 핍이 저마다의 방법으로 연주하고, 칠 때마다 물건이 떨리며 종이 음표가 나온다(진짜 악기 소리는 없어서 내지 않는다). 입고 쓰는 것: 옷걸이의 물건이 핍에게 날아와 입혀지고, 핍이 뽐낸다.
import { inked } from '../world/ground'
import type { Sprite } from 'pixi.js'
import { EASE } from '../castle/tweens'
import { stageAct } from '../home/act'
import type { ShellHandle, ShellIO } from '../MomentShell'
import type { SceneContext } from '../PixiStage'
import { BODY_RIG } from '../body/parts'
import { pictureCut, type PictureRef } from '../picture'
import { THING_SEQUENCES, TUNES, WEARS, cutTune, cutWear, type TuneWord, type WearSpec, type WearWord } from './parts'

const lerp = (a: number, b: number, k: number) => a + (b - a) * k, arc = (k: number) => Math.sin(Math.PI * k)
const shade = (ctx: SceneContext, w: number) => new ctx.PIXI.Graphics().ellipse(0, 0, w, 11).fill({ color: 0x33303c, alpha: 0.24 })
const fitH = (s: Sprite, h: number) => { const k = h / s.texture.height; s.scale.set(k); return k }
const INKS = [0xe85d75, 0x3f8fd6, 0xf2a93b, 0x4faf6d, 0x8a6bd1]

export type TuneAssets = { pip: string; tune: string; room: string }
export function buildTuneScene(ctx: SceneContext, io: ShellIO, input: { assets: TuneAssets; word: TuneWord }): Promise<ShellHandle> {
  const A = inked(input.assets), w = input.word, how = TUNES[w].how, PIXI = ctx.PIXI, GROUND = 676, H = how === 'hold' ? 500 : how === 'drum' ? 470 : 420
  return stageAct(ctx, io, { back: { kind: 'room', url: A.room }, pip: A.pip, sheet: A.tune, height: H, plays: THING_SEQUENCES }, (d, sheet) => {
    const cut = cutTune(PIXI, sheet), P = d.pip, thing = cut(w, how === 'push' ? 0.64 : 0.5, how === 'push' ? 0.06 : how === 'hold' ? 0.5 : 1), post = new PIXI.Graphics(), notes = new PIXI.Container(), waves = new PIXI.Graphics(), own = shade(ctx, 80), under = shade(ctx, 150), bow = w === 'violin' ? cut('bow') : null
    const px = { drum: 640, push: 545, keys: 520, listen: 430, hold: 640 }[how], tx = { drum: 640, push: 825, keys: 800, listen: 820, hold: 640 }[how], ty = how === 'drum' ? GROUND + 44 : how === 'push' ? 262 : GROUND
    const k = how === 'hold' ? 1 : fitH(thing, { drum: 262, push: 300, keys: 400, listen: 320 }[how]); own.position.set(px, GROUND + 2); under.position.set(tx, ty + 2); under.visible = how !== 'push' && how !== 'hold'; thing.position.set(tx, ty); P.view.position.set(px, GROUND)
    if (how === 'push') { post.roundRect(tx - 230, 236, 460, 26, 10).fill(0xc98b4e).roundRect(tx - 230, 236, 460, 9, 5).fill(0xe2ad72); for (const s of [-1, 1]) post.roundRect(tx + s * 212 - 12, 250, 24, GROUND - 246, 8).fill(0xb87a40).roundRect(tx + s * 212 - 46, GROUND - 14, 92, 18, 8).fill(0xa56a35) }
    d.world.addChild(post, own); if (how === 'drum') d.world.addChild(P.view, under, thing); else d.world.addChild(under, thing, waves, P.view); if (how === 'push') d.world.addChild(new PIXI.Graphics().moveTo(tx, 256).lineTo(tx, 276).stroke({ width: 13, color: 0x8f98a3, cap: 'round' })); d.world.addChild(notes)
    // 안고 켜는 악기는 몸에 매달아 몸과 함께 흔들린다(조립 판 좌표)
    const J = BODY_RIG.parts.body.joint, mid = w === 'guitar' ? [1010, 1235] : [985, 1175]
    if (how === 'hold') { thing.scale.set((w === 'guitar' ? 800 : 860) / Math.max(thing.texture.width, thing.texture.height)); thing.position.set(mid[0] - J[0], mid[1] - J[1]); thing.zIndex = 8; P.joint('body').addChild(thing); if (bow) { bow.scale.set(520 / bow.texture.height); bow.zIndex = 60; P.joint('body').addChild(bow) } }
    let hit = 0, n = 0, end = 0, swing = 0, swingAt = 0
    const air: { g: InstanceType<typeof PIXI.Graphics>; at: number; x: number; y: number; vx: number }[] = []
    const mouthOf = (): [number, number] => how === 'push' ? [tx + 150, 330] : how === 'hold' ? [px + 130, GROUND - 330] : how === 'drum' ? [tx + (n % 2 ? -200 : 170), ty - 260] : [tx + (n % 2 ? -60 : 90), ty - thing.height + 20]
    const note = (at: number) => { const g = new PIXI.Graphics(), c = INKS[air.length % INKS.length], two = air.length % 2; const shape = (o: number, col: number) => { g.ellipse(0, 0, 17 + o, 13 + o).fill(col).roundRect(11 - o, -66 - o, 7 + 2 * o, 66 + o, 3).fill(col); if (two) g.ellipse(48, -6, 17 + o, 13 + o).fill(col).roundRect(59 - o, -72 - o, 7 + 2 * o, 66 + o, 3).fill(col).poly([11 - o, -70 - o, 66 + o, -78 - o, 66 + o, -60 + o, 11 - o, -52 + o]).fill(col); else g.poly([11, -68 - o, 40 + o, -48, 38 + o, -30 + o, 14, -48 + o]).fill(col) }; shape(5, 0xffffff); shape(0, c); const [x, y] = mouthOf(); notes.addChild(g); air.push({ g, at, x, y, vx: (air.length % 3 - 1) * 90 + (how === 'drum' ? (n % 2 ? -90 : 90) : 40) }) }
    return {
      draw() {
        const t = d.clock(), beat = d.still ? 0 : arc(hit), alt = n % 2 ? 1 : -1; d.breathe(0); const dance = d.still ? 0 : n > 0 ? Math.sin(t * 7) : 0
        P.joint('head').rotation += 0.07 * dance; P.joint('tail').rotation += 0.12 * dance
        if (how === 'drum') { for (const [s, on] of [['l', alt > 0], ['r', alt < 0]] as const) { const up = on ? 1 - beat : 1, sx = s === 'l' ? -1 : 1; P.front(`arm-upper-${s}`, true); P.reach(s, 963 + sx * lerp(190, 330, up), lerp(1130, 900, up), sx as 1 | -1) } thing.scale.set(k * (1 + 0.05 * beat), k * (1 - 0.07 * beat)) }
        else if (how === 'push') { const a = d.still ? 0.16 : swing * Math.exp(-(t - swingAt) * 0.5) * Math.sin((t - swingAt) * 7); thing.rotation = -a; P.front('arm-upper-r', true); P.reach('r', lerp(1290, 1420, beat), lerp(1010, 960, beat), 1) }
        else if (how === 'keys') { P.front('arm-upper-r', true); P.front('arm-upper-l', true); P.reach('r', 1390 + (n % 3) * 26, lerp(960, 1030, beat), 1); thing.scale.set(k * (1 + 0.015 * beat), k * (1 - 0.025 * beat)) }
        else if (how === 'listen') { thing.scale.set(k * (1 + 0.05 * beat), k * (1 - 0.06 * beat)); thing.rotation = 0.03 * dance; if (n > 0) { const lift = d.still ? 0.6 : 0.5 + 0.5 * dance; P.reach('l', lerp(560, 640, lift), lerp(820, 1230, lift), -1); P.reach('r', lerp(1290, 1370, lift), lerp(1230, 820, lift), 1); P.front('arm-upper-l', true); P.front('arm-upper-r', true) }
          waves.clear(); if (n > 0) for (let i = 0; i < 3; i++) { const q = d.still ? (i + 1) / 4 : (t * 0.9 + i / 3) % 1; for (const s of [-1, 1]) { const r = 60 + 90 * q, cx = tx + s * 150, cy = ty - 110, a = s > 0 ? -0.6 : Math.PI - 0.6; waves.moveTo(cx + r * Math.cos(a), cy + r * Math.sin(a)).arc(cx, cy, r, a, a + 1.2).stroke({ width: 8, color: 0xffffff, alpha: 0.95 * (1 - q), cap: 'round' }) } } }
        else { P.front('arm-upper-l', true); P.front('arm-upper-r', true); const s = d.still ? 0 : alt * lerp(-1, 1, EASE.inOut(hit || 1)); P.joint('body').rotation = 0.04 * dance; if (w === 'guitar') { P.reach('r', 1215, 1080, 1); P.reach('l', 890, 1290 + 62 * s, -1) } else { thing.rotation = 0.55; P.reach('r', 1300, 1125, 1); const u = 70 * s, bx = 905 + 0.35 * u, by = 1195 + 0.94 * u; P.reach('l', bx - 60, by + 175, -1); bow!.position.set(bx - J[0], by - J[1]); bow!.rotation = -0.12 } }
        if (n > 0) P.mouth(end ? 'mouthOpen' : 'mouthSmile'); P.view.y = GROUND - 14 * (how === 'drum' || how === 'hold' ? beat * 0.6 : Math.abs(dance)) - (d.still ? 0 : end * 16 * Math.abs(Math.sin(t * 7)))
        for (const q of air) { const a = d.still ? 0.55 : t - q.at; q.g.position.set(q.x + q.vx * a + 14 * Math.sin(a * 5), q.y - 130 * a); q.g.rotation = d.still ? 0 : 0.2 * Math.sin(a * 5); q.g.alpha = Math.max(0, Math.min(1, (1.7 - a) * 2)); const s = Math.min(1, a / 0.16); q.g.scale.set(0.95 * s) }
      },
      perform(move, i, instant) {
        if (move === 'tune.end') { end = 1; return }
        n = i; if (instant) { if (i <= 3) note(d.clock()); return }
        swing = 0.34; swingAt = d.clock(); note(d.clock()); d.over(false, 0.3, v => { hit = v }, EASE.linear)
      },
    }
  })
}

export type WearAssets = { pip: string; wear: string; room: string }
export function buildWearScene(ctx: SceneContext, io: ShellIO, input: { assets: WearAssets } & ({ word: WearWord; picture?: undefined; spec?: undefined } | { word: string; picture: PictureRef; spec: WearSpec })): Promise<ShellHandle> {
  const A = inked(input.assets), w = input.word, spec = input.picture ? input.spec : WEARS[input.word], PIXI = ctx.PIXI, GROUND = 690, X = 360, BX = 900, H = 500, kk = H / 1608
  return stageAct(ctx, io, { back: { kind: 'room', url: A.room }, pip: A.pip, sheet: input.picture?.src ?? A.wear, height: H, plays: THING_SEQUENCES }, (d, sheet) => {
    const cut = input.picture ? pictureCut(PIXI, sheet, input.picture) : cutWear(PIXI, sheet), P = d.pip, key = (w === 'helmet' && !input.picture ? 'helmetOn' : w) as WearWord, big = cut(w as WearWord), fly = cut(key), worn = cut(key), own = shade(ctx, 92), rail = new PIXI.Graphics(), size = Math.min(300 / big.texture.height, 330 / big.texture.width), at = spec.w / worn.texture.width, j = BODY_RIG.parts[spec.on].joint
    // 벽의 나무 옷걸이 대: 큰 것은 여기 그대로 걸려 있다
    const top = 250; rail.roundRect(BX - 200, top, 400, 24, 10).fill(0xc98b4e).roundRect(BX - 200, top, 400, 8, 4).fill(0xe2ad72).roundRect(BX - 5, top + 18, 10, 34, 5).fill(0x8f98a3)
    own.position.set(X, GROUND + 2); P.view.position.set(X, GROUND); big.scale.set(size); worn.scale.set(at); worn.position.set(spec.x - j[0], spec.y - j[1]); worn.zIndex = spec.z; P.joint(spec.on).addChild(worn); d.world.addChild(rail, own, big, P.view, fly)
    const HY = top + 44 + 150, home = ((q: { x: number; y: number }) => ({ x: X + q.x, y: GROUND + q.y }))(P.spot(spec.x, spec.y))
    let on = 0, turn = 0
    return {
      draw() {
        const t = d.clock(), done = on >= 1, wag = d.still || !turn ? 0 : Math.sin(t * 5); d.breathe(0)
        big.position.set(BX, HY); big.rotation = d.still ? 0 : 0.05 * Math.sin(t * 2.2) + 0.1 * arc(Math.min(1, on * 1.6)) * Math.sin(t * 16)
        worn.visible = done; fly.visible = on > 0 && !done; fly.position.set(lerp(BX, home.x, on), lerp(HY, home.y, on) - 150 * arc(on)); fly.scale.set(lerp(size, at * kk, on)); fly.rotation = -0.5 * arc(on)
        if (spec.on === 'head') P.bare(done)
        P.eyes(true, done ? 0 : 14, done && spec.on !== 'head' ? 10 * (1 - turn) : 0)
        if (on > 0 && !done) P.mouth('mouthOpen')
        if (turn > 0) { P.mouth('mouthOpen'); P.view.rotation = 0.05 * wag; P.view.y = GROUND - 16 * Math.abs(wag); const lift = turn
          if (w === 'sock') { P.joint('leg-upper-l').rotation = 0.32 * lift; P.joint('leg-lower-l').rotation = (-0.1 + 0.16 * wag) * lift } else { for (const [s, c] of [['l', -1], ['r', 1]] as const) P.reach(s, 963 + c * lerp(250, 430, lift), lerp(1344, 1250 + 40 * wag * c, lift), c) } }
      },
      perform(move, _n, instant) {
        if (move === 'wear.on') d.over(instant, 0.75, v => { on = v }, EASE.inOut)
        else if (move === 'wear.turn') d.over(instant, 0.35, v => { turn = v })
      },
    }
  })
}
