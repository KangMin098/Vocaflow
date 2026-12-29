import { buildHeroMoves } from './components/kids/papercut/motion/rig/hero-moves'
import { buildVoyage } from './components/kids/papercut/motion/story/voyage'
import { habitVoice } from './components/kids/papercut/motion/story/speech'
import * as PIXI from 'pixi.js'
import { buildHomeScene } from './components/kids/papercut/motion/world/home-scene'
import { buildArrival } from './components/kids/papercut/motion/world/arrival'
import { buildHow } from './components/kids/papercut/motion/cast/how-scene'
import { buildFriendScene } from './components/kids/papercut/motion/cast/friend-scene'
import { buildGrowScene } from './components/kids/papercut/motion/cast/grow-scene'
import { buildMeetScene } from './components/kids/papercut/motion/cast/meet-scene'
import { setGrowth } from './components/kids/papercut/motion/grow/growth'
import { selfAt, type Who } from './components/kids/papercut/motion/grow/cast'
import { sheetArt } from './components/kids/papercut/motion/rig/sheet-buddy'
const w = window as unknown as Record<string, unknown>, q = new URLSearchParams(location.search), N = (k: string, d: number) => Number(q.get(k) ?? d)
;(async () => {
  const events: Array<{at:number;clip?:string}> = []
  w.events = events
  let t = N('t',0), frameStart = 0
  const pick = (q.get('h') ?? 'pip') as Who, done = N('done', 0); setGrowth({ islandsDone: done, levelsDone: N('lv', done * 5), picks: { 1: pick } })
  const app = new PIXI.Application(); await app.init({ width: innerWidth, height: innerHeight, background: 0xf3d9b8, antialias: true, preserveDrawingBuffer: true, autoStart: false }); document.body.style.margin = '0'; document.body.appendChild(app.canvas)
  const root = new PIXI.Container(); app.stage.addChild(root); const ctx = { PIXI, app, root, size: () => ({ w: innerWidth, h: innerHeight }), reduced: q.get('r') === '1' }, on = () => undefined, s = q.get('s') ?? 'home', tier = (done >= 5 ? 3 : done >= 3 ? 2 : 1) as 1 | 2 | 3
  let h: any
  if (s === 'before' || s === 'after' || s === 'diary' || s === 'sail') h = await buildVoyage(ctx, s, N('i',1), selfAt(pick,tier))
  else if (s === 'moves') h = await buildHeroMoves(ctx, pick, tier)
  else if (s === 'home') { h = await buildHomeScene(ctx, { tier, marks: 0, eagerHabits: !q.has('perf'), onHabit: word=>events.push({at:frameStart,clip:habitVoice(word)?.clip}), time: 'day', people: q.get('p') === 'friends' ? 'friends' : true }); w.touch = (x: number, y: number) => h.touch(x, y, () => true) }
  else if (s === 'friend') { const a = sheetArt(q.get('f') ?? 'pip', 'a')!, b = sheetArt(q.get('f') ?? 'pip', 'b')!; h = await buildFriendScene(ctx, { hero: selfAt(pick, tier), friend: a, grown: b, mode: (q.get('m') ?? 'meet') as 'meet', onFit: on, tall: 0.7 }); let T = 0; const tk = h.tick; h.tick = (dt: number, t: number) => { T = t; tk(dt, t) }; void h.enter(on).then(() => { const t0 = T; if (q.get('say')) h.tell({ now: () => T - t0, talk: [[0.1, 0.9], [1.1, 1.6]] }) }) }
  else if (s === 'grow') { h = await buildGrowScene(ctx, { from: selfAt(pick, N('g', 1) as 1), to: selfAt(pick, (N('g', 1) + 1) as 2), onFit: on }); void h.enter(on) }
  else if (s === 'meet') { h = await buildMeetScene(ctx, { group: 1, before: [], onFit: on }); w.choose = (x: Who) => h.choose(x, on); w.done = () => { void h.done(on) }; void h.enter(on) }
  else if (s === 'how') h = await buildHow(ctx, { how: q.get('w') as 'tap' })
  else { h = await buildArrival(ctx, { listening: () => false, onFit: on }, { kind: s as 'arrive', island: N('i', 1) }); void h.play(q.get('short') ? 'x-short' : 'x', { say: on, sound: on }) }
  w.go = async (sec: number) => { frameStart = t; const n = Math.max(1, Math.round(sec * 60)); for (let i = 0; i < n; i++) { t += 1 / 60; h.tick(1 / 60, t); if(i===n-1) app.render(); await null; await null; await null } return t }; w.app = app; w.ready = 1
})().catch(e => { w.err = String(e.stack); console.error(w.err) })
