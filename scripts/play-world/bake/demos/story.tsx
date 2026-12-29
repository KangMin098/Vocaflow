import * as PIXI from 'pixi.js'
import { buildStory } from './components/kids/papercut/motion/story/story-scene'
import { afterFilm, sceneOf } from './components/kids/papercut/motion/story/cues'
import { setGrowth } from './components/kids/papercut/motion/grow/growth'
const w = window as any, q = new URLSearchParams(location.search)
;(async () => {
  const id = q.get('id') ?? 'i1-open', isl = Number(id[1]); setGrowth({ islandsDone: isl - 1, levelsDone: isl * 5, picks: { 1: (q.get('h') ?? 'pip') as any } }); document.body.style.margin = '0'
  const app = new PIXI.Application(); await app.init({ width: innerWidth, height: innerHeight, background: 0xfdeed6, antialias: true, preserveDrawingBuffer: true, autoStart: false }); document.body.appendChild(app.canvas); const root = new PIXI.Container(); app.stage.addChild(root); let cap: HTMLElement | null = null
  const h = await buildStory({ PIXI, app, root, size: () => ({ w: innerWidth, h: innerHeight }), reduced: q.get('r') === '1' } as any, { scene: sceneOf(id)!, from: q.get('film') ? afterFilm(sceneOf(id)!) : 0, onLine: l => { cap?.remove(); cap = null; if (l) { cap = document.createElement('p'); cap.textContent = l.text; cap.style.cssText = 'position:absolute;left:50%;bottom:6%;transform:translateX(-50%);margin:0;padding:10px 34px 16px;border-radius:26px;background:#fff8e6;font:700 38px Andika'; document.body.appendChild(cap) } } })
  let t = 0; w.h = h; w.go = async (s: number) => { for (let i = 0; i < Math.max(1, Math.round(s * 60)); i++) { t += 1 / 60; h.tick(1 / 60, t); app.render(); await null; await null; await null } }; w.app = app; w.ready = 1
})().catch(e => { w.err = String(e.stack); console.error(w.err) })
