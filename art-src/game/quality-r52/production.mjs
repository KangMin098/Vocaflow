// art-src/game/quality-r52/production.mjs
// Run from repository root. The neighbouring renderer is read only.
import {fishTurn} from './fish-turn.mjs'
import {createRequire} from 'node:module'
import {mkdirSync,readFileSync} from 'node:fs'
import {animals} from '../../../../Vocaflow-play-world-c/scripts/play-world-c/animals.mjs'
import {performance} from '../../../../Vocaflow-play-world-c/scripts/play-world-c/performance.mjs'
import {width,height,prepare,render,turn,fps} from '../../../../Vocaflow-play-world-c/scripts/play-world-c/stage.mjs'
import assert from 'node:assert/strict'
const sharp=createRequire(new URL('../../../apps/web/package.json',import.meta.url))('sharp')
const timeline=JSON.parse(readFileSync('../Vocaflow-play-world-c/scripts/play-world-c/animals.time.json','utf8')).timeline
const plans=performance('animals',animals)
const out='output/animals-r52-actual/'
mkdirSync(out,{recursive:true})
let old
for(const page of [5,6]){
  const item=timeline[page-1]
  const scene=await prepare({story_id:'unit-fit-animals',page,webp_sha256:item.art},plans[page-1])
  const last=Math.round((item.sceneEnd-item.sceneStart)*fps)-1
  const frames=page===5?[10,26,55,68,71,76,81,85,88,last]:[0,1,2,3,4,5,6,7,8,9,10,26,58,last]
  for(const f of frames){
    const t=item.sceneStart+f/fps-item.start
    const frame=render(scene,t)
    assert.ok(render(scene,t,true).equals(scene.plate))
    if(page===5 && t<=item.end-item.start)assert.ok(frame.equals(render({...scene,plan:{...scene.plan,unit:'body-only'}},t)))
    const next=page===6&&f<10?turn(frame,old,f/10,true):frame
    await sharp(next,{raw:{width,height,channels:3}}).resize(480).png().toFile(out+page+'-'+String(f).padStart(3,'0')+'.png')
    if(page===6 && f<10){
      const candidate=fishTurn(frame,old,f/10,width,height)
      await sharp(candidate,{raw:{width,height,channels:3}}).resize(480).png().toFile(out+'joint-'+f+'.png')
    }
    if(page===5 && f===last)old=frame
  }
}
