// apps/web/src/components/kids/papercut/motion/thing/meal-scene.ts
import { EASE } from '../castle/tweens'
import { stageAct } from '../home/act'
import type { ShellIO } from '../MomentShell'
import type { SceneContext } from '../PixiStage'
import { cutMeal, MEALS, THING_SEQUENCES, type MealWord } from './parts'

export type MealAssets = { pip: string; meal: string; kitchen: string }
const step = (t: number, start: number, end: number) => EASE.inOut(Math.max(0, Math.min(1, (t - start) / (end - start))))
const arc = (x: number) => 4 * x * (1 - x)

export function buildMealScene(ctx: SceneContext, io: ShellIO, input: { assets: MealAssets; word: MealWord }) {
  const { assets: a, word } = input, how = MEALS[word]
  const { Graphics, Container } = ctx.PIXI
  return stageAct(ctx, io, { back: { kind: 'kitchen', url: a.kitchen }, pip: a.pip, sheet: a.meal, height: 472, plays: THING_SEQUENCES }, (d, sheet) => {
    const cut = cutMeal(ctx.PIXI, sheet), main = cut(word, 0, 0), pip = d.pip
    const prop = new Container(), detail = new Graphics(), front = new Graphics()
    prop.addChild(main, detail)
    const x = how === 'spread' ? 962 : 844
    prop.position.set(x - main.width / 2, 668 - main.height)
    const shadows = new Graphics().ellipse(395, 666, 100, 13).fill({ color: 0x6e4036, alpha: .21 })
    const shade = new Graphics().ellipse(0, 0, main.width * .4, 12).fill({ color: 0x6e4036, alpha: .21 })
    shade.position.set(x, 666)

    pip.view.position.set(395, 665)
    d.world.addChild(shadows, shade, pip.view, prop, front)
    let time = d.still ? 1 : 0
    let animate: () => void
    if (how === 'sip') {
      // 빨대 끝이 입에 닿은 동안만 잔 속 주스가 줄어든다. 오렌지 조각은 남긴다.
      prop.scale.x = -1
      animate = () => {
        const up = step(time, 0, .28) - step(time, .72, 1)
        const level = 80 * step(time, .29, .71)
        const mouth = pip.at(d.world, 'head', 966, 838)
        prop.position.set(991 + (mouth.x + 214 - 991) * up, 316 + (mouth.y - 31 - 316) * up)
        shade.x = prop.x - 147
        shade.alpha = 1 - .7 * up
        if (up > .92) pip.mouth('mouthChew')
        detail.clear()
        if (level > 0) {
          detail.moveTo(42, 156).bezierCurveTo(44, 128, 194, 128, 197, 156)
            .lineTo(197 - level * .12, 156 + level).lineTo(42 + level * .12, 156 + level).fill(0xe0f3fe)
            // 수면이 내려가면 원래 액체와 함께 가려진 빨대의 굽은 부분도 이어 그린다.
            .moveTo(147, 129).lineTo(134, 160).lineTo(134, 165 + level)
            .stroke({ width: 24, color: 0xf36a62, join: 'round' })
            .moveTo(146, 131).lineTo(139, 148).stroke({ width: 24, color: 0xffeee5 })
            .ellipse(120, 156 + level, 77 - level * .12, 19).fill(0xffbd38)
        }
      }
      // 앞쪽 과일 위로 액체가 번지지 않게 원래 그림을 한 번 더 잘라 덮는다.
      const fruit = cut('juice', 0, 0)
      const mask = new Graphics().ellipse(195, 281, 75, 54).fill(0xffffff)
      prop.addChild(fruit, mask)
      fruit.mask = mask
    } else if (how === 'spread') {
      const toast = new Graphics()
      toast.roundRect(534, 462, 232, 195, 46).fill(0xc67532).roundRect(546, 470, 208, 171, 38).fill(0xf9dba1)
      const spread = new Graphics(), spoon = new Graphics()
      spoon.moveTo(0, 0).lineTo(-123, -106).stroke({ color: 0xb67547, width: 19, cap: 'round' })
        .ellipse(0, 0, 39, 28).fill(0xe69d59).ellipse(0, -3, 29, 20).fill(0xcd3046)
      d.world.addChild(toast, spread, spoon)
      animate = () => {
        const t = step(time, .18, .85), start = step(time, 0, .18), end = step(time, .85, 1)
        spread.clear()
        for (let i = 0; i < 4; i++) {
          const f = Math.min(1, Math.max(0, t * 4 - i))
          if (f > 0) spread.moveTo(i % 2 ? 600 : 700, 514 + 23 * i).lineTo(i % 2 ? 600 + 100 * f : 700 - 100 * f, 514 + 23 * (i + f))
            .stroke({ color: 0xd7394d, width: 55, cap: 'round' })
        }
        for (const [i, sx] of [673, 615, 651, 693, 629].entries()) {
          if (t > (i + 1) / 6) spread.ellipse(sx, 518 + 18 * i, 5, 3).fill(0xffaf77)
        }
        const row = Math.min(3, Math.floor(t * 4)), dx = row % 2 ? 1 - (t * 4 - row) : t * 4 - row
        spoon.position.set(700 - 100 * dx + 123 * (1 - start), 514 + 92 * t - 111 * (1 - start) - 135 * end)
        spoon.alpha = (time > 0 ? 1 : 0) * (1 - end)
      }
    } else if (how === 'scoop') {
      const spoon = new Graphics()
      spoon.moveTo(-4, 0).lineTo(115, 90).stroke({ color: 0xa56038, width: 18, cap: 'round' })
        .ellipse(0, 0, 46, 22).fill(0xc57e46).ellipse(0, -6, 41, 16).fill(0xffae32)
        .ellipse(6, -10, 9, 5).fill(0x618e3a)
      d.world.addChild(spoon)
      animate = () => {
        const scoop = step(time, .1, .53) - step(time, .66, .98)
        // 자란 무리는 입의 자리가 다르다: 그 입까지 간다
        const lip = pip.stage() === 1 ? { x: 407, y: 395 } : ((q: { x: number; y: number }) => ({ x: q.x + 26, y: q.y + 12 }))(pip.at(d.world, 'head', 966, 838))
        spoon.position.set(799 + (lip.x - 799) * scoop, 501 + (lip.y - 501) * scoop - 94 * arc(scoop))
        spoon.alpha = step(time, 0, .1)
        if (scoop > .87) pip.mouth('mouthOpen')
        front.clear()
        for (let i = 0; i < 3; i++) {
          const p = (time * 2 + i / 3) % 1, sx = 790 + i * 52, sy = 333 - 76 * p
          front.moveTo(sx, sy).bezierCurveTo(sx - 28, sy - 24, sx + 20, sy - 25, sx, sy - 52)
            .stroke({ width: 12, color: 0xfff7e6, alpha: arc(p) * step(time, 0, .1), cap: 'round' })
        }
      }
    } else if (how === 'toss') {
      animate = () => {
        front.clear()
        for (let i = 0; i < 6; i++) {
          const p = step(time, i * .038, .78 + i * .038), h = arc(p)
          if (!h) continue
          const px = 738 + 42 * i + (2.5 - i) * 66 * p, py = 465 - (143 + (i % 3) * 48) * h
          front.ellipse(px, py, 23, i % 2 ? 24 : 15).fill([0x8bca36, 0xea5631, 0x58ac32][i % 3])
            .ellipse(px - 5, py - 4, 10, 5).fill(0xf9e087)
        }
        prop.rotation = Math.sin(time * 4 * Math.PI) * .055
      }
    } else if (how === 'uncap') {
      const top = cut('bottle', 0, 0), lid = new Container()
      const capMask = new Graphics().rect(0, 0, 190, 76).fill(0xffffff)
      const bodyMask = new Graphics().rect(0, 76, 190, 276).fill(0xffffff)
      prop.addChild(bodyMask, lid)
      lid.addChild(top, capMask)
      top.mask = capMask
      main.mask = bodyMask
      animate = () => {
        const k = step(time, .15, .74)
        lid.position.set(90 * k, -83 * k - 26 * arc(k))
        lid.rotation = .24 * k
      }
    } else {
      animate = () => {
        const k = step(time, 0, .84)
        detail.clear()
        if (k) detail.moveTo(19, 56).lineTo(51, 270).quadraticCurveTo(148, 328, 248, 270)
          .lineTo(278, 56).ellipse(148, 56, 129, 32).stroke({ color: 0x318bba, width: 7, alpha: k })
      }
    }
    return {
      draw() {
        d.breathe()
        if (time > 0) {
          pip.front('arm-upper-r', true)
          pip.reach('r', 1240 + 225 * step(time, 0, .14), 1344 - 246 * step(time, 0, .14))
          pip.eyes(true, 16, 4)
        }
        animate()
      },
      perform(move, _n, instant) {
        if (move === 'meal.show') d.over(instant, 3.05, k => { time = k }, EASE.linear)
      },
    }
  })
}
