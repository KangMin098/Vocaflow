import * as PIXI from 'pixi.js'
import { buildGoodsMotion } from './components/kids/papercut/motion/goods/goods-motion'
import { buildCabin } from './components/kids/papercut/motion/goods/cabin-scene'
import { setGrowth } from './components/kids/papercut/motion/grow/growth'
const w = window as any, q = new URLSearchParams(location.search)
;(async () => {
  const tier = Number(q.get('g') ?? 1) as 1; setGrowth({ islandsDone: 0, levelsDone: 5, picks: { 1: (q.get('h') ?? 'pip') as any } }); document.body.style.margin = '0'
  performance.mark('moduleReady')
  const app = new PIXI.Application(); await app.init({ width: innerWidth, height: innerHeight, background: 0x5b3a30, antialias: true, preserveDrawingBuffer: true, autoStart: false }); document.body.appendChild(app.canvas); const root = new PIXI.Container(); app.stage.addChild(root)
  performance.mark('rendererReady')
  if (q.get('shop')) {
    app.renderer.background.color = 0x6b4a42
    const motion = await buildGoodsMotion({ PIXI, app, root, size: () => ({w: innerWidth,h: innerHeight}), reduced: q.has('r') } as any, q.has('day') ? ['pip-sticker','pip-badge','pip-stand'] : ['pip-figure','mip-keyring','hat-kit'])
    w.h = motion
    w.go = async (s: number) => { motion.tick(s,0); app.render() }
    w.app = app
    w.ready = 1
    return
  }
  const F = ['pip', 'tug', 'mip', 'tav', 'dov'], owned = [...F.flatMap(f => ['sticker','badge','keyring','stand','doll'].map(k => `${f}-${k}`)), 'pip-scene','kit-poster','ari-poster','mo-figure','pip-figure','tug-figure','hat-kit','scarf-mo'].filter(x => !(q.get('no') ?? '').split(',').includes(x))
  const at = q.get('empty') ? {} : { 'pip-figure': 's0-0', 'pip-scene': 's0-1', 'kit-poster': 'w0', 'ari-poster': 'w1', 'mo-figure': 's1-0', 'mip-doll': 's0-2', 'dov-stand': 's0-4', 'tug-doll': 's1-1', 'tav-figure': 's1-3', 'pip-sticker': 's1-4', 'tug-figure': 's0-5' }
  const keep = q.has('day') ? ['pip-badge'] : q.get('few') ? ['pip-scene','kit-poster','ari-poster','mo-figure','jun-poster','pip-figure', 'mip-doll', 'dov-stand', 'tug-doll', 'tav-figure', 'pip-sticker', 'tug-figure', 'pip-badge', 'mip-keyring', 'hat-kit', 'dov-doll', 'scarf-mo', 'tug-badge'] : owned
  let elapsed=0
  w.events=[]
  let cap: HTMLElement | null = null; const h = await buildCabin({ PIXI, app, root, size: () => ({ w: innerWidth, h: innerHeight }), reduced: q.has('r') } as any, { tier, who: (q.get('h') ?? 'pip') as any, owned: keep, at, onSound:effect=>w.events.push({at:elapsed,effect}), onRoom:room=>w.room=room, onOutfit:o=>w.outfit=o, outfit: { bag: [] }, onSay: g => { cap?.remove(); cap = document.createElement('p'); cap.textContent = g.kind === 'figure' ? ({ pip: 'Red sun!', tug: 'Boom, boom!' } as any)[g.friend!] : ({ pip: 'sun', tug: 'flower', mip: 'one', tav: 'cat', dov: 'door' } as any)[g.friend!] ?? null; cap.style.cssText = `position:absolute;left:50%;bottom:7%;transform:translateX(-50%);margin:0;padding:10px 34px 16px;border-radius:26px;background:#fff8e6;color:#3b3247;font:700 ${innerHeight * .05}px Andika,sans-serif;box-shadow:0 6px 0 rgba(75,42,60,.28)`; if (cap.textContent) document.body.appendChild(cap) } })
  performance.mark('sceneReady')
  w.h = h; let t = 0; w.go = async (s: number) => { for (let i = 0; i < Math.max(1, Math.round(s * 60)); i++) { t += 1 / 60; elapsed=t; h.tick(1 / 60, t); if(i===Math.max(1,Math.round(s*60))-1) app.render(); await null; await null; await null } if (!h.shown()) { cap?.remove(); cap = null } }; w.app = app; w.ready = 1
})().catch(e => { w.err = String(e.stack); console.error(w.err) })
