'use client'
import { PictureTrial } from './PictureTrial'
import { useEffect, useState } from 'react'

const labels={pass:'시각 검수 통과',missing:'그림 필요',pending:'검수 대기',hold:'수정 필요'}
type Status=keyof typeof labels
type Row={id:string;topic:string;word:string;meaning:string;cue:string;status:Status;reason?:string}
type Inventory={version:string;entries:Row[]}
type Card={id:string;src?:string}
const control='rounded-md border border-[var(--bd)] bg-transparent px-3 py-2 min-h-11'
async function load(signal:AbortSignal,group?:number,version?:string){
 const response=await fetch('/api/admin/csat/local-production',{method:'POST',signal,headers:{'Content-Type':'application/json'},
  body:JSON.stringify({action:'studio.full.picture',kind:11,group,version})})
 if(!response.ok)throw Error()
 return response.json()
}
export function PictureDraft(){
 const [revision,setRevision]=useState(0)
 const [inventory,setInventory]=useState<Inventory>()
 const [filter,setFilter]=useState('all')
 const [search,setSearch]=useState('')
 const [group,setGroup]=useState(1)
 const [cards,setCards]=useState<Card[]>([])
 const [error,setError]=useState('')
 const rows=inventory?.entries??[]
 const query=search.trim().toLowerCase()
 const matched=rows.filter(r=>(filter==='all'||filter===r.status)&&
  [r.word,r.meaning,r.topic].some(t=>t.toLowerCase().includes(query)))
 const topics=Array.from(new Set(rows.map(r=>r.topic)))
 const groups=topics.map((topic,i)=>({topic,no:i+1,count:matched.filter(r=>r.topic===topic).length})).filter(t=>t.count)
 const current=groups.find(t=>t.no===group)??groups[0]
 const selected=current?.no
 const version=inventory?.version
 useEffect(()=>{
  const ac=new AbortController()
  setError('');setCards([]);setInventory(undefined)
  load(ac.signal).then((data:Inventory)=>{
   if(!ac.signal.aborted)setInventory(data)
  }).catch(()=>{if(!ac.signal.aborted)setError('확장 원고를 불러오지 못했습니다. 로컬 삽화 자료와 관리자 연결을 확인하세요.')})
  return ()=>ac.abort()
 },[revision])
 useEffect(()=>{
  if(!version||!selected)return
  const ac=new AbortController()
  setCards([]);setError('')
  load(ac.signal,selected,version).then(data=>{
   if(!ac.signal.aborted && data.version===version && data.group===selected)setCards(data.cards)
  }).catch(()=>{if(!ac.signal.aborted)setError('판본 또는 검수 기록을 확인할 수 없습니다. 새로고침한 후 다시 확인하세요.')})
  return ()=>ac.abort()
 },[selected,version])
 const queue=matched.filter(r=>r.status!=='pass')
 function exportQueue(){
  const blob=new Blob([JSON.stringify({schema:'picture-work/1',version,publication:false,rows:queue},null,2)],{type:'application/json'})
  const a=document.createElement('a')
  a.href=URL.createObjectURL(blob);a.download='picture-work-'+version?.slice(0,12)+'.json';a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),3000)
 }
 return <section className="grid min-w-0 gap-3 rounded-xl border border-[var(--bd)] p-4" aria-label="그림사전 확장 원고">
  <div className="flex flex-wrap items-center justify-between gap-2">
   <h4 className="text-lg font-bold">그림사전 확장 원고</h4>
   <button type="button" className={control} onClick={()=>setRevision(v=>v+1)}>삽화 현황 새로고침</button>
  </div>
  <p>내부 시안 · 이용 권리 확인 전 출고 보류. 기존 정규권과 별도로 확장판 모의 비교를 준비할 수 있습니다.</p>
  {error&&<p role="alert">{error}</p>}
  {!inventory&&!error&&<p role="status">검수 기록을 불러오는 중입니다.</p>}
  {inventory&&<>
   {rows.length===1000&&topics.length===100&&rows.every(r=>r.status==='pass')&&
    <PictureTrial key={inventory.version} version={inventory.version}/>}
   <p>{topics.length}개 주제 · {rows.length.toLocaleString('ko-KR')}개 표제어 · 판본 {inventory.version.slice(0,12)}</p>
   <div className="flex flex-wrap gap-2">
    {(['all',...Object.keys(labels)] as ('all'|Status)[]).map(k=><button type="button" key={k} aria-pressed={filter===k}
     className={control+' aria-pressed:font-bold aria-pressed:ring-2'} onClick={()=>{setFilter(k);setGroup(1)}}>
     {k==='all'?'전체':labels[k]} {k==='all'?rows.length:rows.filter(r=>r.status===k).length}
    </button>)}
   </div>
   <div className="flex flex-wrap gap-2">
    <input type="search" className={control+' min-w-0 max-w-full'} aria-label="그림사전 검색" placeholder="주제, 영어 또는 뜻" value={search} onChange={e=>{setSearch(e.target.value);setGroup(1)}}/>
    <select aria-label="그림사전 주제" className={control+' max-w-full'} disabled={!current} value={selected??''} onChange={e=>setGroup(Number(e.target.value))}>
     {groups.map(t=><option value={t.no} key={t.no}>{t.no}. {t.topic} · {t.count}개</option>)}
    </select>
    <button className={control+' disabled:opacity-50'} type="button" onClick={exportQueue} disabled={!queue.length}>미완료 작업 {queue.length}개 받기</button>
   </div>
   <p role="status">{current?('검색 결과 '+matched.length+'개 · '+current.topic):'일치하는 표제어가 없습니다.'}</p>
   <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
    {matched.filter(r=>r.topic===current?.topic).map(r=>{
     const src=cards.find(c=>c.id===r.id)?.src
     return <article key={r.id} className="grid content-start gap-1 rounded-lg border border-[var(--bd)] p-3">
      {src&&<div role="img" aria-label={r.word+' 삽화'} className="h-40 rounded-md bg-white bg-contain bg-center bg-no-repeat" style={{backgroundImage:'url('+src+')'}}/>}
      <p><b lang="en">{r.word}</b> · {r.meaning}</p>
      <p className="text-sm">{labels[r.status]} · {r.cue}</p>
      {r.reason&&<details><summary className="cursor-pointer">검수 근거</summary><p className="text-sm">{r.reason}</p></details>}
     </article>
    })}
   </div>
  </>}
 </section>
}
