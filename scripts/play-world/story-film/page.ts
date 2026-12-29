// page.ts — 굽는 화면. window.film(id) 로 한 편을 세우고 window.shot(t) 로 한 장을 받는다.
import * as PIXI from 'pixi.js'
import { buildFilm } from './film'
const w = window as unknown as Record<string, unknown>
w.film = async (id: string, lines: { t: string; sec: number; talk?: [number, number][] }[]) => {
  const app = new PIXI.Application(); await app.init({ width: 1536, height: 1024, resolution: 0.75, antialias: true, autoStart: false, sharedTicker: false, backgroundColor: 0xfde6cf, preserveDrawingBuffer: true, preference: 'webgl' }); document.body.appendChild(app.canvas)
  const f = await buildFilm(app, id, lines, '/film'); w.shot = (t: number, q = 0.95) => { f.draw(t); return app.canvas.toDataURL('image/jpeg', q) }; return { end: f.end, time: f.time, size: [app.canvas.width, app.canvas.height] }
}
w.ready = true
