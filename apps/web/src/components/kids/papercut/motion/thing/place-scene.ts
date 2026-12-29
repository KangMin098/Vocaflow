// apps/web/src/components/kids/papercut/motion/thing/place-scene.ts
// 장소: 들판에 그 곳이 팝업 종이처럼 일어서고, 핍이 폴짝폴짝 그 앞까지 가서 두 팔을 든다. 「거기에 갔다」만 보여 준다.
import { inked } from '../world/ground'
import type { ShellHandle, ShellIO } from '../MomentShell'
import type { SceneContext } from '../PixiStage'
import { makeBodyKit } from '../body/parts'
import { EASE } from '../castle/tweens'
import { stageAct } from '../home/act'
import { cutHome } from '../home/parts'
import { pictureCut, type PictureRef } from '../picture'
import { THING_SEQUENCES } from './parts'

const lerp = (a: number, b: number, k: number) => a + (b - a) * k, arc = (k: number) => Math.sin(Math.PI * k)
export type PlaceAssets = { pip: string; home: string; sky: string; field: string }
export function buildPlaceScene(ctx: SceneContext, io: ShellIO, input: { assets: PlaceAssets; word: string; picture: PictureRef }): Promise<ShellHandle> {
  const A = inked(input.assets), PIXI = ctx.PIXI, FLOOR = 628, X = 800, W = 620, H = 430
  return stageAct(ctx, io, { back: { kind: 'field', sky: A.sky, field: A.field }, pip: A.pip, sheet: A.home, height: 250, plays: THING_SEQUENCES, more: [input.picture.src] }, (d, sheet, tex) => {
    const tree = cutHome(PIXI, sheet), bits = makeBodyKit(PIXI, tex(A.pip)).sprite, place = pictureCut(PIXI, tex(input.picture.src), input.picture)(input.word, 0.5, 1), k = Math.min(W / place.texture.width, H / place.texture.height), wide = place.texture.width * k
    const shade = (w: number, a = 0.26) => new PIXI.Graphics().ellipse(0, 0, w, 12).fill({ color: 0x2c4a1c, alpha: a }), under = shade(wide * 0.5), own = shade(54)
    const woods = ([['pine', X - wide / 2 - 74, 574, 0.6], ['crownA', X + wide / 2 + 60, 580, 0.66]] as const).map(([c, x, y, s]) => { const box = new PIXI.Container(), stem = tree('trunk', 0.5, 1), top = tree(c, 0.5, 1), t = c === 'pine' ? 0.5 : 0.9; stem.scale.y *= t; top.y = c === 'pine' ? -84 : -300 * t + 116; box.addChild(stem, top); box.position.set(x, y); box.scale.set(s); return box })
    under.position.set(X, FLOOR + 3); d.world.addChild(...woods, under, place, own, d.pip.view); place.position.set(X, FLOOR)
    const FROM = 150, TO = X - wide * 0.5 - 20 < 330 ? 330 : Math.min(430, X - wide * 0.5 - 20)
    let rise = 0, go = 0, joy = 0
    return {
      draw() {
        const t = d.clock(), hop = go > 0 && go < 1 ? Math.abs(Math.sin(go * Math.PI * 4)) : 0, bob = d.still ? 0 : joy * Math.abs(Math.sin(t * 6)); d.breathe(joy)
        if (go < 1) d.pip.joint('head').rotation += -0.05
        // 접힌 종이가 펴지듯 바닥에서 일어선다
        place.visible = under.visible = rise > 0.01; place.scale.set(k * lerp(0.9, 1, Math.min(1, rise)), k * Math.max(0.01, rise)); place.skew.x = d.still ? 0 : 0.16 * (1 - Math.min(1, rise)); under.alpha = Math.min(1, rise)
        const x = lerp(FROM, TO, go), y = FLOOR + 26 - 46 * hop - 20 * bob; d.pip.view.position.set(x, y); d.pip.view.rotation = go > 0 && go < 1 ? 0.05 * Math.sin(go * Math.PI * 4) : 0; own.position.set(x, FLOOR + 29); own.alpha = 1 - 0.5 * hop - 0.3 * bob
        for (const [i, q] of woods.entries()) q.rotation = d.still ? 0 : 0.012 * Math.sin(t * 1.6 + i * 2)
      },
      perform(move, _n, instant) {
        if (move === 'place.rise') { d.over(instant, 0.6, v => { rise = v }, EASE.back); if (!instant) for (let i = 0; i < 8; i++) d.toss(bits('dust'), X + (i - 3.5) * wide * 0.12, FLOOR, (i - 3.5) * 40, -60, 140, 0.7) }
        else if (move === 'place.arrive') d.over(instant, 1.2, v => { go = v }, EASE.linear)
        else if (move === 'place.cheer') { d.over(instant, 0.3, v => { joy = v }); if (!instant) d.over(false, 0.45, v => { place.rotation = 0.02 * arc(v) * Math.sin(v * 12) }, EASE.linear) }
      },
    }
  })
}
