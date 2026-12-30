// apps/web/src/components/kids/papercut/motion/life/move-scene.ts
// 몸짓 틀 — 핍이 그 동작을 세 번 한다. 시간표는 하나(life-sequences.json 의 move)이고, 낱말마다 다른 것은 아래 MOVES 의 자세 하나뿐이다.
// 새 몸짓: parts.ts 의 MOVE_WORDS 에 낱말, 여기 MOVES 에 자세, 등록표에 한 줄. 소품은 이미 있는 조각을 쓴다(평면 도형을 새로 그리지 않는다).
import { inked } from '../world/ground'
import type { Container, Texture } from 'pixi.js'
import { makeBodyKit } from '../body/parts'
import { EASE } from '../castle/tweens'
import { stageAct, type Act, type Desk } from '../home/act'
import { cutHome, cutter } from '../home/parts'
import machineAtlas from '../machine/machine-atlas.json'
import type { ShellHandle, ShellIO } from '../MomentShell'
import type { SceneContext } from '../PixiStage'
import { feelFace } from '../state/face'
import mealAtlas from '../thing/meal-atlas.json'
import weatherAtlas from '../weather/weather-atlas.json'
import { MOVE_PROPS, type MoveAssets } from './move-art'
import { LIFE_SEQUENCES, cutLife, type MoveWord } from './parts'

const GROUND = 650, H = 400, U = H / 1608, lerp = (a: number, b: number, k: number) => a + (b - a) * k, arc = (k: number) => Math.sin(Math.PI * k), clamp = (k: number) => Math.min(1, Math.max(0, k))
/** go = 동작이 시작된 만큼(0~1) · n = 몇 번째(0 = 아직) · k = 그 한 번이 된 만큼(0~1) · t = 시계(멈춘 화면이면 0) */
type Now = { go: number; n: number; k: number; t: number; dt: number }
type Kit = { ctx: SceneContext; d: Desk; A: MoveAssets; tex: (u: string) => Texture; life: ReturnType<typeof cutLife>; home: ReturnType<typeof cutHome>; bits: ReturnType<typeof makeBodyKit>['sprite'] }
type Move = { draw: (q: Now) => void; beat?: (n: number) => void }

const shadow = (c: SceneContext, w: number) => new c.PIXI.Graphics().ellipse(0, 0, w, 12).fill({ color: 0x2c4a1c, alpha: 0.28 })
/** 나무 한 그루. 원점은 뿌리 */
function tree(K: Kit, crown: 'crownA' | 'crownB' | 'pine', s: number): Container {
  const box = new K.ctx.PIXI.Container(), stem = K.home('trunk', 0.5, 1), top = K.home(crown, 0.5, 1), k = crown === 'pine' ? 0.5 : 0.9
  stem.scale.y *= k; top.y = crown === 'pine' ? -84 : -300 * k + 116; box.addChild(stem, top); box.scale.set(s); return box
}
/** 멀리 선 나무들 */
function woods(K: Kit, at: readonly [number, 'crownA' | 'crownB' | 'pine', number][]) { for (const [x, c, s] of at) { const b = tree(K, c, s); b.position.set(x, GROUND - 48); K.d.world.addChild(b) } }
const puff = (K: Kit, x: number, n = 6, tint?: number) => { for (let i = 0; i < n; i++) { const b = K.bits('dust'); if (tint) b.tint = tint; b.scale.set(b.scale.x * (0.6 + 0.6 * K.d.rnd())); K.d.toss(b, x + (K.d.rnd() - 0.5) * 60, GROUND - 6, (K.d.rnd() - 0.5) * 260, -70 - 70 * K.d.rnd(), 160, 0.6) } }
/** 그림 밑의 흰 그림자까지 돌지 않게 동그랗게 오린다 */
const ballOf = (K: Kit): Container => { const { PIXI } = K.ctx, box = new PIXI.Container(), s = new PIXI.Sprite(K.tex(K.A.ball)), m = new PIXI.Graphics().circle(0, 0, 50).fill(0xffffff); s.anchor.set(0.5, 0.49); s.scale.set(116 / s.texture.width); s.mask = m; box.addChild(s, m); return box }
/** 옆으로 걷는 다리와 팔. a = 크기 */
function stride(P: Desk['pip'], phase: number, a: number, arms = true) {
  const s = Math.sin(phase), J = (n: string) => P.joint(n)
  J('leg-upper-l').rotation = 0.62 * s * a; J('leg-upper-r').rotation = -0.62 * s * a; J('leg-lower-l').rotation = 0.5 * Math.max(0, s) * a; J('leg-lower-r').rotation = 0.5 * Math.max(0, -s) * a
  if (arms) { P.front('arm-upper-l', true); P.front('arm-upper-r', true); J('arm-upper-l').rotation = -0.5 * s * a; J('arm-upper-r').rotation = 0.5 * s * a }
}

const MOVES: Readonly<Record<MoveWord, (K: Kit) => Move>> = {
  // 달리기(run)와 갈리게: 몸을 세우고 느긋하게, 바람 줄도 먼지도 없다
  walk: K => {
    const { d } = K, P = d.pip, own = shadow(K.ctx, 88), pass = (['crownA', 'pine', 'crownB', 'pine'] as const).map((c, i) => { const s = tree(K, c, 0.74); s.y = GROUND - 46; d.world.addChild(s); return { s, at: 900 + i * 560 } }); d.world.addChild(own, P.view); own.position.set(600, GROUND + 2)
    let way = 0, step = 0.9
    return { draw: q => { way += q.dt * 210 * q.go; step += q.dt * 6.2 * q.go; for (const p of pass) p.s.x = (((p.at - way + 500) % 2240) + 2240) % 2240 - 500; stride(P, step, q.go); P.view.position.set(600, GROUND - 9 * q.go * Math.abs(Math.cos(step))); P.view.rotation = 0.03 * q.go * Math.sin(step); P.joint('tail').rotation += 0.12 * Math.sin(step) * q.go } }
  },
  jump: K => {
    const { d } = K, P = d.pip, own = shadow(K.ctx, 92); woods(K, [[230, 'crownA', 0.74], [470, 'pine', 0.7]]); d.world.addChild(own, P.view)
    return {
      draw: q => { const dip = q.n ? clamp(q.k / 0.16) * (1 - clamp((q.k - 0.16) / 0.08)) + 0.7 * arc(clamp((q.k - 0.78) / 0.22)) : 0, up = q.n ? arc(clamp((q.k - 0.2) / 0.6)) : 0; P.view.position.set(930, GROUND - (90 + 34 * q.n) * up); P.view.scale.set(U * (1 + 0.07 * dip), U * (1 - 0.13 * dip)); own.position.set(930, GROUND + 2); own.scale.set(1 - 0.45 * up); own.alpha = 1 - 0.4 * up
        for (const [s, m] of [['l', 1], ['r', -1]] as const) { P.front(`arm-upper-${s}`, true); P.joint(`arm-upper-${s}`).rotation = m * (1.9 * up - 0.25 * dip); P.joint(`leg-upper-${s}`).rotation = m * 0.5 * up; P.joint(`leg-lower-${s}`).rotation = -m * 0.75 * up }
        P.act(!q.n ? null : q.k < 0.2 ? 'prepare' : q.k < 0.8 ? 'air' : q.k < 0.865 ? 'land' : q.k < 0.93 ? 'land-up' : q.k < 0.98 ? 'prepare' : 'front'); if (up > 0.2) P.mouth('mouthOpen') },
      beat: n => { puff(K, 930, 4 + n) },
    }
  },
  climb: K => { // 사다리를 한 칸씩 올라 나무 위로
    const { PIXI } = K.ctx, { d } = K, P = d.pip, X = 900, t = tree(K, 'crownA', 1.3), ladder = new PIXI.Container(), own = shadow(K.ctx, 100); t.position.set(X + 190, GROUND - 10); woods(K, [[220, 'pine', 0.8], [480, 'crownB', 0.66]])
    for (let i = 0; i < 8; i++) { const r = K.life('frameH'); r.scale.set(0.165, 0.42); r.y = -44 - i * 62; ladder.addChild(r) }
    for (const x of [-112, 112]) { const v = K.life('frameV', 0.5, 1); v.scale.set(0.5, 0.64); v.x = x; ladder.addChild(v) }
    ladder.position.set(X, GROUND + 8); own.position.set(X, GROUND + 8); P.view.scale.set(U * 0.78); d.world.addChild(t, own, ladder, P.view)
    return { draw: q => { const step = q.n ? q.n - 1 + EASE.inOut(clamp(q.k / 0.7)) : 0, a = q.n ? arc(clamp(q.k / 0.7)) : 0, odd = q.n % 2 === 1; P.view.scale.set(U * 0.78); P.view.position.set(X, GROUND - 14 - 74 * step - 20 * q.go); P.view.rotation = (odd ? 1 : -1) * 0.05 * a
      for (const s of ['l', 'r'] as const) { const lead = (s === 'l') === odd, x = s === 'l' ? 600 : 1330; P.front(`arm-upper-${s}`, true); P.reach(s, lerp(s === 'l' ? 714 : 1214, x, q.go), lerp(1345, 960 - (lead ? 190 * a : -40 * a), q.go), s === 'l' ? 1 : -1); P.joint(`leg-upper-${s}`).scale.y = 1 - (lead ? 0.42 * a : 0); P.joint(`leg-upper-${s}`).rotation = (s === 'l' ? 1 : -1) * 0.24 * q.go }
      if (q.go > 0.5) P.act(odd ? 'walk-a' : 'walk-b') /* 한 칸에 한 발씩 */; if (q.n === 3 && q.k > 0.7) P.mouth('mouthOpen') } }
  },
  push: K => { // 상자를 몸으로 민다: 밀 때만 상자가 간다
    const { d } = K, P = d.pip, crate = cutter<keyof typeof machineAtlas.frames>(K.ctx.PIXI, K.tex(K.A.machine), machineAtlas)('crate', 0.5, 1), own = shadow(K.ctx, 84), under = shadow(K.ctx, 150); woods(K, [[120, 'pine', 0.8], [1190, 'crownA', 0.74]]); crate.scale.set(crate.scale.x * 1.75); d.world.addChild(under, own, crate, P.view); let was = 0
    return { draw: q => { const push = q.n ? q.n - 1 + EASE.inOut(clamp(q.k / 0.8)) : 0, x = 310 + 128 * push, a = q.n ? arc(clamp(q.k / 0.8)) : 0, lean = q.go * (0.13 + 0.09 * a), moved = x - was; was = x
      stride(P, push * 6.3 + 0.8, 0.5 + 0.5 * a, false); P.view.position.set(x, GROUND); P.view.rotation = lean; own.position.set(x, GROUND + 3); crate.position.set(x + 226, GROUND + 2); under.position.set(x + 226, GROUND + 4); crate.rotation = d.still ? 0 : -0.012 * a * Math.sin(q.t * 30)
      for (const s of ['l', 'r'] as const) { P.front(`arm-upper-${s}`, true); P.reach(s, lerp(s === 'l' ? 714 : 1214, 1500, q.go), lerp(1345, s === 'l' ? 1230 : 1120, q.go), s === 'l' ? 1 : -1) }
      if (moved > 1.4 && d.rnd() < 0.3) puff(K, x + 120, 1); if (a > 0.4) P.mouth('mouthChew') } }
  },
  kick: K => {
    const { d } = K, P = d.pip, ball = ballOf(K), own = shadow(K.ctx, 84), under = shadow(K.ctx, 46); woods(K, [[180, 'crownA', 0.74], [1130, 'pine', 0.8]]); d.world.addChild(under, own, P.view, ball); const X = 470, B = 622, R = 52
    return {
      draw: q => { // 다리를 뒤로 뺐다 차면 공이 날아가고, 두 번은 굴러 돌아온다
        const back = q.n ? clamp(q.k / 0.16) * (1 - clamp((q.k - 0.16) / 0.1)) : 0, hit = q.n ? clamp((q.k - 0.16) / 0.1) * (1 - clamp((q.k - 0.42) / 0.2)) : 0, fly = q.n ? clamp((q.k - 0.22) / (q.n < 3 ? 0.4 : 0.6)) : 0, home = q.n && q.n < 3 ? EASE.inOut(clamp((q.k - 0.64) / 0.36)) : 0
        P.view.position.set(X, GROUND - 10 * hit); P.view.rotation = 0.1 * back - 0.16 * hit; own.position.set(X, GROUND + 3); P.joint('leg-upper-r').zIndex = 40; P.joint('leg-upper-r').rotation = 0.5 * back - 1.45 * hit; P.joint('leg-lower-r').rotation = 0.5 * back
        P.front('arm-upper-l', true); P.front('arm-upper-r', true); P.joint('arm-upper-l').rotation = 0.9 * (hit + back * 0.5); P.joint('arm-upper-r').rotation = -0.8 * hit
        const x = lerp(lerp(B, 1040, fly), B, home), y = GROUND - R - 250 * arc(fly) * (home > 0 ? 0 : 1); ball.position.set(x, y); ball.rotation = (x - B) / R; under.position.set(x, GROUND + 3); under.scale.set(1 - 0.5 * arc(fly) * (home > 0 ? 0 : 1)); if (hit > 0.2) P.mouth('mouthOpen') },
      beat: () => puff(K, B - 20, 4),
    }
  },
  catch: K => {
    const { d } = K, P = d.pip, ball = ballOf(K), own = shadow(K.ctx, 88); woods(K, [[170, 'pine', 0.8], [1120, 'crownA', 0.74]]); own.position.set(600, GROUND + 3); d.world.addChild(own, P.view, ball)
    return { draw: q => { // 처음은 오른쪽에서 날아오고, 다음부터는 위로 던졌다 받는다
      const held = [600, GROUND - 158] as const, near = q.n ? clamp(q.k / 0.55) : 0, got = q.n > 0 && near >= 1, open = q.n && !got ? 1 : 0, first = q.n <= 1
      const x = !q.n ? 1420 : first ? lerp(1420, held[0], near) : held[0], y = !q.n ? 200 : first ? lerp(240, held[1], near * near) - 110 * arc(near) : held[1] - 330 * arc(near)
      ball.position.set(x, y + (got ? 10 * arc(clamp((q.k - 0.55) / 0.2)) : 0)); ball.rotation = d.still ? 0 : got ? 0 : q.t * 5; P.view.position.set(600, GROUND + (got ? 8 * arc(clamp((q.k - 0.55) / 0.2)) : 0)); P.joint('head').rotation += first ? 0.06 * open : 0
      for (const s of ['l', 'r'] as const) { const m = s === 'l' ? -1 : 1, up = open * arc(clamp(near * 0.9 + 0.1)); P.front(`arm-upper-${s}`, true); P.reach(s, lerp(s === 'l' ? 714 : 1214, 963 + m * lerp(178, 330, up), q.go), lerp(1345, lerp(1190, 1010, up), q.go), m as 1 | -1) }
      if (q.n) P.mouth(got || !d.still ? 'mouthOpen' : 'mouthSmile') } }
  },
  swim: K => { // 물에 엎드려 팔을 번갈아 젓는다. 물은 배(boat)의 물과 같은 색이다
    const { PIXI } = K.ctx, { d } = K, P = d.pip, back = new PIXI.Graphics().rect(-1600, 520, 4500, 1700).fill(0x6fc3e6).rect(-1600, 520, 4500, 10).fill(0xffffff), front = new PIXI.Graphics(), marks = new PIXI.Graphics(); for (const [x, c, s] of [[180, 'pine', 0.5], [1090, 'crownA', 0.5]] as const) { const b = tree(K, c, s); b.position.set(x, 524); d.world.addChild(b) } d.world.addChild(back, marks, P.view, front); let way = 0
    return {
      draw: q => { way += q.dt * 170 * q.go; const st = d.still ? 0.8 : way / 34, bob = 8 * Math.sin(st), a = lerp(0.35, 1, q.go); P.view.position.set(440, 622 + bob); P.view.rotation = 1.18 + 0.03 * Math.sin(st); P.joint('head').rotation = -0.72; P.front('arm-upper-l', true); P.front('arm-upper-r', true)
        P.joint('arm-upper-l').rotation = 2.1 + 1.0 * Math.sin(st) * a; P.joint('arm-lower-l').rotation = 0.25; P.joint('arm-upper-r').rotation = -1.5 + 1.25 * Math.sin(st) * a; for (const [s, m] of [['l', 1], ['r', -1]] as const) P.joint(`leg-upper-${s}`).rotation = 0.3 * m * Math.sin(st * 2.2) * q.go
        P.mouth('mouthOpen'); front.clear().moveTo(-1600, 2200); for (let x = -1600; x <= 2900; x += 40) front.lineTo(x, 652 + 9 * Math.sin((x + way) / 62)); front.lineTo(2900, 2200).fill({ color: 0x58b4dd }); front.moveTo(-1600, 652); for (let x = -1600; x <= 2900; x += 40) front.lineTo(x, 652 + 9 * Math.sin((x + way) / 62)); front.stroke({ width: 9, color: 0xe9f8ff })
        marks.clear(); for (let i = 0; i < 7; i++) { const x = ((((i * 330 - way) % 2310) + 2310) % 2310) - 500; marks.roundRect(x, 556 + (i % 3) * 26, 96, 8, 4).fill({ color: 0xffffff, alpha: 0.6 }) } },
      beat: () => { for (let i = 0; i < 9; i++) { const b = K.bits('dust'); b.tint = 0xcfeeff; b.scale.set(b.scale.x * (0.7 + 0.7 * d.rnd())); d.toss(b, 820 + 60 * d.rnd(), 640, (d.rnd() - 0.4) * 300, -260 - 160 * d.rnd(), 900, 0.7) } },
    }
  },
  sing: K => {
    const { PIXI } = K.ctx, { d } = K, P = d.pip, own = shadow(K.ctx, 92), stool = K.life('stool', 0.5, 1), notes: { g: Container; at: number; x: number }[] = [], INK = [0xe5484d, 0xf5b400, 0x2f9e63, 0x3a7bd5]; woods(K, [[190, 'crownA', 0.74], [1110, 'pine', 0.8]]); stool.scale.set(stool.scale.x * 1.1, stool.scale.y * 0.5); stool.position.set(640, GROUND + 12); own.position.set(640, GROUND + 12); d.world.addChild(own, stool, P.view)
    const note = (i: number, at: number) => { const g = new PIXI.Graphics(); for (const [o, c] of [[6, 0xffffff], [0, INK[i % 4]]] as const) g.ellipse(0, 0, 19 + o, 15 + o).fill(c).roundRect(12 - o, -74 - o, 8 + 2 * o, 74 + o, 4).fill(c).poly([12, -76 - o, 44 + o, -54, 42 + o, -32 + o, 14, -52 + o]).fill(c); d.world.addChild(g); notes.push({ g, at, x: i % 2 ? 1 : -1 }) }
    return {
      draw: q => { const sway = d.still ? 0.4 : Math.sin(q.t * 3.6) * q.go, wide = d.still || Math.floor(q.t * 5) % 3 > 0; P.view.position.set(640, GROUND - 56); P.view.rotation = 0.05 * sway; P.joint('head').rotation += 0.07 * sway; for (const [s, m] of [['l', 1], ['r', -1]] as const) { P.front(`arm-upper-${s}`, true); P.joint(`arm-upper-${s}`).rotation = m * (0.95 + 0.18 * sway * m) * q.go; P.joint(`arm-lower-${s}`).rotation = m * 0.4 * q.go } if (q.n) { P.eyes(false); P.mouth(wide ? 'mouthOpen' : 'mouthChew') }
        for (const [i, o] of notes.entries()) { const k = d.still ? 0.5 : clamp((q.t - o.at) / 1.9); o.g.visible = k > 0 && k < 1; o.g.position.set(640 + o.x * (110 + 190 * k + (i % 3) * 26), 330 - 150 * k + 16 * Math.sin(k * 9 + i)); o.g.alpha = Math.min(1, (1 - k) * 4); o.g.scale.set(0.7 + 0.5 * k); o.g.rotation = 0.2 * Math.sin(k * 7 + i) } },
      beat: n => { for (let i = 0; i < 2; i++) note((n - 1) * 2 + i, d.clock() + i * 0.32) },
    }
  },
  cry: K => { // 슬픈 얼굴(sad)보다 한 걸음 더: 두 손이 눈가로 가고 들썩이며 눈물이 뚝뚝 떨어져 웅덩이가 된다
    const { d } = K, P = d.pip, W = cutter<keyof typeof weatherAtlas.frames>(K.ctx.PIXI, K.tex(K.A.weather), weatherAtlas), pool = W('puddle'), own = shadow(K.ctx, 92), face = feelFace(K.ctx.PIXI, P, 'sad'); woods(K, [[190, 'crownA', 0.74], [1110, 'pine', 0.8]]); own.position.set(640, GROUND + 3); pool.position.set(640, GROUND + 12); const size = pool.scale.x; d.world.addChild(own, pool, P.view)
    return {
      draw: q => { const sob = d.still ? 0 : q.go * Math.abs(Math.sin(q.t * 7)), wet = q.n ? (q.n - 1 + q.k) / 3 : 0; face(q.go > 0.3 ? 'on' : 'off', q.t); P.view.position.set(640, GROUND + 5 * sob); P.joint('head').rotation = 0.05 * Math.sin(q.t * 3.5) * q.go; P.joint('head').y += 34 * q.go + 9 * sob; pool.visible = wet > 0.02; pool.scale.set(size * 1.1 * Math.sqrt(wet), size * 1.1 * Math.sqrt(wet))
        for (const s of ['l', 'r'] as const) { const m = s === 'l' ? -1 : 1; P.front(`arm-upper-${s}`, true); P.reach(s, lerp(s === 'l' ? 714 : 1214, 966 + m * 262, q.go), lerp(1345, 905 + 22 * sob, q.go), m as 1 | -1) } },
      beat: () => { for (const m of [-1, 1]) for (let i = 0; i < 3; i++) { const t = W('drop'); t.scale.set(t.scale.x * (0.8 + 0.5 * d.rnd())); d.toss(t, 640 + m * (52 + 20 * d.rnd()), GROUND - 236 - 14 * i, m * (70 + 60 * d.rnd()), -110 - 60 * i, 900, 0.75) } },
    }
  },
  fall: K => { // 앱의 fall 그림과 같다: 나무에서 사과가 떨어진다
    const { d } = K, P = d.pip, X = 960, t = tree(K, 'crownA', 1.35), own = shadow(K.ctx, 88); t.position.set(X, GROUND - 14); woods(K, [[620, 'pine', 0.7]]); own.position.set(330, GROUND + 3); d.world.addChild(t, own, P.view)
    const apples = ([[-120, 350], [110, 366], [-10, 300]] as const).map(([x, y], i) => { const under = shadow(K.ctx, 34), s = K.life('apple0', 0.5, 0.55); s.scale.set(0.4 * s.scale.x * 1.15); under.position.set(X + x, GROUND + 26); d.world.addChild(under, s); return { s, under, x: X + x, y, to: GROUND - 6, i } })
    return {
      draw: q => { P.view.position.set(330, GROUND - 26 * (q.n ? arc(clamp((q.k - 0.4) / 0.3)) : 0)); P.joint('head').rotation += 0.09 * q.go; if (q.n && q.k > 0.36) { P.mouth('mouthOpen'); for (const [s, m] of [['l', 1], ['r', -1]] as const) { P.front(`arm-upper-${s}`, true); P.joint(`arm-upper-${s}`).rotation = m * 0.7 * clamp((q.k - 0.36) / 0.1) } }
        for (const a of apples) { const k = q.n > a.i + 1 ? 1 : q.n === a.i + 1 ? q.k : 0, drop = clamp(k / 0.42), hop = arc(clamp((k - 0.42) / 0.28)); a.s.position.set(a.x + (a.i % 2 ? 1 : -1) * 34 * clamp((k - 0.42) / 0.5), lerp(a.y, a.to, drop * drop) - 44 * hop); a.s.rotation = (k === 0 && !d.still ? 0.09 * Math.sin(q.t * (q.go > 0 ? 9 : 2) + a.i) : 0) + (a.i % 2 ? 1 : -1) * 0.5 * clamp((k - 0.42) / 0.5); a.under.visible = drop > 0.3; a.under.x = a.s.x; a.under.alpha = drop } },
    }
  },
  drink: K => {
    const { d } = K, P = d.pip, cup = cutter<keyof typeof mealAtlas.frames>(K.ctx.PIXI, K.tex(K.A.meal), mealAtlas)('juice', 0.5, 0.5), own = shadow(K.ctx, 100), k0 = cup.scale.x * (150 / 352) * mealAtlas.scale; woods(K, [[190, 'crownA', 0.74], [1110, 'pine', 0.8]]); own.position.set(640, GROUND + 3); d.world.addChild(own, P.view, cup)
    return { draw: q => { const near = q.n ? EASE.inOut(clamp(q.k / 0.26)) * (1 - EASE.inOut(clamp((q.k - 0.7) / 0.3))) : 0, gulp = near > 0.9 && !d.still ? Math.sin(q.t * 13) : 0, ax = lerp(966, 900, near), ay = lerp(1235, P.stage() === 1 ? 965 : 1035, near); P.view.position.set(640, GROUND); P.joint('head').rotation += 0.07 * near; for (const s of ['l', 'r'] as const) { P.front(`arm-upper-${s}`, true); P.reach(s, ax + (s === 'l' ? -96 : 96), ay + 60, s === 'l' ? -1 : 1) }
      const c = P.spot(ax, ay); cup.position.set(640 + c.x, GROUND + c.y); cup.scale.set(k0); cup.rotation = 0.62 * near + 0.02 * gulp; if (near > 0.8) { P.eyes(false); P.mouth('mouthSmile') } else if (q.n && q.k > 0.8) P.mouth('mouthOpen') } }
  },
}

export function buildMoveScene(ctx: SceneContext, io: ShellIO, input: { assets: MoveAssets; word: MoveWord }): Promise<ShellHandle> {
  const A = inked(input.assets), w = input.word
  return stageAct(ctx, io, { back: { kind: 'field', sky: A.sky, field: A.field }, pip: A.pip, sheet: A.life, height: H, plays: LIFE_SEQUENCES, more: [A.home, ...MOVE_PROPS[w].map(k => A[k])] }, (d, sheet, tex): Act => {
    const move = MOVES[w]({ ctx, d, A, tex, life: cutLife(ctx.PIXI, sheet), home: cutHome(ctx.PIXI, tex(A.home)), bits: makeBodyKit(ctx.PIXI, tex(A.pip)).sprite })
    let go = 0, n = 0, k = 0, last = 0
    return {
      draw() { const t = d.clock(), dt = d.still ? 0 : Math.min(0.05, Math.max(0, t - last)); last = t; d.breathe(0); move.draw({ go, n, k, t: d.still ? 0 : t, dt }) },
      perform(m, i, instant) {
        if (m === 'pip.start') d.over(instant, 0.4, v => { go = v }, EASE.inOut)
        else if (m === 'pip.beat') { n = i; if (!instant && !d.still) move.beat?.(i); d.over(instant, 0.95, v => { if (n === i) k = v }, EASE.linear) }
      },
    }
  })
}
