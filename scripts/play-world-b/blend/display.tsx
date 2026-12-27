// scripts/play-world-b/blend/display.tsx
// Instrument fixture only. The printed cue exercises the meaning response without audio.
import { useRef, useState, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import {Instrument} from '../../../apps/web/src/components/kids/papercut/motion/blend-b/Instrument'
import { MeaningProbe, printed } from './meaning.mjs'
import './display.css'

declare const ART: Record<string,string>
type Word='sing'|'ring'
type Point={id:number,x:number,y:number,moved:boolean}
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches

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
  return <main className="blendB" style={{backgroundImage:'url('+ART.wood+')'}} onKeyDown={e=>{if(e.key==='Escape')leave('Home')}}>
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
        <Instrument atlas={ART.squirrel} reduced={reduced} word={word} active={last===word} onReady={()=>{ready(true);document.documentElement.dataset.ready="yes"}} onError={()=>leave("Book")}/>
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
