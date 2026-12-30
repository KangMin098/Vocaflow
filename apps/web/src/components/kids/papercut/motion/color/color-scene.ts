// apps/web/src/components/kids/papercut/motion/color/color-scene.ts
// 색 낱말 — 이름을 듣고 나면 핍이 큰 붓을 휘두르고, 물감 물결이 지나간 자리의 흰 컵 · 자동차 · 풍선이 모두 그 색이 된다. 물건은 셋 다 다르고 같은 것은 색뿐이다.
import { inked } from '../world/ground'
import type { Container, Graphics, Sprite, Texture } from 'pixi.js'
import { BODY_RIG, makeBodyKit } from '../body/parts'
import { fitStage } from '../castle/gate-scene'
import { SequencePlayer, type Sequence, type Step } from '../castle/sequence'
import { paced } from '../voice-window'
import { EASE, Tweens } from '../castle/tweens'
import { ambientScale, seeded, type Feature } from '../core'
import type { ShellHandle, ShellHooks, ShellIO } from '../MomentShell'
import type { SceneContext } from '../PixiStage'
import { PIP_AT, pipRig } from '../rig/pip-rig'
import sequences from './color-sequences.json'
import { COLOR_ATLAS, COLORS, THINGS, edge, type ColorArt, type ColorWord } from './parts'

export type ColorAssets = { atlas: string; bg: string; pip: string }
export const COLOR_SEQUENCES = sequences as Record<keyof typeof sequences, Sequence>
const GROUND = 640, HEIGHT = 400, U = BODY_RIG.height / HEIGHT, FROM = 330, TO = 1240

export async function buildColorScene(ctx: SceneContext, io: ShellIO, input: { assets: ColorAssets; word: ColorWord }): Promise<ShellHandle> {
  const { PIXI, root, size, reduced } = ctx
  const A = inked(input.assets), urls = [A.atlas, A.bg, A.pip], hue = COLORS[input.word]
  await PIXI.Assets.load(urls)
  const tex = (u: string) => PIXI.Assets.get<Texture>(u), tw = new Tweens(reduced), rnd = seeded(53), body = makeBodyKit(PIXI, tex(A.pip)), used = new Set<string>()
  const sprite = (name: ColorArt, ax = 0.5, ay = 0.5): Sprite => { used.add(name); const f = COLOR_ATLAS.frames[name], pad = f.pad * COLOR_ATLAS.scale, s = new PIXI.Sprite(new PIXI.Texture({ source: tex(A.atlas).source, frame: new PIXI.Rectangle(f.x, f.y, f.w, f.h) })); s.anchor.set((pad + (f.w - 2 * pad) * ax) / f.w, (pad + (f.h - 2 * pad) * ay) / f.h); s.scale.set(1 / COLOR_ATLAS.scale); return s }
  const bg = new PIXI.Sprite(tex(A.bg)); bg.anchor.set(0.5, 0.62)
  const world = new PIXI.Container(), back = new PIXI.Container(), things = new PIXI.Container(), front = new PIXI.Container(), fx = new PIXI.Container()
  root.addChild(bg, world); world.addChild(back, things, front, fx)

  // ── 칠할 셋: 흰 것 아래 한 벌, 색 입은 것 위에 한 벌(물결이 지난 데까지만 보인다) ──
  const items = THINGS.map(t => {
    const box = new PIXI.Container(), f = COLOR_ATLAS.frames[t.art], tall = f.h / COLOR_ATLAS.scale - 2 * f.pad, k = t.h / tall
    const float = t.art === 'balloon' ? 96 : 0, white = sprite(t.art, 0.5, 1), painted = sprite(t.art, 0.5, 1), trim = sprite(`${t.art}Trim`, 0.5, 1); painted.tint = hue
    if (t.art === 'balloon') { trim.alpha = 0.5; box.addChild(new PIXI.Graphics().moveTo(0, -4).bezierCurveTo(26, 40, -22, 70, 6, float + 4).stroke({ width: 4 / k, color: 0x8a8490 })) }
    const over = new PIXI.Container(); over.addChild(painted); box.addChild(white, over, trim); box.scale.set(k); box.position.set(t.x, GROUND - float * k)
    // 얇은 잿빛 테 그늘: 흰 물건이 밝은 벽에서도 보이게
    white.tint = 0xf2f0f4; back.addChild(new PIXI.Graphics().ellipse(t.x, GROUND + 2, t.art === 'balloon' ? 34 : 104, 11).fill({ color: 0x463f52, alpha: 0.24 })); things.addChild(box)
    return { box, over, y: box.y, x: t.x, h: t.h + float * k }
  })
  // 물결은 하나인데 물건마다 제 자리 좌표로 가린다
  const cuts = items.map(it => { const g = new PIXI.Graphics(); it.box.addChild(g); it.over.mask = g; return g })
  const band = new PIXI.Graphics(); fx.addChild(band)

  // ── 핍과 붓 ──
  const pip = pipRig(PIXI, BODY_RIG, body.sprite, HEIGHT), feet = { x: 214, y: GROUND }; pip.view.position.set(feet.x, feet.y); front.addChild(pip.view)
  const shade = new PIXI.Graphics().ellipse(feet.x, GROUND, 82, 11).fill({ color: 0x463f52, alpha: 0.28 }); back.addChild(shade)
  const brush = new PIXI.Container(), stick = sprite('brush', 0.5, 0.75), hair = sprite('tip', 0.5, 0.06), wet = sprite('tip', 0.5, 0.06); hair.y = wet.y = 230 * 0.25 - 4; wet.tint = hue; brush.addChild(hair, wet, stick); brush.scale.set(U * 0.86); pip.view.addChildAt(brush, 0) // 핍 뒤에 두어 얼굴을 가리지 않는다
  let clock = 0, raise = 0, swing = 0, sweep = -1, joy = 0
  const pose = () => {
    pip.reset(); const b = reduced ? 0 : Math.sin(clock * 2.4), go = swing * (1 - joy) // 다 칠하면 붓을 다시 치켜든다(컵을 가리지 않게)
    pip.act(joy > .4 ? 'joy' : go > .1 ? 'point' : 'think')
    pip.joint('head').rotation = 0.018 * b + 0.05 * go; pip.joint('tail').rotation = 0.05 * b
    // 붓은 오른손에. 들어 올렸다가(뒤로) 앞으로 크게 휘두른다
    const hx = 1360 + 60 * go, hy = 1250 - 200 * raise + 130 * go; pip.front('arm-upper-r', true); pip.reach('r', hx, hy, 1)
    const at = pip.at(pip.view, 'arm-lower-r', PIP_AT.hand.r[0], PIP_AT.hand.r[1]); brush.position.set(at.x, at.y); brush.rotation = -0.35 - 1.72 * raise * (1 - go) - 0.6 * go
    if (joy > 0) { pip.front('arm-upper-l', true); pip.joint('arm-upper-l').rotation = 1.35 * joy; pip.joint('arm-lower-l').rotation = 0.3 * joy * (reduced ? 1 : Math.sin(clock * 9)); pip.mouth('mouthOpen') }
  }
  /** 물결이 지난 데까지 색을 연다 */
  const wash = (g: Graphics, x: number, x0: number, y0: number, y1: number, phase: number, dx: number, dy: number, k: number) => { const pts: number[] = [(x0 - dx) / k, (y0 - dy) / k]; for (let y = y0; y <= y1; y += 14) pts.push((x + edge(y, phase) - dx) / k, (y - dy) / k); pts.push((x0 - dx) / k, (y1 - dy) / k); g.clear().poly(pts).fill(0xffffff) }
  const draw = () => {
    pose(); const x = sweep < 0 ? FROM - 200 : FROM - 80 + (TO - FROM + 200) * sweep, phase = clock * 7
    items.forEach((it, i) => wash(cuts[i], x, FROM - 300, 180, 720, phase, it.x, it.box.y, it.box.scale.y))
    band.clear()
    if (sweep > 0 && sweep < 1) { // 젖은 물감의 앞 물결 — 둥근 덩이를 겹친다(뾰족하면 불꽃이나 덩굴로 보인다)
      const fat = Math.min(1, Math.min(sweep, 1 - sweep) * 7)
      for (let i = 0, y = 330; y <= GROUND - 10; i++, y += 40) band.circle(x - 30 + 0.8 * edge(y, phase), y, (30 + 10 * Math.sin(i * 2.3)) * fat + 4)
      band.fill(hue)
    }
    wet.alpha = 0.25 + 0.75 * raise
  }

  const off = new Set<Feature>(), bits: { s: Container; vx: number; vy: number; spin: number; life: number }[] = []
  const drip = (x: number, y: number, n: number, up: number) => { if (reduced) return; if (off.has('particles')) n = Math.ceil(n / 2); for (let i = 0; i < n; i++) { const s = new PIXI.Graphics().circle(0, 0, 6 + rnd() * 12).fill(hue); s.position.set(x + (rnd() - 0.5) * 40, y + (rnd() - 0.5) * 60); fx.addChild(s); bits.push({ s, vx: 120 + rnd() * 320, vy: -up * (0.4 + rnd() * 0.8), spin: (rnd() - 0.5) * 6, life: 0 }) } }
  const over = (instant: boolean, dur: number, on: (k: number) => void, ease: (t: number) => number) => { if (instant) on(1); else { on(ease(0)); void tw.run(dur, on, ease) } }
  const perform = (s: Step, instant: boolean, hooks: ShellHooks) => {
    if (!instant && s.sound) hooks.sound(s.sound)
    switch (`${s.part}.${s.move}`) {
      case 'line.say': if (!instant) hooks.say(); break
      case 'brush.raise': over(instant, 0.34, k => { raise = k }, EASE.out); break
      case 'paint.sweep': { over(instant, 0.26, k => { swing = k }, EASE.in); let last = -1; over(instant, 1.15, k => { sweep = k; const n = Math.floor(k * 9); if (!instant && n !== last) { last = n; drip(FROM - 80 + (TO - FROM + 200) * k, 420, 2, 260) } }, EASE.inOut); break }
      case 'things.hop': if (!instant) items.forEach((it, i) => void tw.run(0.42, k => { it.box.y = it.y - 52 * Math.sin(Math.PI * k) }, EASE.linear, i * 0.11)); break
      case 'pip.cheer': over(instant, 0.2, k => { joy = k }, EASE.out); if (!instant) void tw.run(0.45, k => { pip.view.y = feet.y - 40 * Math.sin(Math.PI * k) }, EASE.linear); break
    }
  }
  const relayout = (w: number, h: number) => {
    const fit = fitStage(w, h)
    world.position.set(fit.x, fit.y); world.scale.set(fit.scale)
    let z = Math.max(w / 1500, h / 900, fit.scale * 1.05), y = fit.y + 600 * fit.scale
    if (y - 558 * z > 0) y = 558 * z
    if (y + 342 * z < h) z = Math.max(z, (h - y) / 342)
    bg.scale.set(z); bg.position.set(w / 2, y); io.onFit(fit)
  }
  const s0 = size(); relayout(s0.w, s0.h); draw()
  let player: SequencePlayer | null = null
  return {
    urls, used: () => [...used], ambient: reduced ? [] : ['breath'], probe: () => ({ ambientScale: ambientScale(io.listening(), reduced), particles: bits.length }),
    shed(f) { off.add(f) }, resize: relayout, destroy() { tw.clear(); player = null },
    tick(dt) {
      clock += dt; tw.advance(dt); player?.advance(dt); draw(); shade.alpha = Math.max(0.3, 1 - (feet.y - pip.view.y) / 160)
      for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.life += dt; if (b.life > 0.8) { b.s.destroy(); bits.splice(i, 1); continue } b.vy += 760 * dt; b.s.x += b.vx * dt; b.s.y += b.vy * dt; b.s.rotation += b.spin * dt; b.s.alpha = 1 - (b.life / 0.8) ** 3 }
    },
    play(name, hooks) { return new Promise<void>(res => { const q = COLOR_SEQUENCES[name as keyof typeof sequences]; if (!q) { res(); return } player = new SequencePlayer(paced(q, io.voice?.()), (s, i) => perform(s, i, hooks), () => { player = null; res() }) }) },
    skip() { if (player) { tw.finish(); player.skip() } },
  }
}
