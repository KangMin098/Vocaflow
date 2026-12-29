// apps/web/src/components/kids/papercut/motion/body/body-scene.ts
// 몸 낱말 — 이름을 듣고 나면 돋보기가 핍의 그 자리로 가서 크게 비추고, 옆으로 비켜선 채 계속 그 자리를 비춘다. 그동안 핍은 그 자리로 할 수 있는 일을 한다.
// 돋보기 안은 사진이 아니라 똑같이 움직이는 핍을 하나 더 그린 것이다(같은 자세 함수를 두 번 부른다).
// 핍은 귀가 없어 ear 는 쥐가 한다. hair 는 핍도 동물 친구도 보여 줄 머리카락이 없어 만들지 않았다. 사람은 나오지 않는다.
import type { Container, Texture } from 'pixi.js'
import { fitStage } from '../castle/gate-scene'
import { SequencePlayer, type Sequence, type Step } from '../castle/sequence'
import { paced } from '../voice-window'
import { EASE, Tweens } from '../castle/tweens'
import { ambientScale, seeded, type Feature } from '../core'
import { artFoot } from '../machine/machine-scene'
import type { ShellHandle, ShellHooks, ShellIO } from '../MomentShell'
import type { SceneContext } from '../PixiStage'
import { PIP_AT, pipRig } from '../rig/pip-rig'
import sequences from './body-sequences.json'
import { BODY_RIG, makeBodyKit } from './parts'
import { animeNow } from '../world/anime'
import { grounded, groundPair, oneSheet } from '../world/ground'

export const BODY_WORDS = ['head', 'hand', 'eye', 'mouth', 'ear', 'foot', 'arm', 'leg'] as const
export type BodyWord = (typeof BODY_WORDS)[number]
/** 하늘과 들판은 날씨 무대의 그림을 같이 쓴다. butterfly = eye 에서 눈이 따라가는 것 */
export type BodyAssets = { atlas: string; sky: string; field: string; butterfly: string; /** foot 에서 디딜 때마다 남는 발자국 */ footprint?: string }
export const BODY_SEQUENCES = sequences as Record<keyof typeof sequences, Sequence>
const TAU = Math.PI * 2, GROUND = 640, HEIGHT = 450, U = BODY_RIG.height / HEIGHT
/** 돋보기 안쪽 반지름과 비켜선 자리 */
export const LENS_R = 160
export const DOCK = { x: 890, y: 350 }

const clamp = (k: number) => Math.min(1, Math.max(0, k)), lerp = (a: number, b: number, k: number) => a + (b - a) * k, wave = (k: number, n: number) => Math.sin(k * n * 2 * Math.PI)
/** 들어갔다 나옴: a 에서 올라 b 에서 다 오르고 c 부터 내려 d 에서 끝 */
export const hill = (k: number, a: number, b: number, c: number, d: number) => EASE.inOut(clamp((k - a) / (b - a))) * (1 - EASE.inOut(clamp((k - c) / (d - c))))
type P = { x: number; y: number }
/** 한 벌의 배우. act 는 자세만 주고, look 은 돋보기가 볼 곳을 답한다 */
type Actor = { act: (k: number, now: number) => void; look: () => P }

export async function buildBodyScene(ctx: SceneContext, io: ShellIO, input: { assets: BodyAssets; word: BodyWord; mouse?: string }): Promise<ShellHandle> {
  const { PIXI, root, size, reduced } = ctx
  const A = grounded(input.assets), word = input.word, urls = [A.atlas, A.sky, A.field, ...(word === 'eye' || word === 'head' ? [A.butterfly] : []), ...(word === 'foot' && A.footprint ? [A.footprint] : []), ...(word === 'ear' && input.mouse ? [input.mouse] : [])]
  await PIXI.Assets.load(urls)
  const tex = (u: string) => PIXI.Assets.get<Texture>(u), tw = new Tweens(reduced), rnd = seeded(29), kit = makeBodyKit(PIXI, tex(A.atlas))
  const { sky, field } = groundPair(PIXI, tex(A.sky), tex(A.field))
  const world = new PIXI.Container(), stage = new PIXI.Container(), fx = new PIXI.Container()
  root.addChild(sky, field, world); const flat = oneSheet(ctx, [sky, field]); world.addChild(stage, fx)
  const px = word === 'ear' ? 262 : 404, posed = animeNow()

  /** 배우 한 벌을 to 안에 세운다. 무대에 하나, 돋보기 안에 하나 */
  const cast = (to: Container): Actor => {
    const shade = new PIXI.Graphics().ellipse(0, 0, 92, 12).fill({ color: 0x2c4a1c, alpha: 0.28 }); shade.position.set(px, GROUND); if (to === stage) to.addChild(shade)
    const pip = pipRig(PIXI, BODY_RIG, kit.sprite, HEIGHT); pip.view.position.set(px, GROUND); to.addChild(pip.view)
    /** 조립 판 좌표에 붙는 소품(손에 쥔 것) */
    const held = (name: string, ax = 0.5, ay = 0.5) => { const s = kit.sprite(name, ax, ay); s.scale.set(s.scale.x * U); pip.view.addChild(s); return { s, put: (x: number, y: number, r = 0) => { s.position.set(x - PIP_AT.middle, y - BODY_RIG.ground); s.rotation = r } } }
    const loose = (name: string) => { const s = kit.sprite(name); to.addChild(s); return s }
    const base = (now: number) => { pip.reset(); const b = reduced ? 0 : Math.sin(now * 2.4); pip.joint('head').rotation = 0.018 * b; pip.joint('tail').rotation = 0.05 * b; for (const [i, g] of ['gill-l1', 'gill-l2', 'gill-l3'].entries()) pip.joint(g).rotation = 0.05 * Math.sin(now * 2.4 + i); for (const [i, g] of ['gill-r1', 'gill-r2', 'gill-r3'].entries()) pip.joint(g).rotation = -0.05 * Math.sin(now * 2.4 + i) }
    const see = (joint: string, x: number, y: number) => () => pip.at(to, joint, x, y)
    const plays: Record<BodyWord, () => Actor> = {
      head: () => { // 나비가 날아와 머리 꼭대기에 앉는다. 핍은 위를 올려다보며 나비가 떨어지지 않게 머리를 살살 갸웃한다. 모자를 벗은 머리다(앱의 head 그림과 같다)
        const fly = new PIXI.Sprite(tex(A.butterfly)); fly.anchor.set(0.5, 0.82); const u = 104 / fly.texture.width; fly.scale.set(u); to.addChild(fly)
        return { act: (k, now) => {
          base(now); pip.bare(true); const land = clamp(k / 0.42), sat = clamp((k - 0.4) / 0.12), tilt = sat * Math.sin(clamp((k - 0.5) / 0.5) * TAU * 1.5) * (k < 1 || !reduced ? 1 : 0), h = pip.joint('head')
          h.rotation += 0.17 * tilt; h.y += 16 * hill(k, 0.4, 0.46, 0.48, 0.6); pip.eyes(true, 6 * tilt, -13 * clamp(k / 0.2), 1.06); if (sat > 0.5) pip.mouth('mouthOpen')
          const top = pip.at(to, 'head', 966, 566), e = EASE.inOut(land), flap = sat < 1 ? Math.cos(now * 19) : Math.cos(now * 3.4)
          fly.visible = k > 0; fly.position.set(lerp(px + 330, top.x, e), lerp(GROUND - HEIGHT - 150, top.y, e) - 70 * Math.sin(land * Math.PI) + (1 - sat) * 9 * Math.sin(now * 8)); fly.rotation = 0.17 * tilt - 0.2 * (1 - e); fly.scale.x = u * (sat < 1 ? 0.7 + 0.3 * flap : 0.82 + 0.18 * flap)
        }, look: see('head', 966, 622) }
      },
      hand: () => ({ // 손을 펴 흔든다. 얼굴도 분홍이라 손은 얼굴 옆 빈 하늘에 둔다
        act: (k, now) => { base(now); const up = EASE.inOut(clamp(k / 0.2)); pip.openHand('r', true); pip.openHand('l', true); pip.front('arm-upper-l', true); pip.joint('arm-upper-l').rotation = 1.05 * up; pip.joint('arm-lower-l').rotation = up * (0.55 + 0.42 * wave(clamp((k - 0.18) / 0.72), 4)); pip.joint('head').rotation += 0.09 * up; if (up > 0.5) pip.mouth('mouthOpen') },
        look: see('arm-lower-l', PIP_AT.hand.l[0] - 10, PIP_AT.hand.l[1] + 50),
      }),
      eye: () => { // 나비를 눈으로 좇다가 깜박인다
        const fly = to === stage ? new PIXI.Sprite(tex(A.butterfly)) : null
        if (fly) { fly.anchor.set(0.5); fly.scale.set(130 / fly.texture.width); to.addChild(fly) }
        // 가까이 봐야 보이는 눈빛은 돋보기 안에만 있다
        if (to !== stage) for (const [ex, ey, er] of [[-150, -22, 9], [-124, 14, 4]] as const) { const g = new PIXI.Graphics().circle(PIP_AT.eyes[0] - 966 + ex + 6, PIP_AT.eyes[1] - 1024 + ey, er).fill(0xfff6e2); pip.joint('eyes-open').addChild(g); g.zIndex = 5 }
        return { act: (k, now) => { base(now); const a = k * 2 * Math.PI, x = -Math.cos(a), y = Math.sin(2 * a) * 0.5; const on = clamp(k / 0.08) * (1 - clamp((k - 0.9) / 0.1)); pip.eyes(true, 30 * x * on, (18 * y - 8) * on, 1 + 0.12 * clamp(k / 0.1)); const shut = Math.max(hill(k, 0.42, 0.46, 0.47, 0.51), hill(k, 0.84, 0.88, 0.89, 0.93)); /* 감은 눈 그림(아래로 굽은 줄)은 크게 보면 웃는 입 같아서, 눈을 납작하게 눌러 깜박인다 */ const e = pip.joint('eyes-open'), dy = PIP_AT.eyes[1] - 1024; e.y += dy * e.scale.y * 0.88 * shut; e.scale.y *= 1 - 0.88 * shut; if (fly) { fly.visible = k > 0; fly.position.set(px + 250 * x, GROUND - 400 + 90 * y - 20 * k); fly.scale.x = (130 / fly.texture.width) * (0.72 + 0.28 * Math.cos(now * 16)) } }, look: see('head', PIP_AT.eyes[0] - 148, PIP_AT.eyes[1] - 8) }
      },
      mouth: () => { // 과자를 한 입 베어 먹는다
        const whole = held('cookie'), bit = held('cookieBit'); for (const c of [whole, bit]) c.s.scale.set(c.s.scale.x * 0.8)
        return { act: (k, now) => {
          base(now); pip.front('arm-upper-l', true)
          const near = hill(k, 0.02, 0.26, 0.46, 0.62), x = lerp(640, 812, near), y = lerp(1180, 925, near); pip.reach('l', x - 30, y + 40, -1)
          whole.put(x, y - 40, -0.2 * near); bit.put(x, y - 40, -0.2 * near); whole.s.visible = k < 0.4; bit.s.visible = !whole.s.visible
          pip.mouth(k < 0.06 ? 'mouthSmile' : k < 0.4 ? 'mouthOpen' : k < 0.84 && Math.floor(k * 22) % 2 ? 'mouthSmile' : k < 0.84 ? 'mouthChew' : 'mouthOpen')
        }, look: see('head', PIP_AT.mouth[0], PIP_AT.mouth[1] + 16) }
      },
      ear: () => { // 핍이 종을 흔들면 쥐의 귀가 쫑긋한다
        const t = input.mouse ? tex(input.mouse) : PIXI.Texture.EMPTY, H = 270, u = H / Math.max(1, t.height), foot = artFoot(t), who = new PIXI.Container(), mx = 548
        const floor = new PIXI.Graphics().ellipse(0, 0, 86, 11).fill({ color: 0x2c4a1c, alpha: 0.28 }); floor.position.set(mx, GROUND); if (to === stage) to.addChild(floor)
        const b = new PIXI.Sprite(t); b.anchor.set(0.5, foot); who.addChild(b); who.position.set(mx, GROUND); who.scale.set(u); to.addChild(who)
        // 귀는 같은 그림에서 둥글게 오려 그 자리에 겹쳐 얹는다. 커질 때 얼굴 쪽 뿌리가 축이다
        const ears = ([[0.205, 0.215, 0.31, 0.33], [0.735, 0.215, 0.63, 0.33]] as const).map(([cx, cy, ox, oy]) => { const c = new PIXI.Container(), s = new PIXI.Sprite(t), m = new PIXI.Graphics().circle((cx - ox) * t.width, (cy - oy) * t.height, 0.178 * t.width).fill(0xffffff); s.position.set(-ox * t.width, -oy * t.height); s.mask = m; c.addChild(s, m); c.position.set((ox - 0.5) * t.width, (oy - foot) * t.height); who.addChild(c); return c })
        const bell = held('bell', 0.5, 0.05), rings = [0, 1, 2].map(() => loose('ringing'))
        return { act: (k, now) => {
          base(now); pip.front('arm-upper-l', true)
          const up = EASE.inOut(clamp(k / 0.16)), sw = up * wave(clamp((k - 0.14) / 0.76), 5), x = lerp(690, 560, up) + 26 * sw, y = lerp(1340, 1190, up); pip.reach('l', x, y, -1); bell.put(x - 6, y - 20, -0.42 * sw)
          const on = hill(k, 0.18, 0.3, 0.92, 1.4); ears.forEach((e, i) => { e.scale.set(1 + 0.24 * on + 0.05 * on * Math.sin(now * 22)); e.rotation = (i ? 1 : -1) * 0.1 * on })
          rings.forEach((r, i) => { const j = (k * 4 + i / 3) % 1, on2 = k > 0.18 && k < 0.92; r.visible = on2; r.position.set(px - 142 - 60 * j, GROUND - 130); r.alpha = 0.9 * (1 - j); const z = (0.6 + j) / 1.7; r.scale.set(-z, z) })
        }, look: () => to.toLocal({ x: 0.235 * t.width, y: (0.215 - foot) * t.height }, who) }
      },
      foot: () => ({ // 발을 들었다 쿵쿵 세 번 구른다
        act: (k, now) => { base(now); if (posed) { const m = clamp(k / 0.78), u = Math.max(0, -Math.cos(m * 3 * 2 * Math.PI) * 0.5 + 0.5) * (m < 1 ? 1 : 0); pip.view.y = GROUND - 30 * u; if (k > 0.1) pip.mouth('mouthOpen'); return } /* 자세 그림은 발만 들 수 없다: 온몸으로 쿵쿵 구른다 */ const n = clamp(k / 0.78), up = Math.max(0, Math.sin(n * 3 * 2 * Math.PI - Math.PI / 2) * 0.5 + 0.5) * (n < 1 ? 1 : 0), end = EASE.inOut(clamp((k - 0.8) / 0.12)), l = Math.max(up, end * 0.8); pip.joint('leg-upper-l').rotation = 0.42 * l; pip.joint('leg-upper-l').y -= 60 * l; pip.joint('leg-lower-l').rotation = 0.12 * l + 0.22 * end * wave(clamp((k - 0.86) / 0.14), 1); pip.joint('body').rotation = 0.03 * l; pip.reach('l', lerp(714, 640, l), lerp(1346, 1270, l)); pip.reach('r', lerp(1214, 1300, l), lerp(1344, 1260, l)); if (k > 0.1) pip.mouth('mouthOpen') },
        look: see('leg-lower-l', PIP_AT.foot.l[0] - 22, PIP_AT.foot.l[1] - 2),
      }),
      arm: () => ({ // 두 팔을 날개처럼 벌려 올렸다 내렸다 한다
        act: (k, now) => { base(now); const up = EASE.inOut(clamp(k / 0.18)), n = clamp((k - 0.18) / 0.74), a = up * (1.0 + 0.36 * Math.cos(n * 3 * 2 * Math.PI)); for (const [s, d] of [['l', 1], ['r', -1]] as const) { pip.front(`arm-upper-${s}`, true); pip.joint(`arm-upper-${s}`).rotation = d * a; pip.joint(`arm-lower-${s}`).rotation = d * 0.16 * up * Math.cos(n * 3 * 2 * Math.PI - 0.8) } if (up > 0.5) pip.mouth('mouthOpen') },
        look: see('arm-upper-l', 728, 1215),
      }),
      leg: () => ({ // 다리를 번갈아 옆으로 뻗는다
        act: (k, now) => { base(now); if (posed) { const a = k > 0.04 && k < 0.92 ? Math.floor(k * 6) % 2 : -1; pip.act(a === 0 ? 'walk-a' : a === 1 ? 'walk-b' : null); if (a >= 0) pip.mouth('mouthOpen'); return } const l = Math.max(hill(k, 0.0, 0.14, 0.2, 0.32), hill(k, 0.62, 0.78, 2, 3)), r = hill(k, 0.32, 0.46, 0.5, 0.62); pip.joint('leg-upper-l').rotation = 0.95 * l; pip.joint('leg-lower-l').rotation = 0.12 * l + (k > 0.8 && k < 1 ? 0.35 * wave((k - 0.8) / 0.2, 1) : 0); pip.joint('leg-upper-r').rotation = -0.95 * r; pip.joint('leg-lower-r').rotation = -0.12 * r; pip.reach('l', lerp(714, 560, l), lerp(1346, 1150, l)); pip.reach('r', lerp(1214, 1370, r || l * 0.7), lerp(1344, 1150, r || l * 0.7)); if (l || r) pip.mouth('mouthOpen') },
        look: see('leg-lower-l', 830, 1620),
      }),
    }
    return plays[word]()
  }
  const ZOOM: Record<BodyWord, number> = { head: 1.24, hand: 2.6, eye: 5.4, mouth: 4.6, ear: 1.9, foot: 3.7, arm: 2, leg: 1.8 }

  // ── 돋보기 ──
  const lens = new PIXI.Container(), glass = new PIXI.Container(), inside = new PIXI.Container(), hole = new PIXI.Graphics().circle(0, 0, LENS_R + 6).fill(0xffffff), paper = new PIXI.Graphics().circle(0, 0, LENS_R + 6).fill(0xfff3d8), rim = kit.sprite('lens'), grip = kit.sprite('grip', 0.5, 0)
  grip.position.set(LENS_R * 0.84, LENS_R * 0.84); grip.rotation = -Math.PI / 4; glass.addChild(paper, inside); glass.mask = hole; lens.addChild(grip, glass, hole, rim); lens.visible = false; world.addChild(lens)
  const onStage = cast(stage), inLens = cast(inside), z = ZOOM[word]; inside.scale.set(z)
  let k = 0, come = 0, dock = 0, eye: P | null = null, clock = 0
  const off = new Set<Feature>()
  const draw = (dt: number) => {
    onStage.act(k, clock); inLens.act(k, clock)
    // 손을 흔들 때 돋보기 안이 따라 흔들리지 않게 천천히 따라 본다
    const at = inLens.look(), f = !eye || dt === 0 ? 1 : 1 - Math.exp(-dt * ((word === 'hand' || word === 'arm') && k > 0.3 ? 3 : 14)); eye = eye ? { x: lerp(eye.x, at.x, f), y: lerp(eye.y, at.y, f) } : at
    inside.position.set(-eye.x * z, -eye.y * z)
    if (lens.visible) { const p = onStage.look(), s = 0.62; const x = lerp(lerp(1500, p.x, come), DOCK.x + (word === 'ear' ? 40 : 0), dock), y = lerp(lerp(620, p.y, come), DOCK.y, dock) - 60 * Math.sin(Math.PI * dock); lens.position.set(x, y); lens.scale.set(lerp(s, 1, dock)); lens.rotation = reduced ? 0 : 0.02 * Math.sin(clock * 1.7) * dock }
  }

  const bits: { s: Container; vx: number; vy: number; life: number }[] = []
  const burst = (art: string, x: number, y: number, n: number) => { if (reduced || off.has('particles')) return; for (let i = 0; i < n; i++) { const s = kit.sprite(art); s.position.set(x + (rnd() - 0.5) * 30, y); s.scale.set(s.scale.x * (0.6 + rnd() * 0.6)); fx.addChild(s); bits.push({ s, vx: (rnd() - 0.5) * 220, vy: -90 - rnd() * 120, life: 0 }) } }
  // 발자국: 디딘 자리에서부터 하나씩 찍힌다 — 발이 남기는 것
  const print = (i: number) => { if (!A.footprint) return; const s = new PIXI.Sprite(tex(A.footprint)); s.anchor.set(0.5); const u = 92 / s.texture.width; s.position.set(px - 62 + i * 128, GROUND + 40 + (i % 2) * 34); s.rotation = 0.5; stage.addChildAt(s, 0); if (reduced) s.scale.set(u); else { s.scale.set(0); void tw.run(0.32, v => s.scale.set(u * v), EASE.back) } }
  const marks = new Set<string>(), once = (id: string, at: number, f: () => void) => { if (k >= at && !marks.has(id)) { marks.add(id); f() } }
  const perform = (s: Step, instant: boolean, hooks: ShellHooks) => {
    if (!instant && s.sound) hooks.sound(s.sound)
    const run = (dur: number, on: (v: number) => void, ease: (t: number) => number) => { if (instant) on(1); else { on(ease(0)); void tw.run(dur, on, ease) } }
    switch (`${s.part}.${s.move}`) {
      case 'line.say': if (!instant) hooks.say(); break
      case 'lens.come': lens.visible = true; run(0.55, v => { come = v }, EASE.out); break
      case 'lens.dock': run(0.5, v => { dock = v }, EASE.inOut); break
      case 'body.act': run(1.9, v => { k = v; if (word === 'mouth') once('bite', 0.4, () => burst('crumb', px, GROUND - 215, 7)); if (word === 'foot') for (const [i, at] of [0.26, 0.52, 0.78].entries()) once(`stomp${i}`, at, () => { hooks.sound('drop'); burst('dust', px - 60, GROUND - 6, 7); print(i) }) }, EASE.linear); break
    }
  }
  const relayout = (w: number, h: number) => {
    const fit = fitStage(w, h)
    world.position.set(fit.x, fit.y); world.scale.set(fit.scale)
    let q = Math.max(w / 1500, h / 900, fit.scale * 1.05), y = fit.y + 548 * fit.scale
    if (y - 558 * q > 0) y = 558 * q
    if (y + 342 * q < h) q = Math.max(q, (h - y) / 342)
    for (const s of [sky, field]) { s.scale.set(q); s.position.set(w / 2, y) } flat.print(w, h)
    io.onFit(fit)
  }
  const s0 = size(); relayout(s0.w, s0.h); draw(0)
  let player: SequencePlayer | null = null
  return {
    urls, used: kit.used, ambient: reduced ? [] : ['breath'], probe: () => ({ ambientScale: ambientScale(io.listening(), reduced), particles: bits.length }),
    shed(f) { off.add(f) }, resize: relayout, destroy() { flat.clear(); tw.clear(); player = null },
    tick(dt) {
      clock += dt; tw.advance(dt); player?.advance(dt); draw(dt)
      for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.life += dt; if (b.life > 0.7) { b.s.destroy(); bits.splice(i, 1); continue } b.vy += 520 * dt; b.s.x += b.vx * dt; b.s.y += b.vy * dt; b.s.alpha = 1 - (b.life / 0.7) ** 2 }
    },
    play(name, hooks) { return new Promise<void>(res => { const q = BODY_SEQUENCES[name as keyof typeof sequences]; if (!q) { res(); return } player = new SequencePlayer(paced(q, io.voice?.()), (s, i) => perform(s, i, hooks), () => { player = null; res() }) }) },
    skip() { if (player) { tw.finish(); player.skip() } },
  }
}
