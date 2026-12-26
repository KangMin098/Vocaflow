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

export function buildFamilyScene(ctx: SceneContext, io: ShellIO, input: { assets: FamilyAssets; word: FamilyWord }): Promise<ShellHandle> {
  const A = input.assets, w = input.word, all = w === 'family', names = kinFor(w).filter(n => A.kin[n]), PIXI = ctx.PIXI
  return stageAct(ctx, io, { back: { kind: 'room', url: A.room }, pip: A.pip, sheet: A.life, height: 100, plays: LIFE_SEQUENCES, more: names.map(n => A.kin[n]!) }, (d, sheet, tex) => {
    const cut = cutLife(PIXI, sheet), glow = new PIXI.Graphics().circle(0, 0, 200).fill(0xffe58a), shades = names.map(() => new PIXI.Graphics().ellipse(0, 0, 1, 0.13).fill({ color: 0x33303c, alpha: 0.24 }))
    // 나란히 설 자리: 키에 맞춰 넓이를 나눈다. 부른 이가 커지면 줄도 다시 벌어져 서로 가리지 않는다
    const grow = (n: Kin) => (all || n !== w ? 1 : n === 'baby' ? 1.75 : n === 'brother' || n === 'sister' ? 1.5 : 1.24), room = (n: Kin, k: number) => TALL[n] * (n === 'baby' ? 0.98 : 0.8) * k
    const sum = (k: (n: Kin) => number) => names.reduce((a, n) => a + room(n, k(n)), 0), size = Math.min(all ? 1.16 : 1.2, 1090 / sum(grow)), row = (k: (n: Kin) => number) => { let at = 640 - (sum(k) * size) / 2; return names.map(n => { const r = room(n, k(n)) * size; at += r; return at - r / 2 }) }
    const before = row(() => 1), after = row(grow)
    const kin = names.map((name, i) => { const s = new PIXI.Sprite(tex(A.kin[name]!)); s.anchor.set(0.5, 0.94); return { name, s, home: before[i], open: after[i], start: all ? [150, 420, 860, 1130][i] ?? before[i] : before[i], k: 0, hop: 0, tall: TALL[name] * size, unit: (TALL[name] * size) / (s.texture.height * 0.88) } })
    const bars: { s: Sprite; x: number; y: number; dx: number; dy: number }[] = all ? [['frameH', 640, 188, 0, -1], ['frameH', 640, 688, 0, 1], ['frameV', 116, 438, -1, 0], ['frameV', 1164, 438, 1, 0]].map(([n, x, y, dx, dy]) => ({ s: cut(n as 'frameH'), x: x as number, y: y as number, dx: dx as number, dy: dy as number })) : []
    d.world.addChild(glow, ...shades, ...kin.map(q => q.s), ...bars.map(b => b.s))
    glow.visible = !all
    let step = 0, shut = 0
    return {
      draw() {
        const t = d.clock()
        kin.forEach((q, i) => {
          const me = !all && q.name === w, big = me ? lerp(1, grow(q.name), step) : 1, k = all ? q.k : 0, sway = d.still ? 0 : 0.014 * Math.sin(t * 2.2 + i * 1.3)
          const x = all ? lerp(q.start, q.home, k) : lerp(q.home, q.open, step), y = GROUND + (me ? 34 * step : -8 * (all ? 0 : step))
          q.s.position.set(x, y - 60 * q.hop - (all ? 70 * Math.sin(Math.PI * k) : 0)); q.s.scale.set(q.unit * big); q.s.rotation = sway + (all ? 0.09 * Math.sin(k * 6 * Math.PI) * (k < 1 ? 1 : 0) : 0); q.s.alpha = me || all ? 1 : 1 - 0.5 * step
          shades[i].position.set(x, y + 2); shades[i].scale.set(q.tall * 0.27 * big * (1 - 0.25 * q.hop)); if (me) { const r = (q.tall * big * 0.58) / 200; glow.position.set(x, y - q.tall * big * 0.47); glow.scale.set(r * step); glow.alpha = step }
        })
        for (const b of bars) { b.s.position.set(b.x + b.dx * 700 * (1 - shut), b.y + b.dy * 620 * (1 - shut)); b.s.visible = shut > 0; if (b.dx) { b.s.scale.y = (1 / 1.7) * 1.06 } else b.s.scale.x = (1 / 1.7) * 1.21 }
      },
      perform(move, n, instant) {
        if (move === 'kin.step') { const q = kin.find(z => z.name === w); if (q) d.world.addChild(q.s); d.over(instant, 0.6, k => { step = k }, EASE.inOut) }
        else if (move === 'kin.gather') { const q = kin[n - 1]; if (q) d.over(instant, 0.6, k => { q.k = k }, EASE.inOut) }
        else if (move === 'frame.close') d.over(instant, 0.45, k => { shut = k }, EASE.out)
        else if (move === 'kin.hop' && !instant) kin.forEach((q, i) => { if (all || q.name === w) d.over(false, 0.42, k => { q.hop = Math.sin(Math.PI * k) }, EASE.linear, all ? i * 0.09 : 0) })
      },
    }
  })
}
