// scripts/play-world/bake/demos/lesson.tsx
import * as PIXI from 'pixi.js'
import { buildGoodsMotion } from '@/components/kids/papercut/motion/goods/goods-motion'
import { WORD_ART } from '@/components/kids/papercut/game-art/word-art.generated'
import { lessonActors, type LessonMode } from '@/components/kids/papercut/motion/day/lesson-actors'
import { ANSWER_S, type Answer } from '@/components/kids/papercut/motion/grow/react'
import { buildPlace } from '@/components/kids/papercut/motion/world/place'
import { setGrowth } from '@/components/kids/papercut/motion/grow/growth'
const w = window as any, query = new URLSearchParams(location.search)
;(async () => {
  const app = new PIXI.Application()
  await app.init({ width: innerWidth, height: innerHeight, antialias:true, preserveDrawingBuffer:true, autoStart:false })
  document.body.appendChild(app.canvas)
  const hero = (query.get('h')??'pip') as 'pip'|'zig'
  setGrowth({islandsDone:0,levelsDone:1,picks:{1:hero}})
  const reduced = query.has('r'), size = () => ({ w:innerWidth, h:innerHeight })
  const ctx = { PIXI, app, reduced, size, root:app.stage } as any
  const place = await buildPlace(ctx, 'ship1', true)
  const rail = new PIXI.Container()
  const lead = await lessonActors({...ctx,root:rail},hero,query.has('alone') ? undefined : 'pip')
  const answers = query.has('answers')
  // 섬 1 my-room 첫날의 그림 순서만 재생한다. 활동·정답·저장 경로를 호출하지 않는다.
  const room = ['bag','bed','box','door','book','cup']
  const cards = new PIXI.Container()
  const marks = new PIXI.Graphics()
  app.stage.addChild(cards,marks,rail)
  const items = answers ? [] : await Promise.all(room.map(async word => {
    const texture = await PIXI.Assets.load(WORD_ART[word])
    const view = new PIXI.Container()
    const picture = new PIXI.Sprite(texture)
    picture.anchor.set(.5)
    picture.scale.set(150/Math.max(texture.width,texture.height))
    const paper = new PIXI.Graphics().roundRect(-96,-102,192,212,15).fill(0x956048).roundRect(-96,-108,192,212,15).fill(0xfff3d6).roundRect(-87,-99,174,194,12).stroke({color:0xe2b981,width:3})
    view.addChild(paper,picture)
    cards.addChild(view)
    return view
  }))
  const light = await buildGoodsMotion(ctx)
  const scale = innerWidth/1280
  cards.scale.set(scale)
  marks.scale.set(scale)
  const present = (slot:number,s:number)=>{
    const p=Math.min(2,Math.floor(s/3))
    const order = [[p],[1,2,0],[1,2,0],[1],[0,1,2],[p*2,p*2+1]][slot]
    const active = [0,2,0,0,p,p%2][slot]
    marks.clear()
    for(const [index,item] of items.entries()){
      const j=order.indexOf(index)
      item.visible=j>=0
      if(j<0) continue
      const on=j===active && (slot===4 || slot===0 || s>4.3)
      const k=order.length===1?1.55:1
      item.position.set(839+(j-(order.length-1)/2)*(slot===5?198:222),407-(on?16:0))
      item.scale.set(k*(on?1.045:1))
      if(on && (slot===1 || slot===2) && s<5.35)
        marks.circle(item.x,item.y+47,18+56*(s-4.3)).stroke({width:8,color:0xf2af35,alpha:Math.min(1,5.35-s)})
      if(slot===5 && j===1) item.scale.x *= Math.min(1,.16+(s%3)*3)
    }
    if((slot===3 && s<8.45) || spoken.some(c=>t>=c.at && t<c.at+c.seconds)){
      const x=slot===3?582:420
      for(let i=-3;i<=3;i++){
        const h=12+38*Math.abs(Math.cos(i*.72+s*5))
        marks.roundRect(x+15*i,380-h/2,9,h,4).fill(0x583462)
      }
    }
  }
  const full = answers
  lead.fit(innerWidth * (full ? .7 : .40), innerHeight * (full ? .74 : .46))
  rail.position.set(innerWidth * (full ? .16 : .04), innerHeight * (full ? .16 : .43))
  const modes: LessonMode[] = ['listen','listen','listen','talk','talk','read']
  const feedback: Answer[] = ['right','again','helped','right','right','right']
  let t=0, collected=-1
  w.events=[]
  const spoken = JSON.parse(query.get('spoken')??'[]') as {at:number;clip:string;seconds:number}[]
  w.events.push(...spoken)
  w.go = async (seconds:number)=>{
    const dt=1/60
    for(let i=0;i<Math.round(seconds*60);i++){
      t+=dt
      place.tick(t,reduced ? 0 : 1)
      const slot=Math.min(answers?9:5,Math.floor(t/(answers?1.5:10))), s=t-slot*(answers?1.5:10)
      const kind = answers ? slot<8?'right':slot===8?'again':'helped' : feedback[slot%6]
      const k=(s-(answers ? .1 : 8.45))/ANSWER_S[kind]
      const mode = modes[slot%6]
      if (!answers) present(Math.min(5,slot),s)
      const listening=spoken.some(c=>t>=c.at && t<c.at+c.seconds)
      if(!answers && k>=0 && collected!==slot) {
        collected=slot
        if(kind==='right') light.collect()
        w.events.push({at:t,effect:kind==='right'?'chime':'tap'})
      }
      light.tick(dt,t)
      lead.draw(dt,Math.max(0,s-1.5),k>=0 && k<1?{kind,k,variant:slot%8}:null,answers?undefined:mode,listening)
    }
    app.render()
  }
  w.app=app
  w.ready=1
})().catch(e=>{w.err=String(e.stack)})
