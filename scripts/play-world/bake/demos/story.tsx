// scripts/play-world/bake/demos/story.tsx
import * as PIXI from 'pixi.js'
import { selfAt } from './components/kids/papercut/motion/grow/cast'
import { buildStory } from './components/kids/papercut/motion/story/story-scene'
import { afterFilm, sceneOf } from './components/kids/papercut/motion/story/cues'
import { setGrowth } from './components/kids/papercut/motion/grow/growth'
const w = window as any, q = new URLSearchParams(location.search)
;(async () => {
  const id = q.get('id') ?? 'i1-open', isl = Number(id[1]); setGrowth({ islandsDone: isl - 1, levelsDone: isl * 5, picks: { 1: (q.get('h') ?? 'pip') as any } }); document.body.style.margin = '0'
  const app = new PIXI.Application(); await app.init({ width: innerWidth, height: innerHeight, background: 0xfdeed6, antialias: true, preserveDrawingBuffer: true, autoStart: false }); document.body.appendChild(app.canvas); const root = new PIXI.Container(); app.stage.addChild(root); const cap = new PIXI.Text({ text: '', style: { fontFamily: 'Andika, sans-serif', fontSize: innerHeight * .046, fontWeight: 'bold', fill: 0x3b3247, stroke: { color: 0xfff7e8, width: innerHeight * .012 }, wordWrap: true, wordWrapWidth: innerWidth * .82, align: 'center' } })
  cap.anchor.set(.5,1)
  cap.position.set(innerWidth*.5,innerHeight*.97)
  app.stage.addChild(cap)
  let t=0, active: {clip:string;offset:number;seconds:number}|undefined
  w.events=[]
  let frameStart=0
  const h = await buildStory({ PIXI, app, root, size: () => ({ w: innerWidth, h: innerHeight }), reduced: q.get('r') === '1' } as any, { scene: sceneOf(id)!, who: selfAt((q.get('h') ?? 'pip') as any, Number(q.get('g') ?? (q.get('h') === 'zig' || isl === 6 ? 3 : isl >= 4 ? 2 : 1)) as 1 | 2 | 3), from: q.has('cut') ? Number(q.get('cut')) : q.get('film') ? afterFilm(sceneOf(id)!) : 0, onSound: effect=>w.events.push({at:t,effect}),
    playback:()=>active && {clip:active.clip,currentTime:t-active.offset,playing:t-active.offset<active.seconds},
    onLine: l => {
      cap.text=l?.text??''
      active=l?.voice?{clip:l.voice.clip,offset:t,seconds:l.voice.seconds}:undefined
      if(active) w.events.push({at:frameStart,clip:active.clip})
    } })
  for (let i=0;i<Number(q.get('seek'));i++) { t += 1/60; h.tick(1/60,t); await Promise.resolve() }
  w.h = h; w.go = async (s: number) => { frameStart=t; for (let i = 0; i < Math.max(1, Math.round(s * 60)); i++) { t += 1 / 60; h.tick(1 / 60, t); if (i === Math.max(1,Math.round(s*60))-1) app.render(); await null; await null; await null } }; w.app = app; w.ready = 1
})().catch(e => { w.err = String(e.stack); console.error(w.err) })
