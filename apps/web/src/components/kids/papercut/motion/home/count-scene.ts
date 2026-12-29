// apps/web/src/components/kids/papercut/motion/home/count-scene.ts
// 큰 수 — six ~ ten. 달걀판은 다섯 칸 두 줄이다. 윗줄 다섯이 차고, 잠깐 쉬고, 아랫줄이 빛깔이 다른 달걀로 이어진다. 그래서 「다섯과 몇」이 한눈에 보인다. 셈을 묻지 않는다.
import { inked } from '../world/ground'
import { EASE } from '../castle/tweens'
import type { ShellHandle, ShellIO } from '../MomentShell'
import type { SceneContext } from '../PixiStage'
import { stageAct } from './act'
import type { FoodAssets } from './food-scene'
import { EGG_COUNTS, HOME_SEQUENCES, cutFood, type NumberWord } from './parts'

const TOP = 624, X = 800, LEFT = X - 280, ROWS = [TOP - 172, TOP - 60] as const
/** i 번째 달걀(0부터)의 칸 */
export const eggCell = (i: number) => ({ row: Math.floor(i / 5) as 0 | 1, x: LEFT + (i % 5) * 140, y: ROWS[Math.floor(i / 5)] })

export function buildCountScene(ctx: SceneContext, io: ShellIO, input: { assets: FoodAssets; word: NumberWord }): Promise<ShellHandle> {
  const A = inked(input.assets), PIXI = ctx.PIXI, total = EGG_COUNTS[input.word]
  return stageAct(ctx, io, { back: { kind: 'kitchen', url: A.kitchen }, pip: A.pip, sheet: A.food, height: 340, plays: HOME_SEQUENCES }, (d, sheet) => {
    const cut = cutFood(PIXI, sheet), tray = cut('tray', 0.5, 1), lips = ROWS.map(y => { const s = cut('lip', 0.5, 0); s.position.set(X, y - 14); return s }), rows = ROWS.map(() => new PIXI.Container())
    tray.position.set(X, TOP + 14); d.pip.view.position.set(236, TOP)
    d.world.addChild(new PIXI.Graphics().ellipse(236, TOP + 2, 72, 9).fill({ color: 0x5a3a1c, alpha: 0.26 }), new PIXI.Graphics().ellipse(X, TOP + 14, 392, 12).fill({ color: 0x5a3a1c, alpha: 0.24 }), d.pip.view, tray, rows[0], lips[0], rows[1], lips[1])
    const eggs = Array.from({ length: total }, (_, i) => { const c = eggCell(i), s = cut('egg', 0.5, 1); s.scale.set(0.57 / 1.7); if (c.row) s.tint = 0xf3c08c; rows[c.row].addChild(s); return { s, c, k: 0, hop: 0 } })
    let joy = 0
    return {
      draw() { d.breathe(joy); for (const e of eggs) { e.s.visible = e.k > 0; e.s.alpha = Math.min(1, e.k * 4); e.s.position.set(e.c.x, e.c.y + 16 - 300 * (1 - e.k) - 34 * e.hop) } },
      perform(move, n, instant) {
        if (move === 'tray.take') { const e = eggs[n - 1]; if (e) d.over(instant, 0.36, k => { e.k = k }, EASE.bounce) }
        else if (move === 'tray.wave') { if (!instant) eggs.forEach((e, i) => d.over(false, 0.34, k => { e.hop = Math.sin(Math.PI * k) }, EASE.linear, i * 0.05)) }
        else if (move === 'pip.cheer') d.over(instant, 0.22, k => { joy = k })
      },
    }
  })
}
