// apps/web/src/components/kids/papercut/motion/thing/thing-scene.ts
// 탈것: 핍을 두고 길을 달린다(나무가 뒤로 지나간다). 먹을 것: 큰 것 하나는 그대로 있고, 핍이 같은 것 하나를 세 입에 먹는다. 동물: 저마다의 걸음으로 다가와 저다운 짓을 한다. 문: 열리고, 핍이 나오고, 닫혔다가 다시 열린다.
import { indoorUrl, inked } from '../world/ground'
import type { Container, Sprite, Texture } from 'pixi.js'
import { makeBodyKit } from '../body/parts'
import { EASE } from '../castle/tweens'
import { stageAct, type Back } from '../home/act'
import { cutHome } from '../home/parts'
import type { ShellHandle, ShellIO } from '../MomentShell'
import type { SceneContext } from '../PixiStage'
import { worldTier } from '../world/air'
import { pictureCut, type PictureRef } from '../picture'
import { BEASTS, RIDES, THING_SEQUENCES, cutBeast, cutDoor, cutRide, cutSnack, type BeastSpec, type BeastWord, type RideSpec, type RideWord, type SnackWord } from './parts'

/** 낱말은 부품 시트의 것이거나(word), 앱 그림을 끼운 것(picture + spec)이다 */
type Slot<W extends string, S> = { word: W; picture?: undefined; spec?: undefined } | { word: string; picture: PictureRef; spec: S }

const lerp = (a: number, b: number, k: number) => a + (b - a) * k, arc = (k: number) => Math.sin(Math.PI * k), wrap = (v: number, n: number) => ((v % n) + n) % n
const shade = (ctx: SceneContext, w: number, color = 0x2c4a1c) => new ctx.PIXI.Graphics().ellipse(0, 0, w, 11).fill({ color, alpha: 0.26 })
/** 키를 맞춘다. 돌려주는 값 = 배율 */
const fitH = (s: Sprite, h: number) => { const k = h / s.texture.height; s.scale.set(k); return k }

export type RideAssets = { pip: string; ride: string; home: string; sky: string; field: string }
export function buildRideScene(ctx: SceneContext, io: ShellIO, input: { assets: RideAssets } & Slot<RideWord, RideSpec>): Promise<ShellHandle> {
  const A = inked(input.assets), w = input.word, spec = input.picture ? input.spec : RIDES[input.word], PIXI = ctx.PIXI, GROUND = 640, X = 640, SPAN = 2400
  return stageAct(ctx, io, { back: { kind: 'field', sky: A.sky, field: A.field }, pip: A.pip, sheet: input.picture?.src ?? A.ride, height: 260, plays: THING_SEQUENCES, more: [A.home] }, (d, sheet, tex) => {
    const tree = cutHome(PIXI, tex(A.home)), bits = makeBodyKit(PIXI, tex(A.pip)).sprite, far = new PIXI.Container(), way = new PIXI.Graphics(), marks = new PIXI.Graphics(), wave = new PIXI.Graphics(), car = (input.picture ? pictureCut(PIXI, sheet, input.picture) : cutRide(PIXI, sheet))(w as RideWord, 0.5, 1), k = fitH(car, spec.h), own = shade(ctx, car.texture.width * k * 0.42, 0x20242c)
    const trees = (['crownA', 'pine', 'crownB', 'crownA'] as const).map((c, i) => { const box = new PIXI.Container(), stem = tree('trunk', 0.5, 1), top = tree(c, 0.5, 1), t = c === 'pine' ? 0.5 : 0.9; stem.scale.y *= t; top.y = c === 'pine' ? -84 : -300 * t + 116; box.addChild(stem, top); box.scale.set(0.7); box.y = 584; far.addChild(box); return { box, at: 60 + i * 600 } })
    const water = spec.way === 'water', low = 1700
    if (water && worldTier() > 1) { // 단계 2 · 3: 종이를 오린 물결 네 겹. 단계 3 은 바느질까지
      const t3 = worldTier() === 3, tones = t3 ? [0x7f9ad6, 0x5f86c4, 0x4672b0, 0x355e9c] : [0x84cfe8, 0x62bfe0, 0x45abd2, 0x3396c2]
      tones.forEach((c, i) => { const y = 584 + i * 50, half = 74 + i * 10, line = () => { way.moveTo(-1600, y + 10); for (let x = -1600; x < 2900; x += half * 2) way.quadraticCurveTo(x + half, y - 20 - i * 2, x + half * 2, y + 10) }; line(); way.lineTo(2900, low).lineTo(-1600, low).closePath().fill({ color: 0x1c3f66, alpha: 0.22 }); way.moveTo(-1600, y + 16); for (let x = -1600; x < 2900; x += half * 2) way.quadraticCurveTo(x + half, y - 14 - i * 2, x + half * 2, y + 16); way.lineTo(2900, low).lineTo(-1600, low).closePath().fill(c); if (t3 && i) for (let x = -1590; x < 2890; x += 30) { const u = ((((x + 1600) % (half * 2)) + half * 2) % (half * 2)) / (half * 2), yy = y + 30 - 4 * u * (1 - u) * 15; way.roundRect(x, yy, 15, 4, 2).fill({ color: 0xf6ead0, alpha: 0.8 }) } })
    } else if (water) way.rect(-1600, 590, 4500, low).fill(0x6fc3e6).rect(-1600, 590, 4500, 12).fill(0xffffff)
    else if (spec.way === 'rail') way.rect(-1600, 612, 4500, 64).fill(0xc9a877).rect(-1600, 612, 4500, 7).fill(0xe7cfa4)
    else way.rect(-1600, 590, 4500, 118).fill(0x6c7280).rect(-1600, 590, 4500, 9).fill(0xe9e4d8).rect(-1600, 699, 4500, 9).fill(0xe9e4d8)
    d.world.addChild(far, way, marks); if (!water) d.world.addChild(own); const PIPX = 1130, pipShade = shade(ctx, 58, 0x20242c)
    d.world.addChild(pipShade, d.pip.view, car, wave)
    let go = 0, rev = 0, hop = 0, path = 0, last = 0, puff = 0
    return {
      draw() {
        const t = d.clock(), dt = Math.min(0.05, Math.max(0, t - last)); last = t; if (!d.still) path += dt * 640 * go; else if (go > 0) path = 500
        for (const q of trees) q.box.x = wrap(q.at + path * 0.8 + 500, SPAN) - 500
        // 핍은 찻길 밖 풀밭에 서 있고, 그 자리에 남아 손을 흔든다: 길과 함께 뒤로 멀어진다
        d.breathe(Math.min(1, go * 2)); const px = PIPX + path; d.pip.view.position.set(px, 582); d.pip.view.visible = pipShade.visible = px < 1900; pipShade.position.set(px, 584)
        marks.clear()
        if (spec.way === 'road') for (let i = 0; i < 26; i++) marks.roundRect(wrap(path + i * 150, 3900) - 1500, 640, 78, 11, 4).fill(0xf6efd8)
        else if (spec.way === 'rail') { for (let i = 0; i < 52; i++) marks.roundRect(wrap(path + i * 75, 3900) - 1500, 622, 26, 44, 4).fill(0x8f6236); marks.rect(-1600, 630, 4500, 7).fill(0x9aa3ad).rect(-1600, 652, 4500, 7).fill(0x9aa3ad) }
        else for (let i = 0; i < 40; i++) { const r = i % 3; marks.roundRect(wrap(path * (1 + r * 0.16) + i * 211, 3900) - 1500, 640 + r * 44 + (i % 2) * 12, 84, 8, 4).fill({ color: 0xffffff, alpha: 0.6 }) }
        const shake = d.still ? 0 : rev * 3 * Math.sin(t * 46), bump = d.still ? 0 : go * 5 * Math.abs(Math.sin(t * 13)), rock = d.still ? 0 : Math.sin(t * 2.6), y = water ? 664 + 7 * rock : GROUND + 26
        const flip = spec.flip ? -1 : 1; car.position.set(X + shake * 0.5 + 60 * (rev - go) * (rev > go ? 0.3 : 0), y - bump - 46 * hop); car.rotation = (water ? 0.05 * rock : 0) + 0.035 * go * (w === 'bike' ? 2 : 1) - 0.05 * arc(hop) * (hop > 0 ? 1 : 0); car.scale.set(k * flip * (1 + 0.03 * rev * (1 - go)), k * (1 - 0.05 * rev * (1 - go)))
        own.position.set(X, y - 2); own.alpha = 1 - 0.4 * hop
        wave.clear(); if (water) for (let i = 0; i < 3; i++) { const s = d.still ? 0 : 8 * Math.sin(t * 3 + i); wave.ellipse(X - 170 + i * 170 + s, y + 6, 118, 17).fill({ color: 0x8fd6f2, alpha: 0.95 }) }
        const n = Math.floor(path / (w === 'train' ? 150 : 110)); if (!d.still && go > 0.4 && n !== puff) { puff = n; const b = bits('dust'); if (w === 'train') { b.tint = 0xffffff; b.scale.set(b.scale.x * (2.2 + d.rnd())); d.toss(b, X - 0.3 * car.texture.width * k, y - spec.h - 2, 150, -120, -30, 1) } else if (water) b.destroy(); else { b.destroy(); for (let i = 0; i < 4; i++) { const s = bits('dust'); s.scale.set(s.scale.x * (0.6 + 0.6 * d.rnd())); d.toss(s, X + car.texture.width * k * 0.46 + 40 * d.rnd(), y - 4 - 16 * d.rnd(), 180 + 90 * d.rnd(), -40 - 40 * d.rnd(), 60, 0.6) } } }
      },
      perform(move, _n, instant) {
        if (move === 'ride.start') d.over(instant, 0.2, v => { rev = v })
        else if (move === 'ride.go') d.over(instant, 0.7, v => { go = v }, EASE.inOut)
        else if (move === 'ride.hop' && !instant) d.over(false, 0.4, v => { hop = arc(v) }, EASE.linear)
      },
    }
  })
}

export type SnackAssets = { pip: string; snack: string; kitchen: string }
/** 베어 문 자리: 그림 가운데에서 본 자리(그림 크기의 비율)와 반지름. 셋째 입에 다 없어진다 */
const BITES = [[0.42, -0.3, 0.3], [0.34, 0.24, 0.32], [0.02, -0.36, 0.28], [-0.02, 0.36, 0.3]] as const
export function buildSnackScene(ctx: SceneContext, io: ShellIO, input: { assets: SnackAssets; word: string; picture?: PictureRef }): Promise<ShellHandle> {
  const A = inked(input.assets), w = input.word, PIXI = ctx.PIXI, TOP = 624, X = 330, BX = 880, H = 430
  return stageAct(ctx, io, { back: { kind: 'kitchen', url: A.kitchen }, pip: A.pip, sheet: input.picture?.src ?? A.snack, height: H, plays: THING_SEQUENCES }, (d, sheet) => {
    const cut = input.picture ? pictureCut(PIXI, sheet, input.picture) : cutSnack(PIXI, sheet), bits = makeBodyKit(PIXI, d.pip ? PIXI.Assets.get<Texture>(A.pip) : sheet).sprite, big = cut(w as SnackWord, 0.5, 1), small = cut(w as SnackWord), hole = new PIXI.Graphics(), bk = fitH(big, Math.min(290, (470 / big.texture.width) * big.texture.height)), sk0 = bk, size = Math.max(small.texture.width, small.texture.height), sk = 150 / size
    const under = shade(ctx, big.texture.width * bk * 0.42, 0x5a3a1c), own = shade(ctx, 88, 0x5a3a1c); under.position.set(BX, TOP + 2); own.position.set(X, TOP + 2); big.position.set(BX, TOP)
    d.pip.view.position.set(X, TOP); d.world.addChild(own, under, big, d.pip.view, small, hole); small.mask = hole
    let take = 0, near = 0, gone = 0, chew = 0, wave = 0
    return {
      draw() {
        const t = d.clock(), P = d.pip; d.breathe(0)
        if (take > .72 && gone < 3 && near < .35) P.act('carry')
        const hold = Math.max(0, (take - 0.75) / 0.25), ay = lerp(1235, P.stage() === 1 ? 1000 : 1112, near), at = P.spot(966, ay), hx = X + at.x, hy = TOP + at.y, own_ = [1, 0.84, 0.74][P.stage() - 1]
        // 큰 것에서 하나가 튀어나와 두 손에 안긴다
        small.visible = take > 0 && gone < 3; const f = Math.min(1, take / 0.85); small.position.set(lerp(BX, hx, f), lerp(TOP - 150, hy, f) - 130 * arc(f)); small.scale.set(lerp(sk0 * 0.8, sk * own_, f)); small.rotation = 0.5 * arc(f)
        hole.clear().rect(-size, -size, size * 2, size * 2).fill(0xffffff); for (const [x, y, r] of BITES.slice(0, gone * 2)) hole.circle(x * small.texture.width, y * small.texture.height, r * size).cut()
        hole.position.copyFrom(small.position); hole.scale.copyFrom(small.scale); hole.rotation = small.rotation
        if (take > 0.2 && gone < 3) { P.front('arm-upper-l', true); P.front('arm-upper-r', true); const r = Math.min(1, (take - 0.2) / 0.5); P.reach('l', lerp(714, 966 - 96, r), lerp(1345, ay + 50, r), -1); P.reach('r', lerp(1214, 966 + 96, r), lerp(1345, ay + 50, r), 1) }
        if (near > 0.5 || (take > 0 && hold < 1)) P.mouth('mouthOpen'); else if (chew > 0 && chew < 1) P.mouth(d.still || Math.floor(t * 9) % 2 ? 'mouthChew' : 'mouthSmile')
        const wag = d.still ? 0 : wave * Math.abs(Math.sin(t * 6)); if (wave > 0) { P.mouth('mouthOpen'); P.view.y = TOP - 22 * wag }
        big.y = TOP - 30 * wag; big.scale.set(bk * (1 - 0.06 * arc(Math.min(1, take * 2))), bk * (1 + 0.06 * arc(Math.min(1, take * 2))))
      },
      perform(move, n, instant) {
        if (move === 'snack.take') d.over(instant, 0.6, v => { take = v }, EASE.inOut)
        else if (move === 'snack.wave') d.over(instant, 0.2, v => { wave = v })
        else if (move === 'snack.bite') {
          if (instant) { gone = n; near = 0; return }
          d.over(false, 0.2, v => { near = v }, EASE.inOut); d.over(false, 0.2, v => { near = 1 - v }, EASE.inOut, 0.3); d.over(false, 0.4, v => { chew = v }, EASE.linear, 0.28)
          d.over(false, 0.01, v => { if (v >= 1 && gone < n) { gone = n; for (let i = 0; i < 5; i++) { const c = bits('crumb'); d.toss(c, X + (d.rnd() - 0.5) * 60, TOP - 215, (d.rnd() - 0.5) * 240, -150 * d.rnd(), 1000, 0.55) } } }, EASE.linear, 0.22)
        }
      },
    }
  })
}

export type BeastAssets = { pip: string; beast: string; home: string; sky: string; field: string }
export function buildBeastScene(ctx: SceneContext, io: ShellIO, input: { assets: BeastAssets } & Slot<BeastWord, BeastSpec>): Promise<ShellHandle> {
  const A = inked(input.assets), w = input.word, spec = input.picture ? input.spec : BEASTS[input.word], PIXI = ctx.PIXI, GROUND = 662
  return stageAct(ctx, io, { back: { kind: 'field', sky: A.sky, field: A.field }, pip: A.pip, sheet: input.picture?.src ?? A.beast, height: 230, plays: THING_SEQUENCES, more: [A.home] }, (d, sheet, tex) => {
    const cut = input.picture ? pictureCut(PIXI, sheet, input.picture) : cutBeast(PIXI, sheet), tree = cutHome(PIXI, tex(A.home)), body = cut(w as BeastWord, 0.5, 1), k = fitH(body, spec.h), fly = spec.gait === 'fly', own = shade(ctx, body.texture.width * k * 0.36), pond = new PIXI.Graphics(), ripple = new PIXI.Graphics(), bits = makeBodyKit(PIXI, tex(A.pip)).sprite
    const stand = (c: 'crownA' | 'pine' | 'crownB', x: number, y: number, s: number) => { const box = new PIXI.Container(), stem = tree('trunk', 0.5, 1), top = tree(c, 0.5, 1), t = c === 'pine' ? 0.5 : 0.9; stem.scale.y *= t; top.y = c === 'pine' ? -84 : -300 * t + 116; box.addChild(stem, top); box.position.set(x, y); box.scale.set(s); return box }
    const woods: Container[] = [stand('pine', 1180, 566, 0.62), stand('crownA', 1010, 560, 0.55)]
    if (spec.play === 'swim') pond.ellipse(740, GROUND + 6, 290, 46).fill(0x8b6b45).ellipse(740, GROUND + 2, 278, 40).fill(0x6fc3e6).ellipse(700, GROUND - 8, 120, 7).fill({ color: 0xffffff, alpha: 0.5 })
    const pipShade = shade(ctx, 52); pipShade.position.set(200, GROUND); d.pip.view.position.set(200, GROUND - 2); d.world.addChild(...woods, pond, pipShade, d.pip.view, own, body, ripple); if (spec.play === 'swim') own.visible = false
    const FROM = { x: 1096, y: 584, s: 0.46 }, TO = { x: 740, y: spec.play === 'swim' ? GROUND + 8 : GROUND, s: 1 }
    let come = 0, play = 0, shake = 0, thud = -1
    return {
      draw() {
        const t = d.clock(), c = come, moving = c > 0 && c < 1, x = lerp(FROM.x, TO.x, c), y = lerp(FROM.y, TO.y, c), s = lerp(FROM.s, TO.s, c); d.breathe(c >= 1 ? 1 : 0); d.pip.act(c >= 1 ? 'joy' : moving ? 'surprise' : 'think'); d.pip.joint('head').rotation += c < 1 ? -0.05 : 0
        const steps = spec.gait === 'stomp' ? 3 : spec.gait === 'walk' ? 6 : 4, ph = c * steps, frac = ph % 1; let up = 0, rot = 0, sx = 1, sy = 1, px = 0
        if (moving) { if (spec.gait === 'hop') { up = 90 * arc(frac); sy = 1 + 0.1 * arc(frac) - 0.08 * (frac < 0.12 ? 1 : 0); sx = 2 - sy } else if (spec.gait === 'walk') { up = 14 * Math.abs(Math.sin(ph * Math.PI)); rot = 0.09 * Math.sin(ph * Math.PI) } else if (spec.gait === 'stomp') { up = 34 * arc(frac); rot = 0.06 * Math.sin(ph * Math.PI); const n = Math.floor(ph); if (n !== thud) { thud = n; if (n > 0 && !d.still) shake = 1 } } }
        if (fly) { const b = d.still ? 0 : Math.sin(t * 5); up = lerp(250, 210, c) + 18 * b; rot = 0.08 * b; if (!d.still) sx = 1 + 0.05 * Math.sin(t * 34); px = moving ? 70 * Math.sin(c * Math.PI * 3) : 0; if (play > 0 && play < 1) { const a = play * Math.PI * 2; px += 130 * Math.sin(a); up += 110 * (1 - Math.cos(a)); rot += (w === 'bee' ? 1 : -1) * 0.5 * Math.sin(a) } }
        else if (play > 0 && play < 1) {
          const p = play, a = arc(p)
          if (spec.play === 'jump') { up = 130 * a; sy = 1 + 0.08 * a; sx = 2 - sy } else if (spec.play === 'stomp') { up = 60 * a; rot = 0.14 * a }
          else if (spec.play === 'pounce') { const q = p < 0.3 ? p / 0.3 : 0, j = p < 0.3 ? 0 : arc((p - 0.3) / 0.7); sy = 1 - 0.2 * arc(q); sx = 1 + 0.12 * arc(q); up = 110 * j; px = -90 * j; rot = -0.16 * j } else if (spec.play === 'flip') { up = 170 * a; rot = -Math.PI * 2 * EASE.inOut(p) } else if (spec.play === 'roll') { rot = -Math.PI * 2 * EASE.inOut(p); up = 26 * a }
        }
        const swim = spec.play === 'swim' && c >= 1; if (swim) { const b = d.still ? 0 : Math.sin(t * 2.6); up = -26 + 6 * b; rot = 0.05 * b; px = d.still ? 0 : 90 * Math.sin(t * 1.3) }
        // 도는 동안에는 몸 가운데를 축으로 돈다
        const h = spec.h * s, mid = h / 2, cx = x + px, cy = y - up - mid; body.anchor.set(0.5, 0.5); body.position.set(cx, cy + (mid - mid * sy)); body.rotation = rot; body.scale.set(k * s * sx * (spec.flip ? -1 : 1), k * s * sy)
        own.position.set(cx, y + 2); own.scale.set(s * (1 - Math.min(0.5, up / 420))); own.alpha = 0.9
        ripple.clear(); if (swim) ripple.ellipse(cx, TO.y + 12, 128, 20).fill(0x6fc3e6).ellipse(cx, TO.y + 2, 118, 6).fill({ color: 0xffffff, alpha: 0.7 })
        shake = Math.max(0, shake - 0.06); d.pip.view.y = GROUND - 2 - 18 * shake; for (const [i, q] of woods.entries()) q.rotation = d.still ? 0 : 0.03 * shake * Math.sin(t * 40 + i)
      },
      perform(move, _n, instant) {
        if (move === 'beast.come') d.over(instant, 1.3, v => { come = v }, EASE.linear)
        else if (move === 'beast.play' && !instant) { d.over(false, 0.8, v => { play = v >= 1 ? 0 : v }, EASE.linear); if (spec.play === 'stomp') d.over(false, 0.01, v => { if (v >= 1) { shake = 1; for (let i = 0; i < 6; i++) d.toss(bits('dust'), TO.x + (i - 2.5) * 60, GROUND, (i - 2.5) * 70, -90, 200, 0.6) } }, EASE.linear, 0.74) }
      },
    }
  })
}

export type DoorAssets = { pip: string; door: string; room: string }
export function buildDoorScene(ctx: SceneContext, io: ShellIO, input: { assets: DoorAssets }): Promise<ShellHandle> {
  const A = inked(input.assets), PIXI = ctx.PIXI, GROUND = 640, X = 900, K = 1.2, back: Back = { kind: 'room', url: indoorUrl(A.room) }
  return stageAct(ctx, io, { back, pip: A.pip, sheet: A.door, height: 330, plays: THING_SEQUENCES }, (d, sheet) => {
    const cut = cutDoor(PIXI, sheet), beyond = cut('doorIn', 0.5, 1), frame = cut('doorFrame', 0.5, 1), leaf = cut('doorPanel', 0, 1), light = new PIXI.Graphics(), own = shade(ctx, 78, 0x33303c), hole = new PIXI.Graphics(), one = K / 1.7
    for (const s of [beyond, frame, leaf]) s.scale.set(one); beyond.position.set(X, GROUND); frame.position.set(X, GROUND); leaf.position.set(X - 112 * K, GROUND)
    const behind = new PIXI.Container(); hole.rect(X - 112 * K, GROUND - 400 * K, 224 * K, 400 * K).fill(0xffffff); behind.addChild(hole); behind.mask = hole; d.world.addChild(beyond, light, behind, leaf, frame, own); behind.addChild(d.pip.view)
    let open = 0, pass = 0; const full = d.pip.view.scale.y
    return {
      draw() {
        const e = pass, out = e > 0.5; d.breathe(e >= 1 ? 1 : 0)
        // 나오기 전에는 문틀 안에서만 보이고, 문턱을 넘으면 문 앞에 선다
        if (out && d.pip.view.parent !== d.world) d.world.addChild(d.pip.view); else if (!out && d.pip.view.parent !== behind) behind.addChild(d.pip.view)
        const s = lerp(0.62, 1, e), x = lerp(X + 20, 570, EASE.inOut(Math.max(0, (e - 0.35) / 0.65))), base = full; d.pip.view.scale.set(base * s); d.pip.view.position.set(x, GROUND - 26 * (1 - e) - 30 * Math.abs(Math.sin(e * Math.PI * 3)) + 8 * e); d.pip.view.visible = open > 0.2 || e > 0; own.position.set(x, GROUND + 10); own.alpha = Math.max(0, e - 0.5) * 2
        // 경첩은 왼쪽: 열수록 문짝이 좁아지고 살짝 기운다
        leaf.scale.set(one * lerp(1, 0.16, open), one); leaf.skew.y = -0.16 * arc(open * 0.5) * open; leaf.tint = open > 0.5 ? 0xd9e6da : 0xffffff
        light.clear(); if (open > 0) light.poly([X - 112 * K, GROUND, X + 112 * K, GROUND, X + 250, GROUND + 74, X - 270, GROUND + 74]).fill({ color: 0xfff0b8, alpha: 0.55 * open })
      },
      perform(move, _n, instant) {
        if (move === 'door.open') d.over(instant, 0.55, v => { open = v }, EASE.inOut)
        else if (move === 'door.close') d.over(instant, 0.4, v => { open = 1 - v }, EASE.in)
        else if (move === 'door.pass') d.over(instant, 0.9, v => { pass = v }, EASE.linear)
      },
    }
  })
}
