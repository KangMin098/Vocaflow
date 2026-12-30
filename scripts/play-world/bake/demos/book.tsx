import * as PIXI from 'pixi.js'
import { buildBook } from './components/kids/papercut/motion/story/book-scene'
import { setGrowth } from './components/kids/papercut/motion/grow/growth'
const w = window as any, q = new URLSearchParams(location.search)
;(async () => {
  setGrowth({ islandsDone: 0, levelsDone: 5, picks: { 1: (q.get('h') ?? 'pip') as any } }); document.body.style.margin = '0'
  const app = new PIXI.Application(); await app.init({ width: innerWidth, height: innerHeight, background: 0x2c2146, antialias: true, preserveDrawingBuffer: true, autoStart: false }); document.body.appendChild(app.canvas); const root = new PIXI.Container(); app.stage.addChild(root)
  const h = await buildBook({ PIXI, app, root, size: () => ({ w: innerWidth, h: innerHeight }), reduced: q.get('r') === '1' } as any, { mode: (q.get('m') ?? 'open') as any, who: (q.get('h') ?? 'pip') as any, friend: q.get('f') ?? 'pip', grown: q.has('grown') })
  let t = 0; w.go = async (s: number) => { for (let i = 0; i < Math.max(1, Math.round(s * 60)); i++) { t += 1 / 60; h.tick(1 / 60, t); if(i===Math.max(1,Math.round(s*60))-1) app.render(); await null; await null; await null } }; w.app = app; w.ready = 1
})().catch(e => { w.err = String(e.stack); console.error(w.err) })
