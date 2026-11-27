// apps/web/src/components/csat/goal/v2/GoalEvidenceGraph.tsx
import { useEffect, useId, useRef } from 'react'
import type { GoalEvidenceModel } from '@/lib/csat/map/v5/goal-evidence'

type MotionOptions={duration:number;easing:string;reduced:boolean}
/** Text/selection is committed before this sequence; cancellation owns every delayed effect. */
export function startEvidenceMotion(svg:SVGSVGElement,{duration,easing,reduced}:MotionOptions):()=>void {
  let cancelled=false
  const animations:Animation[]=[],restore:Array<()=>void>=[]
  const nodes=(selector:string)=>Array.from(svg.querySelectorAll<SVGElement>(selector))
  const staticStyle=(el:SVGElement,key:string,value:string)=>{
    const previous=el.style.getPropertyValue(key)
    el.style.setProperty(key,value);restore.push(()=>{if(previous)el.style.setProperty(key,previous);else el.style.removeProperty(key)})
  }
  const supported=typeof svg.animate==='function'&&duration>0
  svg.dataset.motionMode=reduced?'reduced':supported?'full':'static'
  svg.dataset.motionState=supported?'running':'complete'
  const play=(el:SVGElement,frames:Keyframe[],phase:number,id:string)=>{
    if(!supported)return
    const a=el.animate(frames,{duration,delay:phase*duration,easing,fill:'both'})
    a.id=`goal-${id}`;animations.push(a)
  }
  nodes('[data-motion-source]').forEach((el,i)=>play(el,[{opacity:.65},{opacity:1}],0,`source-${i}`))
  nodes('[data-motion-ink]').forEach((el,i)=>{
    const phase=el.dataset.motionInk==='route'?2:0
    if(reduced||!supported||svg.dataset.hasEvidence!=='true'||(phase===2&&svg.dataset.destination==='wait')){
      staticStyle(el,'stroke-dashoffset','0');play(el,[{opacity:.3},{opacity:1}],phase,`ink-${i}`)
      if(!supported)staticStyle(el,'opacity','1')
    }else play(el,[{strokeDashoffset:'1',opacity:.5},{strokeDashoffset:'0',opacity:.5}],phase,`ink-${i}`)
  })
  nodes('[data-motion-packet]').forEach((el,i)=>{
    if(reduced||!supported||svg.dataset.hasEvidence!=='true'||(el.dataset.motionPacket==='route'&&svg.dataset.destination==='wait'))return
    const path=svg.querySelector<SVGPathElement>(`[data-flow="${el.dataset.motionPacket}"]`)
    if(!path)return
    const length=path.getTotalLength(),frames=Array.from({length:9},(_,n)=>{
      const p=path.getPointAtLength(length*n/8)
      return {transform:`translate(${p.x}px, ${p.y}px)`,opacity:n===0||n===8?0:1,offset:n/8}
    })
    play(el,frames,el.dataset.motionPacket==='route'?2:0,`packet-${i}`)
  })
  nodes('[data-motion-focus]').forEach((el,i)=>{
    const ability=el.dataset.motionFocus==='ability'
    play(el,[{opacity:ability?0:.72},{opacity:1}],ability?1:2,`focus-${i}`)
    if(!supported)staticStyle(el,'opacity','1')
  })
  void Promise.allSettled(animations.map(a=>a.finished)).then(()=>{if(!cancelled&&svg.isConnected)svg.dataset.motionState='complete'})
  return ()=>{cancelled=true;animations.forEach(a=>a.cancel());restore.forEach(fn=>fn())}
}

/** Shared facts; Remotion stays frame-driven, while the actual app opts into native motion. */
export function GoalEvidenceGraph({model:m,focus=1,progress=1,compact=false,liveMotion=false}:{model:GoalEvidenceModel;focus?:number;progress?:number;compact?:boolean;liveMotion?:boolean}){
  const ref=useRef<SVGSVGElement>(null),id=useId().replace(/:/g,'')
  const stopped=m.waiting||!m.matches||(!m.book&&m.route!=='next')||!!(m.check&&m.fresh.n===0)
  const destination=stopped?'wait':m.route==='adjust'?'method':m.route==='next'?'next':'book'
  const right=destination==='wait'?'추가 근거 대기':destination==='method'?'방법 검토':destination==='next'?(m.targetName??'다음 근거 확인'):m.lesson?`${m.lesson.unitNo}단원 ${m.lesson.lessonNo}꼭지`:'교재 차례 확인'
  const rows=m.matches?m.focusSheets.slice(-2):[],recent=m.focusSheets.length>rows.length
  const subtitle=destination==='book'?m.book?.title.split('—').at(-1)?.trim()??right:right
  const motionKey=JSON.stringify([m.focus?.cell,m.route,destination,m.book?.id,m.targetCell,rows.map(r=>[r.at,r.rows])])
  useEffect(()=>{
    if(!liveMotion||!ref.current)return
    const svg=ref.current,reduced=window.matchMedia('(prefers-reduced-motion: reduce)'),small=window.matchMedia('(max-width: 640px)')
    let stop=()=>{}
    const restart=()=>{
      stop()
      if(small.matches!==compact){svg.dataset.motionState='hidden';return}
      const style=getComputedStyle(svg),raw=style.getPropertyValue('--dur-fast').trim()
      const duration=Number.parseFloat(raw)*(raw.endsWith('ms')?1:1000)
      stop=startEvidenceMotion(svg,{duration:Number.isFinite(duration)?duration:0,easing:style.getPropertyValue('--ease-out-quint').trim()||'linear',reduced:reduced.matches})
    }
    restart();reduced.addEventListener('change',restart);small.addEventListener('change',restart)
    return ()=>{stop();reduced.removeEventListener('change',restart);small.removeEventListener('change',restart)}
  },[liveMotion,compact,motionKey])
  const packet=(flow:string,color:string)=><circle aria-hidden="true" data-motion-packet={flow} cx="0" cy="0" r="4" fill={color} opacity="0"/>
  const shared={ref,'data-testid':'goal-evidence-graph','data-route':m.route,'data-stopped':String(stopped),'data-destination':destination,'data-live-motion':String(liveMotion),'data-motion-cell':m.focus?.cell??'none','data-has-evidence':String(rows.length>0),'data-motion-state':liveMotion?'idle':'static'}
  if(compact)return <svg {...shared} viewBox="0 0 360 307" role="img" aria-label={`응답지 → ${m.name??'분석 대기'} → ${subtitle}`} style={{width:'100%',height:'auto'}}>
    <rect x="29" y="16" width="98" height="60" rx="8" fill="var(--bg,#fff)" stroke="var(--bd,#d5d3ce)"/>
    {rows.flatMap((r,i)=>r.rows.slice(0,6).map((good,j)=>{
      const x=38+j*14,y=27+i*23,flow=`source-${i}-${j}`,color=good?'#2E7D5A':'#9C3A30'
      return <g key={flow}><path data-flow={flow} data-motion-ink="source" d={`M${x+5} ${y+7}C130 ${y+7} 105 131 138 131`} fill="none" stroke={color} strokeWidth="1" opacity=".22" pathLength="1" strokeDasharray="1" strokeDashoffset={1-progress}/><g data-motion-source><rect x={x} y={y} width="11" height="14" rx="2" fill={good?'#e1eee7':'#f6e5e0'}/><text x={x+5} y={y+11} textAnchor="middle" fill={color} fontSize="12">{good?'✓':'×'}</text></g>{liveMotion&&packet(flow,color)}</g>
    }))}
    <text x="78" y="101" textAnchor="middle" fill="currentColor" fontSize="16">{recent?'최근':'응답지'} {rows.length}회</text>
    <g opacity={focus===1?1:.8}><rect x="138" y="107" width="142" height="69" rx="15" fill="var(--bg,#fff)" stroke="currentColor" strokeWidth="2"/><text x="209" y="135" textAnchor="middle" fill="currentColor" fontSize="19" fontWeight="700">{m.name??'분석 대기'}</text><text x="209" y="159" textAnchor="middle" fill="currentColor" fontSize="17">{m.focus?`${m.focus.status.correct}/${m.focus.status.n}`:'자료 없음'}</text></g>
    {liveMotion&&<rect data-motion-focus="ability" x="135" y="104" width="148" height="75" rx="18" fill="none" stroke="var(--p,#555)" strokeWidth="3" opacity="0"/>}
    <path data-flow="route" data-motion-ink="route" d={`M255 176C255 210 205 225 ${stopped?183:destination==='method'?116:destination==='next'?113:112} 225`} fill="none" stroke="currentColor" strokeWidth="2.5" strokeDasharray={stopped?'.02 .03':'1'} pathLength="1" strokeDashoffset={1-progress} opacity={progress}/>
    {liveMotion&&packet('route','currentColor')}
    <g data-motion-focus="destination">
      {stopped?<circle cx="175" cy="225" r="8" fill="var(--bg,#fff)" stroke="currentColor" strokeWidth="2"/>:destination==='next'?<circle cx="85" cy="220" r="28" fill="var(--p-light,#eee9f8)" stroke="currentColor"/>:destination==='method'?<rect x="36" y="192" width="80" height="53" rx="10" fill="var(--p-light,#eee9f8)" stroke="currentColor"/>:<path d="M38 188L81 180L112 193V242L81 235L38 243Z M81 180V235" fill="var(--p-light,#eee9f8)" stroke="currentColor"/>}
      <text x="180" y="268" textAnchor="middle" fill="currentColor" fontSize="16" fontWeight="650">{subtitle.length>22?`${subtitle.slice(0,22)}…`:subtitle}</text>
      {!stopped&&<text x="180" y="292" textAnchor="middle" fill="currentColor" fontSize="15">{destination==='method'?'근거부터 짚는 방법 검토':destination==='book'?right:'가중 점검 뒤 다음 근거'}</text>}
    </g>
  </svg>
  return <svg {...shared} viewBox="0 0 960 218" role="img" aria-labelledby={`${id}-title`} style={{width:'100%',height:'auto',overflow:'visible'}}>
    <title id={`${id}-title`}>{`${rows.map(s=>`${s.date} ${s.correct}/${s.n}`).join(', ')} → ${m.name??'분석 대기'} → ${right}. ${m.nextLabel}`}</title>
    {rows.flatMap((sheet,i)=>sheet.rows.slice(0,12).map((good,j)=>{
      const x=61+j%6*18,y=66+i*44+Math.floor(j/6)*16,flow=`source-${i}-${j}`,color=good?'#2E7D5A':'#9C3A30'
      return <g key={flow} opacity={progress}><path data-flow={flow} data-motion-ink="source" d={`M${x+6} ${y+5}C245 ${y+5} 265 96 375 96`} fill="none" stroke={color} strokeWidth="1" opacity=".22" pathLength="1" strokeDasharray="1" strokeDashoffset={1-progress}/><g data-motion-source><rect x={x} y={y} width="12" height="12" rx="3" fill={good?'#e1eee7':'#f6e5e0'} stroke={color}/><text x={x+6} y={y+10} fontSize="10" textAnchor="middle" fill={color}>{good?'✓':'×'}</text></g>{liveMotion&&packet(flow,color)}</g>
    }))}
    <g opacity={focus===0?1:.72}><path d="M43 39H190V169H43Z M52 31H199V161H52Z" fill="none" stroke="var(--bd,#d5d3ce)"/><text x="120" y="197" textAnchor="middle" fill="currentColor" fontSize="17">{rows.length?`${recent?'최근':'분석 응답지'} ${rows.length}회`:'응답지 근거 확인 전'}</text></g>
    <g opacity={focus===1?1:.72}><rect x="375" y="47" width="210" height="100" rx="20" fill="var(--bg,#fff)" stroke="var(--t1,#252420)" strokeWidth="2"/><text x="480" y="86" textAnchor="middle" fill="currentColor" fontSize="22" fontWeight="700">{m.name??'목표·응답지 필요'}</text><text x="480" y="119" textAnchor="middle" fill="currentColor" fontSize="21">{m.focus?`${m.focus.status.correct} / ${m.focus.status.n}`:'자료 대기'}</text><text x="480" y="197" textAnchor="middle" fill="currentColor" fontSize="17">{m.focus?`${m.focus.step}등급 준비 · 난도 ${m.focus.status.level}`:'아직 능력을 판정하지 않음'}</text></g>
    {liveMotion&&<rect data-motion-focus="ability" x="371" y="43" width="218" height="108" rx="24" fill="none" stroke="var(--p,#555)" strokeWidth="3" opacity="0"/>}
    <path data-flow="route" data-motion-ink="route" d={`M585 96C650 96 665 96 ${stopped?703:destination==='next'?795:destination==='method'?766:780} 96`} fill="none" stroke="currentColor" strokeWidth="3" strokeDasharray={stopped?'.02 .03':'1'} pathLength="1" strokeDashoffset={1-progress} opacity={progress}/>
    {liveMotion&&packet('route','currentColor')}
    <g data-motion-focus="destination" opacity={focus===2?1:.72}>
      {stopped?<><circle cx="716" cy="96" r="13" fill="var(--bg,#fff)" stroke="currentColor" strokeWidth="2"/><path d="M710 96H722" stroke="currentColor" strokeWidth="2"/></>:destination==='next'?<circle cx="842" cy="88" r="48" fill="var(--p-light,#eee9f8)" stroke="currentColor"/>:destination==='method'?<rect x="766" y="47" width="150" height="100" rx="16" fill="var(--p-light,#eee9f8)" stroke="currentColor"/>:<><path d="M780 36L856 23L903 42V142L856 125L780 140Z" fill="var(--p-light,#eee9f8)" stroke="currentColor" strokeWidth="1.5"/><path d="M856 23V125M780 36L825 53V155L903 142M795 69L817 76M795 83L817 90" fill="none" stroke="currentColor"/></>}
      <text x={stopped?782:842} y="181" textAnchor="middle" fill="currentColor" fontSize="18" fontWeight="650">{right}</text><text x={stopped?782:842} y="207" textAnchor="middle" fill="currentColor" fontSize="15">{destination==='method'?'근거부터 짚는 방법':destination==='next'?'가중 점검 뒤 다음 근거':stopped?'확인 전에는 선을 잇지 않아요':'실제 읽기 행동으로 연결'}</text>
    </g>
  </svg>
}
