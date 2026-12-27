// scripts/play-world-b/blend/display.tsx
// Instrument fixture only. The printed cue exercises the meaning response without audio.
import { useRef, useState, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { PixiStage, type SceneContext } from '../../../apps/web/src/components/kids/papercut/motion/PixiStage'
import { friendRig } from '../../../apps/web/src/components/kids/papercut/motion/rig/friend-rig'
import { MeaningProbe, printed } from './meaning.mjs'
import './display.css'

declare const ART: Record<string,string>
type Word='sing'|'ring'
type Point={id:number,x:number,y:number,moved:boolean}
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
async function musician({PIXI,root,size}:SceneContext,playing:()=>boolean) {
  const sheet=await PIXI.Assets.load(ART.squirrel)
  const friend=friendRig(PIXI,'squirrel',sheet,278)
  root.addChild(friend.view)
  function resize(w:number,h:number) {
    root.position.set(w/2,h*0.96)
    root.scale.set(Math.min(w/330,h/306))
  }
  resize(size().w,size().h)
  let age=0
  return {urls:[ART.squirrel],resize,tick(dt:number,now:number){
    const sing=playing()
    age=sing?age+dt:0
    const beat=age*Math.PI*4
    const joy=sing?(reduced||age>1.3?0.64:0.52+0.26*Math.sin(beat)):0
    friend.pose(now,{still:reduced||age>1.3,joy,nod:!reduced && age<1.3?0.32*Math.abs(Math.sin(beat)):0,
      look:!reduced && age<1.3?Math.sin(beat/2):0})
  }}
}

// Local motion prop only. It cannot supply a reviewed course picture.
function GoldBand(){
  return <svg className="jewel" viewBox="0 0 240 260">
    <defs>
      <linearGradient id="metal" x2=".88" y2=".45">
        {['#8e4215','#ffc24e','#fffacd','#e88415','#ffea81','#f2961f','#713318'].map((color,i)=>
          <stop key={color} offset={i/6} stopColor={color}/>)}
      </linearGradient>
      <linearGradient id="ice" x2=".36" y2=".97">
        <stop stopColor="#deffff"/><stop offset=".5" stopColor="#53c9e6"/><stop offset="1" stopColor="#235091"/>
      </linearGradient>
    </defs>
    <g fill="none" strokeWidth="22">
      <ellipse cx="130" cy="161" rx="76" ry="80" stroke="#92401d"/>
      <ellipse cx="128" cy="157" rx="76" ry="80" stroke="url(#metal)"/>
      <ellipse cx="113" cy="157" rx="76" ry="80" stroke="#aa5c23" strokeWidth="24"/>
      <ellipse cx="113" cy="155" rx="76" ry="80" stroke="url(#metal)"/>
      <path d="M28 140Q34 103 71 80M156 226Q187 209 197 173" stroke="#fffcca" strokeWidth="3"/>
    </g>
    <path d="M76 58L88 93Q117 101 148 93L165 58Z" fill="url(#metal)" stroke="#995322" strokeWidth="3"/>
    <path d="M53 42L78 12H160L184 42L118 87Z" fill="url(#ice)" stroke="#ebffff" strokeWidth="3"/>
    <path d="M53 42H184L160 12L142 42L118 87L94 42L78 12M94 42L118 12L142 42" fill="#78eafa" fillOpacity=".35" stroke="#eaffff" strokeWidth="2"/>
    <path d="M53 42H94L118 87ZM142 42H184L118 87Z" fill="#20528b" opacity=".54"/>
    <path d="M74 20L79 31L94 34L79 38L74 51L70 38L57 34L70 31Z" fill="#fff"/>
  </svg>
}
function Instrument({word,active,onReady,onError}:{word:Word;active:boolean;onReady:()=>void;onError:()=>void}) {
  const flag=useRef(active)
  flag.current=active
  return <span className={'instrument '+word+(active?' engaged':'')} aria-hidden>
    <span className="plinth"><i/><i/><i/></span>
    {word==='sing'?<>
      <span className="actor"><PixiStage name="meaning-singer" build={ctx=>musician(ctx,()=>flag.current)}
        reduced={reduced} onReady={onReady} onFallback={onError} /></span>
      <span className="stand"><i/></span>
      <span className="melody"><i/><i/><i/></span>
    </>:<>
      <span className="cushion"/>
      <GoldBand/>
      <span className="glint"/>
    </>}
  </span>
}

function Bench() {
  const testing=new URLSearchParams(location.search).get('case')
  const [game]=useState(()=>{
    const random=testing==='ring'?[0,0]:testing==='sing'?[0.8,0]:[]
    const probe=new MeaningProbe(()=>random.shift()??Math.random(),true)
    void probe.listen(undefined)
    return probe
  })
  const [view,show]=useState(game.view())
  const [loaded,ready]=useState(false)
  const [left,exit]=useState('')
  const target=useRef<HTMLDivElement>(null)
  const pointer=useRef<Point>()
  const choices=useRef<HTMLDivElement>(null)
  const next=useRef<HTMLButtonElement>(null)
  const [settled,setSettled]=useState(false)
  const [last,setLast]=useState<Word|null>(null)
  useEffect(()=>()=>game.close(),[game])
  useEffect(()=>{
    if(left||view.phase!=='result') return
    const timer=setTimeout(()=>{
      game.settle()
      setSettled(true)
      requestAnimationFrame(()=>next.current?.focus())
    },reduced?90:1350)
    return ()=>clearTimeout(timer)
  },[game,view,left])
  function accept(i:number) {
    const picked=game.pick(i)
    if(!picked) return
    setSettled(false)
    setLast(picked.picked)
    show(game.view())
  }
  function leave(place:string){
    game.close()
    exit(place)
  }
  if(left) return <main className="return"><p>{left}</p><button onClick={()=>location.reload()}>Open test again</button></main>
  return <main style={{backgroundImage:'url('+ART.wood+')'}} onKeyDown={e=>{if(e.key==='Escape')leave('Home')}}>
    <div className="canopy" style={{backgroundImage:'url('+ART.leaves+')'}}/>
    <header><button onClick={()=>leave('Home')}>Home</button>
      <button onClick={()=>leave('Book')}>Book</button></header>
    <div className="sign" ref={target} role="region" aria-label="Word">
      <b>Reading practice</b>
      <strong>{printed(view.text).map(part=><span key={part}>{part}</span>)}</strong>
    </div>
    <div className="floor" ref={choices}>
      {view.choices.map((word:Word,i:number)=><button key={word} type="button" aria-label={word==='ring'?'Jewellery':'Voice'}
        className={'press'+(view.hint===word?' hint':'')} disabled={!loaded||view.phase!=='ready'}
        onPointerDown={e=>{
          if(!e.isPrimary||e.button!==0||pointer.current) return
          pointer.current={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false}
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={e=>{
          const d=pointer.current
          if(!d||d.id!==e.pointerId)return
          const dx=e.clientX-d.x,dy=e.clientY-d.y
          if(Math.hypot(dx,dy)>10)d.moved=true
          if(d.moved && !reduced)e.currentTarget.style.transform='translate('+dx+'px,'+dy+'px)'
        }}
        onPointerUp={e=>{
          const d=pointer.current
          if(!d||d.id!==e.pointerId)return
          pointer.current=undefined
          e.currentTarget.style.transform=''
          const box=target.current!.getBoundingClientRect()
          if(!d.moved || (e.clientX>=box.left&&e.clientX<=box.right&&e.clientY>=box.top&&e.clientY<=box.bottom))accept(i)
        }}
        onPointerCancel={e=>{pointer.current=undefined;e.currentTarget.style.transform=''}}
        onClick={e=>{if(!e.detail)accept(i)}}>
        <Instrument word={word} active={last===word} onReady={()=>{ready(true);document.documentElement.dataset.ready="yes"}} onError={()=>leave("Book")}/>
      </button>)}
    </div>
    <footer aria-live="polite">
      {last && <span>{last}</span>}
      {settled && view.phase==='result' && <button ref={next} onClick={()=>{
        if(game.view().phase==='done'){ location.assign(location.href.split('?')[0]);if(!location.search)location.reload();return }
        if(game.view().phase!=='retry')return
        void game.listen(undefined)
        setLast(null)
        show(game.view())
        requestAnimationFrame(()=>choices.current?.querySelector('button')?.focus())
      }}>{game.view().phase==='done'?'Again':'Try again'}</button>}
      {view.canHint && <button onClick={()=>{game.help();show(game.view())}}>Hint</button>}
    </footer>
  </main>
}
createRoot(document.getElementById('root')!).render(<Bench />)
