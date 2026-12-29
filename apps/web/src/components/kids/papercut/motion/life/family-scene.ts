// apps/web/src/components/kids/papercut/motion/life/family-scene.ts
// 가족 낱말 — 한 사람 이름이면 나란히 선 가족 가운데 그이가 앞으로 나온다(키가 달라 어른 · 아이 · 아기가 갈린다). family 면 흩어져 있던 모두가 모이고 액자 하나에 담긴다.
import type { Sprite } from 'pixi.js'
import { EASE } from '../castle/tweens'
import { stageAct } from '../home/act'
import type { ShellHandle, ShellIO } from '../MomentShell'
import type { SceneContext } from '../PixiStage'
import { LIFE_SEQUENCES, TALL, cutLife, kinFor, type FamilyWord, type Kin } from './parts'

/** kin = 앱의 낱말 그림. 그 낱말에 서는 이는 모두 있어야 한다 */
export type FamilyAssets = { pip: string; life: string; room: string; kin: Partial<Record<Kin, string>> }
const GROUND = 640, lerp = (a: number, b: number, k: number) => a + (b - a) * k

/** 등 뒤에서 번지는 따뜻한 빛(반지름 200) */
function warmLight(PIXI: SceneContext['PIXI']): Sprite { const el = document.createElement('canvas'); el.width = el.height = 256; const c = el.getContext('2d'); if (c) { const g = c.createRadialGradient(128, 128, 10, 128, 128, 128); g.addColorStop(0, 'rgba(255,228,140,.95)'); g.addColorStop(0.55, 'rgba(255,226,150,.6)'); g.addColorStop(1, 'rgba(255,232,170,0)'); c.fillStyle = g; c.fillRect(0, 0, 256, 256) } const s = new PIXI.Sprite(new PIXI.Texture({ source: new PIXI.CanvasSource({ resource: el }) })); s.anchor.set(0.5); return s }

export function buildFamilyScene(ctx: SceneContext, io: ShellIO, input: { assets: FamilyAssets; word: FamilyWord }): Promise<ShellHandle> {
  const A = input.assets, w = input.word, all = w === 'family', names = kinFor(w).filter(n => A.kin[n]), PIXI = ctx.PIXI, pal = w === 'brother', hugs = w === 'mom' || w === 'dad'
  return stageAct(ctx, io, { back: { kind: 'room', url: A.room }, pip: A.pip, sheet: A.life, height: pal ? 330 : 100, plays: LIFE_SEQUENCES, more: names.map(n => A.kin[n]!) }, (d, sheet, tex) => {
    const cut = cutLife(PIXI, sheet), glow = warmLight(PIXI), shades = names.map(() => new PIXI.Graphics().ellipse(0, 0, 1, 0.13).fill({ color: 0x33303c, alpha: 0.24 }))
    // 나란히 설 자리: 키에 맞춰 넓이를 나눈다. 부른 이가 커지면 줄도 다시 벌어져 서로 가리지 않는다
    const grow = (n: Kin) => (all || n !== w ? 1 : n === 'baby' ? 1.75 : n === 'brother' || n === 'sister' ? 1.5 : 1.24), room = (n: Kin, k: number) => (pal && n === 'baby' ? 250 : TALL[n] * (n === 'baby' ? 0.98 : 0.8)) * k
    const sum = (k: (n: Kin) => number) => names.reduce((a, n) => a + room(n, k(n)), 0), size = Math.min(all ? 1.16 : 1.2, 1090 / sum(grow)), row = (k: (n: Kin) => number) => { let at = 640 - (sum(k) * size) / 2; return names.map(n => { const r = room(n, k(n)) * size; at += r; return at - r / 2 }) }
    const before = row(() => 1), after = row(grow)
    const kin = names.map((name, i) => { const s = new PIXI.Sprite(tex(A.kin[name]!)); s.anchor.set(0.5, 0.94); return { name, s, home: before[i], open: after[i], start: all ? [150, 420, 860, 1130][i] ?? before[i] : before[i], k: 0, hop: 0, tall: TALL[name] * size, unit: (TALL[name] * size) / (s.texture.height * 0.88) } })
    const bars: { s: Sprite; x: number; y: number; dx: number; dy: number }[] = all ? [['frameH', 640, 188, 0, -1], ['frameH', 640, 688, 0, 1], ['frameV', 116, 438, -1, 0], ['frameV', 1164, 438, 1, 0]].map(([n, x, y, dx, dy]) => ({ s: cut(n as 'frameH'), x: x as number, y: y as number, dx: dx as number, dy: dy as number })) : []
    d.world.addChild(glow, ...shades, ...kin.map(q => q.s), ...bars.map(b => b.s))
    glow.visible = !all
    // brother: 아기 자리에 핍이 들어온다. 형이 앞으로 나오면 둘이 나란히 같은 박자로 뛴다 — 「나의 형」
    const seat = kin.find(q => q.name === 'baby'), own = new PIXI.Graphics().ellipse(0, 0, 70, 11).fill({ color: 0x33303c, alpha: 0.24 }); if (pal) { d.world.addChild(own, d.pip.view); if (seat) seat.s.visible = shades[kin.indexOf(seat)].visible = false }
    let step = 0, shut = 0, hug = 0, walk = 0, leap = 0
    return {
      draw() {
        const t = d.clock()
        kin.forEach((q, i) => {
          const me = !all && q.name === w, big = me ? lerp(1, grow(q.name), step) : 1, k = all ? q.k : 0, sway = d.still ? 0 : 0.014 * Math.sin(t * 2.2 + i * 1.3)
          const x = all ? lerp(q.start, q.home, k) : lerp(q.home, q.open, step), y = GROUND + (me ? 34 * step : -8 * (all ? 0 : step))
          q.s.position.set(x, y - 60 * q.hop - (all ? 70 * Math.sin(Math.PI * k) : 0)); q.s.scale.set(q.unit * big); q.s.rotation = sway + (all ? 0.09 * Math.sin(k * 6 * Math.PI) * (k < 1 ? 1 : 0) : 0); q.s.alpha = me || all ? 1 : 1 - 0.5 * step
          shades[i].position.set(x, y + 2); shades[i].scale.set(q.tall * 0.27 * big * (1 - 0.25 * q.hop)); if (me) { const r = (q.tall * big * 0.92) / 128; glow.position.set(x, y - q.tall * big * 0.47); glow.scale.set(r * step); glow.alpha = step }
        })
        if (hugs) { // mom · dad: 아기가 쪼르르 달려가 품에 안기고, 둘이 함께 흔들린다
          const big = kin.find(q => q.name === w), tot = kin.find(q => q.name === 'baby')
          if (big && tot && hug > 0) { const T = big.tall * grow(big.name), e = EASE.inOut(hug), rock = d.still ? 0 : 0.055 * Math.sin(t * 2.6) * hug, x0 = lerp(tot.home, tot.open, step), y0 = GROUND - 8, side = big.s.x > x0 ? -1 : 1, x1 = big.s.x + side * T * 0.17, y1 = big.s.y - T * 0.3; tot.s.position.set(lerp(x0, x1, e) + rock * 120, lerp(y0, y1, e) - 130 * Math.sin(Math.PI * hug)); tot.s.rotation = side * -0.16 * e + rock; tot.s.alpha = lerp(0.5, 1, e); tot.s.scale.set(tot.unit * lerp(1, 0.98, e)); big.s.rotation = rock * 0.8 + side * 0.03 * e; shades[kin.indexOf(tot)].alpha = 1 - e }
        }
        if (pal && seat) { const x = lerp(1400, lerp(seat.home, seat.open, step), walk), stride = walk < 1 ? Math.sin(walk * 22) : 0, P = d.pip, flap = d.still ? 0 : Math.sin(t * 9.5); d.breathe(0); P.view.position.set(x, GROUND + 26 - 60 * leap - (walk < 1 ? 14 * Math.abs(stride) : 0)); own.position.set(x, GROUND + 28); own.alpha = 1 - 0.4 * leap; P.joint('leg-upper-l').rotation = 0.5 * stride; P.joint('leg-upper-r').rotation = -0.5 * stride; P.joint('head').rotation -= 0.08 * walk; P.eyes(true, -9 * walk, 0); if (walk >= 1) { P.front('arm-upper-l', true); P.joint('arm-upper-l').rotation = 1.25 + 0.1 * flap; P.joint('arm-lower-l').rotation = 0.4 + 0.25 * flap; P.mouth('mouthOpen') } }
        for (const b of bars) { b.s.position.set(b.x + b.dx * 700 * (1 - shut), b.y + b.dy * 620 * (1 - shut)); b.s.visible = shut > 0; if (b.dx) { b.s.scale.y = (1 / 1.7) * 1.06 } else b.s.scale.x = (1 / 1.7) * 1.21 }
      },
      perform(move, n, instant) {
        if (move === 'kin.step') { const q = kin.find(z => z.name === w); if (q) d.world.addChild(q.s); d.over(instant, 0.6, k => { step = k }, EASE.inOut); if (pal) d.over(instant, 0.7, k => { walk = k }, EASE.out); if (hugs) { const tot = kin.find(z => z.name === 'baby'); if (tot) d.world.addChild(tot.s); d.over(instant, 0.62, k => { hug = k }, EASE.linear, instant ? 0 : 0.62) } }
        else if (move === 'kin.gather') { const q = kin[n - 1]; if (q) d.over(instant, 0.6, k => { q.k = k }, EASE.inOut) }
        else if (move === 'frame.close') d.over(instant, 0.45, k => { shut = k }, EASE.out)
        else if (move === 'kin.hop' && !instant && !(hugs && hug > 0.01)) kin.forEach((q, i) => { if (all || q.name === w) d.over(false, 0.42, k => { q.hop = Math.sin(Math.PI * k); if (pal) leap = q.hop }, EASE.linear, all ? i * 0.09 : 0) })
      },
    }
  })
}
