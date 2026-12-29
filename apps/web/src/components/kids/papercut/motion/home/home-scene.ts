// apps/web/src/components/kids/papercut/motion/home/home-scene.ts
// 집과 정원 — bed: 틀 · 매트리스 · 베개 · 이불이 차례로 와서 침대가 되고 핍이 눕는다. tree: 나무가 쑥 자라고, 생김새가 다른 나무 둘이 더 자란다(셋 다 tree).
import { indoorUrl, inked } from '../world/ground'
import type { Container, Sprite } from 'pixi.js'
import { EASE } from '../castle/tweens'
import type { ShellHandle, ShellIO } from '../MomentShell'
import type { SceneContext } from '../PixiStage'
import { stageAct, type Act, type Desk } from './act'
import { cutHome, HOME_SEQUENCES, type Cut, type HomeArt, type HomeWord } from './parts'

export type HomeAssets = { pip: string; home: string; room: string; sky: string; field: string }
const GROUND = 650, lerp = (a: number, b: number, k: number) => a + (b - a) * k

export function buildHomeScene(ctx: SceneContext, io: ShellIO, input: { assets: HomeAssets; word: HomeWord }): Promise<ShellHandle> {
  const A = inked(input.assets), bed = input.word !== 'tree'
  return stageAct(ctx, io, { back: bed ? { kind: 'room', url: indoorUrl(A.room) } : { kind: 'field', sky: A.sky, field: A.field }, pip: A.pip, sheet: A.home, height: bed ? 380 : 300, plays: HOME_SEQUENCES }, (d, sheet) => { const cut = cutHome(ctx.PIXI, sheet); return bed ? bedAct(ctx, d, cut, input.word === 'sleep') : treeAct(ctx, d, cut) })
}
const shade = (ctx: SceneContext, x: number, w: number) => new ctx.PIXI.Graphics().ellipse(x, GROUND + 2, w, 11).fill({ color: 0x33303c, alpha: 0.24 })

/** asleep = sleep 낱말: 침대는 처음부터 있고, 하품한 핍이 누워 눈을 감으면 방이 어두워진다 */
function bedAct(ctx: SceneContext, d: Desk, cut: Cut<HomeArt>, asleep: boolean): Act {
  const put = (n: HomeArt, x: number, y: number) => { const s = cut(n, 0.5, 1); s.position.set(x, y); return s }
  const head = put('bedHead', 470, GROUND), foot = put('bedFoot', 1080, GROUND), rail = put('rail', 775, GROUND - 40), mattress = put('mattress', 775, GROUND - 82), pillow = put('pillow', 580, GROUND - 132), blanket = put('blanket', 850, GROUND - 52)
  // 오는 차례: 틀 → 매트리스 → 베개 → 이불. 위에서 내려와 놓인다
  const groups: Sprite[][] = [[head, foot, rail], [mattress], [pillow], [blanket]], rest = groups.map(g => g.map(s => s.y)), k = asleep ? [1, 1, 1, 1] : [0, 0, 0, 0]
  const floor = shade(ctx, 775, 350), own = shade(ctx, 0, 80); d.world.addChild(floor, own, head, mattress, pillow, d.pip.view, rail, blanket, foot)
  const dark = new ctx.PIXI.Graphics().rect(-3000, -3000, 7000, 7000).fill(0x1c2350), moon = new ctx.PIXI.Graphics().moveTo(14, -62).bezierCurveTo(-46, -70, -78, -8, -54, 34).bezierCurveTo(-32, 74, 30, 78, 58, 36).bezierCurveTo(18, 48, -18, 30, -26, -4).bezierCurveTo(-32, -30, -12, -54, 14, -62).fill(0xffe9a3); moon.position.set(1010, 190); d.fx.addChild(dark, moon)
  const FROM = { x: 250, y: GROUND }, FACE = { x: 590, y: GROUND - 226 } // 누웠을 때 얼굴 자리
  const under = new ctx.PIXI.Graphics().rect(-2000, -2000, 5000, 2000 + GROUND - 52).fill(0xffffff); under.visible = false; d.world.addChild(under) // 누운 발이 침대 틀 아래로 나오지 않게
  let lie = 0, yawn = 0, doze = 0
  return {
    draw() {
      const v = d.pip.view, hop = Math.sin(Math.PI * lie); d.breathe(0); floor.alpha = k[0]; own.position.set(FROM.x, 0); own.alpha = 1 - lie
      groups.forEach((g, i) => g.forEach((s, j) => { s.y = rest[i][j] - 420 * (1 - k[i]); s.alpha = Math.min(1, k[i] * 3) }))
      v.rotation = -1.12 * lie; v.position.set(FROM.x, FROM.y); if (lie > 0) d.pip.joint('head').rotation += 0.78 * lie
      if (lie > 0) { const f = d.pip.at(d.world, 'head', 966, 760); v.position.set(FROM.x + (FACE.x - f.x) * lie, FROM.y + (FACE.y - f.y) * lie - 170 * hop) }
      dark.alpha = 0.4 * doze; moon.alpha = doze; if (yawn > 0 && lie < 0.1) { if (yawn > 0.2) d.pip.act('sleepy'); d.pip.mouth('mouthOpen'); d.pip.eyes(false); d.pip.joint('head').rotation -= 0.14 * Math.sin(Math.PI * yawn); d.pip.front('arm-upper-l', true); d.pip.reach('l', 714 + 200 * yawn, 1345 - 420 * yawn, -1) }
      if (doze > 0.3) { d.pip.eyes(false); d.pip.mouth('mouthSmile') }
      if (!asleep && lie > 0.1 && lie < 0.95) d.pip.mouth('mouthOpen')
      const puff = d.still || lie < 1 ? 0 : (asleep ? 0.03 : 0.012) * Math.sin(d.clock() * 2.1); blanket.scale.y = (1 / 1.7) * (1 + puff)
      { const cover = lie > 0.9; if (under.visible !== cover) { under.visible = cover; v.mask = cover ? under : null } }
      if (lie >= 1) { d.pip.joint('arm-upper-l').visible = false; d.pip.joint('arm-upper-r').visible = false; d.pip.joint('tail').visible = false } // 이불 속
    },
    perform(move, n, instant) {
      if (move === 'bed.build') d.over(instant, 0.4, v => { k[n - 1] = v }, EASE.bounce)
      else if (move === 'pip.yawn') d.over(instant, 0.5, v => { yawn = v })
      else if (move === 'pip.doze') d.over(instant, 0.7, v => { doze = v }, EASE.inOut)
      else if (move === 'pip.lie') d.over(instant, 0.75, v => { lie = v }, EASE.inOut)
    },
  }
}

function treeAct(ctx: SceneContext, d: Desk, cut: Cut<HomeArt>): Act {
  const PIXI = ctx.PIXI, PX = 190
  type Tree = { box: Container; dark: Container; stem: Sprite; tops: Sprite[]; k: number; at: number; high: number }
  const make = (x: number, size: number, crown: HomeArt, tall: number): Tree => {
    const box = new PIXI.Container(), stem = cut('trunk', 0.5, 1), top = cut(crown, 0.5, 1), one = 1 / 1.7; stem.scale.set(one, one * tall); top.y = -300 * tall + 116; top.scale.set(one); box.addChild(stem, top); box.position.set(x, GROUND); box.scale.set(size); const dark = shade(ctx, x, 120 * size); d.world.addChild(dark, box); return { box, dark, stem, tops: [top], k: 0, at: x, high: tall }
  }
  // 가운데가 가장 크다. 뒤의 둘은 조금 작고 생김새가 다르다
  const pine = make(1090, 0.86, 'pine', 0.5), pink = make(470, 0.78, 'crownB', 0.9), main = make(778, 1, 'crownA', 1), all = [main, pine, pink]
  pine.tops[0].y = -84; d.world.addChild(shade(ctx, PX, 62), d.pip.view)
  let joy = 0, hop = 0
  return {
    draw() {
      const t = d.clock(); d.breathe(joy); d.pip.view.position.set(PX, GROUND - 40 * hop)
      for (const [i, q] of all.entries()) {
        const up = Math.min(1, q.k / 0.6), leafy = 0.3 + 0.7 * Math.max(0, (q.k - 0.25) / 0.75), e = EASE.back(leafy), one = 1 / 1.7, sway = d.still || q.k < 1 ? 0 : 0.012 * Math.sin(t * 1.6 + i * 2)
        q.box.visible = q.k > 0; q.dark.alpha = up; q.stem.scale.set(one * lerp(0.35, 1, up), one * q.high * EASE.out(up)); const top = q.tops[0]; top.scale.set(one * e); top.rotation = sway; top.y = (q === pine ? -84 : -300 * q.high + 116) * EASE.out(up)
      }
      if (joy < 0.1 && main.k > 0.2) { d.pip.joint('head').rotation = -0.12; d.pip.eyes(true, 10, -16) } // 올려다본다
    },
    perform(move, n, instant) {
      if (move === 'tree.grow') { const q = all[n - 1]; d.over(instant, n === 1 ? 0.95 : 0.6, v => { q.k = v }, EASE.linear); if (!instant) d.over(false, 0.01, v => { if (v >= 1) for (let i = 0; i < 6; i++) d.toss(cut('leaf'), q.at + (d.rnd() - 0.5) * 240, GROUND - 330 * q.box.scale.x, (d.rnd() - 0.5) * 120, -60, 240, 1.4) }, EASE.linear, n === 1 ? 0.8 : 0.5) }
      else if (move === 'pip.cheer') { d.over(instant, 0.22, v => { joy = v }); if (!instant) d.over(false, 0.45, v => { hop = Math.sin(Math.PI * v) }, EASE.linear) }
    },
  }
}
