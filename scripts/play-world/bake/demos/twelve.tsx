// scripts/play-world/bake/demos/twelve.tsx
import * as PIXI from 'pixi.js'
import { selfAt } from './components/kids/papercut/motion/grow/cast'
import { HERO_KITS } from './components/kids/papercut/motion/rig/heroes'
import { buildStory } from './components/kids/papercut/motion/story/story-scene'
import { sceneOf } from './components/kids/papercut/motion/story/cues'
const w = window as any
;(async()=>{
  const app = new PIXI.Application()
  await app.init({width:innerWidth,height:innerHeight,preserveDrawingBuffer:true,autoStart:false,antialias:true})
  document.body.appendChild(app.canvas)
  const scene = sceneOf(new URLSearchParams(location.search).get('id')!)!
  const root = new PIXI.Container()
  app.stage.addChild(root)
  const ctx = { PIXI,app,root,reduced:false,size:()=>({w:innerWidth,h:innerHeight}) }
  let prev: Awaited<ReturnType<typeof buildStory>> | undefined, index = 0
  w.go = async () => {
    prev?.destroy?.()
    for(const c of root.removeChildren()) c.destroy({children:true})
    const who = selfAt(Object.values(HERO_KITS)[index%4], (Math.floor(index/4)+1) as 1|2|3)
    const next = await buildStory(ctx as any,{scene,who,from:1})
    for(let i=1;i<=186;i++) next.tick(1/60,i/60)
    app.render()
    prev = next
    index++
  }
  w.app=app
  w.ready=1
})().catch(e=>{w.err=String(e.stack)})
