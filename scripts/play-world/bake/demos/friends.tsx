// scripts/play-world/bake/demos/friends.tsx
import * as PIXI from 'pixi.js'
import { gait, sheetArt, moveUrls, sheetBuddy, BUDDY_ORDER } from './components/kids/papercut/motion/rig/sheet-buddy'
import { buildPlace } from './components/kids/papercut/motion/world/place'
import { pipRig } from './components/kids/papercut/motion/rig/pip-rig'
import { BODY_RIG, makeBodyKit } from './components/kids/papercut/motion/body/parts'
import { artSheet, BODY_SHEET } from './components/kids/papercut/motion/grow/cast'
import { rest } from './components/kids/papercut/motion/grow/stances'
const w = window as any
;(async () => {
  const app = new PIXI.Application()
  await app.init({ width: innerWidth, height: innerHeight, antialias: true, preserveDrawingBuffer: true, autoStart: false })
  document.body.appendChild(app.canvas)
  const size = () => ({ w: innerWidth, h: innerHeight })
  const scene = await buildPlace({ PIXI, app, root: app.stage, size, reduced: false } as any, 'ship1', true)
  const arts = BUDDY_ORDER.slice(0, 5).map(n => sheetArt(n, 'a')!)
  await PIXI.Assets.load([BODY_SHEET, artSheet('pip')!, ...arts.map(a => a.sheet), ...moveUrls(arts)])
  const hero = pipRig(PIXI, BODY_RIG, makeBodyKit(PIXI, PIXI.Assets.get(BODY_SHEET)).sprite, 410, 'pip')
  hero.view.position.set(362, 1020)
  hero.view.scale.set(410 / BODY_RIG.height)
  scene.on.addChild(hero.view)
  const pals = arts.map((a, i) => {
    const R = sheetBuddy(PIXI, a, PIXI.Assets.get(a.sheet), 201)
    const sh = new PIXI.Graphics().ellipse(0, 0, 70, 12).fill({color:0x442616,alpha:.22})
    scene.on.addChild(sh, R.view)
    return { R, sh, i, g: gait(a.friend) }
  })
  let t = 0
  w.go = async (s: number) => {
    for (let j=0; j<Math.round(s*60); j++) {
      t += 1/60
      scene.tick(t)
      rest(hero, t)
      hero.act(t < 4 ? 'look-back' : t < 9 ? 'surprise' : t < 13 ? 'read' : t < 18 ? 'sleepy' : 'front')
      for (const { R, sh, g, i } of pals) {
        const local = t - .17*i
        const x = 636 + i*264 + Math.max(0, 844 - Math.max(0, local)*201*g.pace)
        const u = Math.min(1, Math.max(0, (local - 6.6) / (.68 + .18*g.jump)))
        const y = 1070 - 201 * g.jump * 4*u*(1-u)
        R.view.position.set(x,y)
        sh.position.set(x,1070)
        R.toward(-1)
        R.motion(local < 6.46 ? null : local < 6.6 ? 'prepare' : u < 1 ? 'air' : local < 7.6 ? 'land' : local < 9 ? 'look-back' : local < 12 ? 'sit' : local < 17 ? 'sleep' : local < 18 ? 'sit' : null)
        R.tick(1/60)
      }
      app.render()
    }
  }
  w.app=app
  w.ready=1
})().catch(e=>{w.err=String(e.stack)})
