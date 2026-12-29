import * as PIXI from 'pixi.js'
import { gait, moveUrls, sheetArt, sheetBuddy } from './components/kids/papercut/motion/rig/sheet-buddy'
import { leap } from './components/kids/papercut/motion/principles'
const w = window as any, q = new URLSearchParams(location.search)
;(async () => {
  document.body.style.margin = '0'; const app = new PIXI.Application(); await app.init({ width: 1280, height: 800, background: 0xfdeed6, antialias: true, preserveDrawingBuffer: true, autoStart: false }); document.body.appendChild(app.canvas)
  const form = (q.get('f') ?? 'a') as 'a' | 'b', names = ['pip', 'tug', 'mip', 'tav', 'dov'], arts = names.map(n => sheetArt(n, form)!), bg = ['/kids/papercut/anime/bg/stage1-sky.webp', '/kids/papercut/anime/bg/stage1-field.webp']; await PIXI.Assets.load([...bg, ...arts.map(a => a.sheet)])
  const rows = [0, 1].map(r => { const box = new PIXI.Container(), m = new PIXI.Graphics().rect(0, 0, 1280, 392).fill(0xffffff); box.y = r * 408; app.stage.addChild(box); for (const u of bg) { const s = new PIXI.Sprite(PIXI.Assets.get(u)); s.scale.set(1280 / s.texture.width); s.y = u.includes('field') ? 392 - s.height + 60 : -120; box.addChild(s) } box.addChild(m); box.mask = m; return box })
  const make = (box: PIXI.Container) => arts.map(a => { const v = new PIXI.Container(); v.label = 'mover'; const R = sheetBuddy(PIXI as any, a, PIXI.Assets.get(a.sheet), form === 'b' ? 142 : 164); v.addChild(R.view); const sh = new PIXI.Graphics().ellipse(0, 0, 56, 9).fill({ color: 0x4a2c3a, alpha: 0.25 }); box.addChild(sh, v); return { v, R, sh } })
  const A = make(rows[0]); await PIXI.Assets.load(moveUrls(arts)); const B = make(rows[1]); let t = 0
  const step = (dt: number) => { t += dt; for (const S of [A, B]) S.forEach((p, i) => { const X = 1130 - i * 235, T = 2.6, s = Math.max(0, t - i * 0.12), u = Math.min(1, s / T), x = Math.max(-160, X - (1 - u) * 1300), k = (s - 3.3) / 1, L = leap(Math.max(0, Math.min(1, k)), 0.2, 0.8); p.v.position.set(x, 340 - (k > 0 && k < 1 ? 165 * gait(names[i]).jump * L.air : 0)); p.sh.position.set(x, 341); p.R.toward(1)
    if (s > 4.7 && s < 6.2) p.R.act('joy', (s - 4.7) / 1.5); else if (s > 6.6 && s < 8) p.R.act('hello', (s - 6.6) / 1.4); else p.R.act('rest', 0); p.R.tick(dt) }) }
  w.go = async (s: number) => { for (let i = 0; i < Math.max(1, Math.round(s * 60)); i++) step(1 / 60); app.render() }; w.app = app; w.ready = 1
})().catch(e => { w.err = String(e.stack); console.error(w.err) })
