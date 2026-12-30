// apps/web/src/components/kids/papercut/motion/PlayMoments.tsx
'use client'
import { useCallback, useEffect, useRef, useState, type ComponentProps } from 'react'
import { PixiStage, type SceneContext } from './PixiStage'
import { lessonActors, type LessonMode } from './day/lesson-actors'
import { ANSWER_S, type Answer } from './grow/react'
import type { Who } from './grow/cast'
import { leadNow } from './grow/growth'
import { buildGoodsMotion, type GoodsMotion } from './goods/goods-motion'
import { StoryScene, BookMoment, VoyageMoment } from './story/StoryScene'
import { passage, type PassageStep } from './story/passage'
export { Cabin } from './goods/Cabin'
export { BookMoment, VoyageMoment, StoryScene }

type Options = { reduced?: boolean; paused?: boolean; onReady?: () => void; onFallback?: () => void }
type AnswerProps = Options & {
  mode: LessonMode; listening: boolean; collect: boolean; result?: Answer; variant?: number
  who?: Who; friend?: string
}
const overlay = { position:'absolute', inset:0, pointerEvents:'none' } as const
export function AnswerMoment({mode,listening,collect,result,variant=0,who,friend,...stage}: AnswerProps) {
  const live = useRef({mode,listening,collect,result,variant})
  live.current = {mode,listening,collect,result,variant}
  const build = useCallback(async (ctx: SceneContext) => {
    const [actor,light] = await Promise.all([lessonActors(ctx,who ?? leadNow(),friend),buildGoodsMotion(ctx)])
    const resize = (w:number,h:number) => { actor.fit(w,h); light.resize?.(w,h) }
    const {w,h}=ctx.size()
    resize(w,h)
    let previous: Answer | undefined, collected=false, elapsed=0
    return { urls:[...actor.urls,...light.urls], resize, destroy:light.destroy,
      tick(dt:number,t:number) {
        const p=live.current
        if(p.result!==previous) { previous=p.result; elapsed=0 }
        if(p.collect && !collected) light.collect()
        collected=p.collect
        const k=p.result ? elapsed/ANSWER_S[p.result] : 1
        actor.draw(dt,t,p.result && k<1 ? {kind:p.result,k,variant:p.variant} : null,p.mode,p.listening)
        elapsed+=dt
        light.tick(dt,t)
      } }
  },[who,friend])
  return <PixiStage {...stage} reduced={!!stage.reduced} key={JSON.stringify([who,friend])} name="answer-moment" style={overlay} build={build}/>
}

export function ShopMoment({ids,select,skip=false,...stage}: Options & {ids:readonly string[]; select:number|null; skip?:boolean}) {
  const list=JSON.stringify(ids)
  const handle=useRef<GoodsMotion|null>(null)
  const current=useRef({select,skip})
  current.current={select,skip}
  const sync=useCallback(()=>{
    const h=handle.current
    if(!h) return
    h.select(current.current.select ?? -1)
    if(current.current.skip) h.skip()
  },[])
  useEffect(sync,[sync,select,skip])
  const build=useCallback(async(ctx:SceneContext)=>{
    const h=await buildGoodsMotion(ctx,JSON.parse(list))
    handle.current=h
    sync()
    return {...h,destroy(){ if(handle.current===h) handle.current=null; h.destroy?.() }}
  },[list,sync])
  return <PixiStage {...stage} reduced={!!stage.reduced} key={list} name="shop-moment" style={overlay} build={build}/>
}

export function SecondBookMoment(props: Omit<ComponentProps<typeof BookMoment>,'grown'>) {
  return <BookMoment {...props} grown/>
}

type PassageProps = Omit<ComponentProps<typeof StoryScene>,'scene'|'film'|'epilogue'> & {
  island: 1|2|3|4|5|6; opening?:string; closing?:string; sailing?:string; meetings?:readonly number[]
}
function Film({src,onEnd,paused,onMissing}:{onMissing:()=>void;src:string;onEnd:()=>void;paused?:boolean}) {
  const video=useRef<HTMLVideoElement>(null)
  const end=useRef(onMissing)
  end.current=onMissing
  useEffect(()=>{
    const el=video.current
    if(!el) return
    let live=true
    if(paused) el.pause()
    else void el.play().catch(()=>{if(live) end.current()})
    return ()=>{live=false; el.pause()}
  },[paused,src])
  return <button type="button" aria-label="Next" onClick={onMissing} style={{position:'absolute',inset:0,padding:0,border:0}}>
    <video ref={video} muted playsInline src={src} onEnded={onEnd} onError={onMissing} style={{width:'100%',height:'100%',objectFit:'cover'}}/>
  </button>
}
export function IslandPassage(props:PassageProps) {
  return <Sequence key={props.island} {...props}/>
}
function Sequence({island,opening,closing,sailing,meetings,onEnd,...options}:PassageProps) {
  const [steps]=useState(()=>passage(island,{opening,closing,sailing,meetings,reduced:options.reduced}))
  const [index,setIndex]=useState(0)
  const missedFilm=useRef(false)
  const advanced=useRef(-1)
  const step:PassageStep=steps[index]
  const next=useCallback(()=>{
    if(advanced.current>=index) return
    advanced.current=index
    if (steps[index].type==='scene') missedFilm.current=false
    if(index+1===steps.length) onEnd()
    else setIndex(index+1)
  },[index,onEnd,steps])
  if(step.type==='film') return <Film key={index} src={step.src} paused={options.paused} onEnd={next} onMissing={()=>{missedFilm.current=true;next()}}/>
  if(step.type==='scene') return <StoryScene key={index} {...options} scene={{id:step.id}} film={step.afterFilm && !missedFilm.current} epilogue={false} onEnd={next}/>
  return <VoyageMoment key={index} {...options} kind={step.type} island={island} onEnd={next}/>
}
