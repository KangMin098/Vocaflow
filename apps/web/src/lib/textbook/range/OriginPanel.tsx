'use client'
import {useState} from 'react'
import {attach,reconcile,type OriginRecord} from './origin-links'

const control='rounded-md border border-[var(--bd)] px-3 py-2 min-h-11 max-w-full disabled:opacity-50'
type Link=ReturnType<typeof attach>[number]
export function OriginPanel({records,download}:{records:OriginRecord[];download:(data:unknown)=>void}){
 const [checks,setChecks]=useState<ReturnType<typeof reconcile>>()
 const [links,setLinks]=useState<Link[]>([])
 const [kind,setKind]=useState(1)
 const [selected,setSelected]=useState<number[]>([])
 const [busy,setBusy]=useState(false)
 const [msg,setMsg]=useState('')
 const [type,setType]=useState<'source'|'rights'>('rights')
 const [missing,setMissing]=useState(false)
 const record=records.find(r=>r.id===kind)!
 const rows=record.originUnits.map((u,i)=>{
  const proofs=checks?.get(kind+'-'+(i+1))
  const queued=links.filter(x=>x.kind===kind&&x.unit===i+1)
  return {...u,n:i+1,proofs,queued}
 }).filter(u=>!missing||!u.proofs?.some(x=>x.type===type))
 const count=(key:string)=>Array.from(checks?.values()??[]).filter(group=>group.some(link=>link.type===key)).length
 function clear(){setSelected([]);setMsg('')}
 async function read(file:File,report:boolean){
  setBusy(true);setMsg('')
  try{
   if(!file.size||file.size>(report?16:128)*1024*1024)throw Error()
   if(report){
    const next=reconcile(records,JSON.parse((await file.text()).replace(/^\uFEFF/,'')))
    setChecks(next);clear();setMsg('현재 원고와 단원별 해시가 일치합니다.')
    return
   }
   const digest=await crypto.subtle.digest('SHA-256',await file.arrayBuffer())
   const hash=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('')
   const batch=attach(record,selected,type,file.name,hash)
   if(links.some(l=>l.file.toLowerCase()===file.name.toLowerCase()&&l.sha256!==hash)){
    setMsg('같은 이름의 다른 파일이 있습니다. 파일명을 구분하세요.');return
   }
   const fresh=batch.filter(b=>!links.some(l=>l.kind===b.kind&&l.unit===b.unit&&l.sha256===hash&&l.type===type)&&
    !checks?.get(b.kind+'-'+b.unit)?.some(l=>l.sha256===hash&&l.type===type))
   setLinks([...links,...fresh]);setSelected([]);setMsg('새 연결 '+fresh.length+'건을 내보내기 목록에 추가했습니다.')
  }catch{
   if(report){setChecks(undefined);setMissing(false);setSelected([])}
   setMsg(report?'전체 44종의 판본과 단원 정보가 일치하는 origin.json을 선택하세요.':'파일명, 확장자, 용량과 선택한 단원을 확인하세요.')
  }finally{setBusy(false)}
 }
 return <details className="rounded-lg border p-3">
  <summary className="cursor-pointer font-semibold">원문·이용 권리 증빙 연결</summary>
  <p className="my-2 text-sm">내장 원고 기준입니다. 이 화면에서 선택한 파일은 브라우저에서만 읽습니다. 해시 연결은 이용 허락이나 발행 승인을 의미하지 않습니다.</p>
  <fieldset disabled={busy} className="grid min-w-0 gap-3">
   <label>기존 대조 기록 불러오기 <input className="max-w-full" aria-label="기존 대조 기록" type="file" accept=".json" onChange={e=>{
    const file=e.target.files?.[0];e.target.value='';if(file)void read(file,true)
   }}/></label>
   <p>{checks?('전체 '+checks.size+'단원 · 원문 연결 '+count('source')+' · 권리 증빙 연결 '+count('rights')):'기존 기록 미확인 · origin.json을 선택하면 누락 단원을 찾을 수 있습니다.'}</p>
   <div className="flex flex-wrap gap-2">
    <select aria-label="증빙 교재" className={control} value={kind} onChange={e=>{setKind(Number(e.target.value));clear()}}>
     {records.map(r=><option key={r.id} value={r.id}>{r.id}. {r.name}</option>)}
    </select>
    <select aria-label="증빙 구분" className={control} value={type} onChange={e=>{setType(e.target.value==='source'?'source':'rights');clear()}}>
     <option value="rights">이용 권리</option><option value="source">원문</option>
    </select>
    <label><input type="checkbox" checked={missing} disabled={!checks} onChange={e=>{setMissing(e.target.checked);clear()}}/> 기존 기록에서 미연결만</label>
   </div>
   <label><input type="checkbox" disabled={!rows.length} checked={!!rows.length&&rows.length===selected.length}
    onChange={e=>setSelected(e.target.checked?rows.map(r=>r.n):[])}/> 표시된 {rows.length}단원 전체 선택</label>
   <div className="grid max-h-64 gap-2 overflow-auto">
    {rows.map(r=><label key={r.n} className="rounded border p-2 text-sm">
     <input type="checkbox" checked={selected.includes(r.n)} onChange={e=>setSelected(e.target.checked?[...selected,r.n]:selected.filter(i=>i!==r.n))}/> {r.title}
     {r.proofs&&<span> · 원문 {r.proofs.filter(p=>p.type==='source').length} · 권리 {r.proofs.filter(p=>p.type==='rights').length}</span>}
     {!!r.queued.length&&<span> · 추가 {r.queued.length}건</span>}
    </label>)}
   </div>
   <label>선택 {selected.length}단원에 증빙 연결 <input className="max-w-full" type="file" aria-label="증빙 파일" disabled={!selected.length}
    accept=".pdf,.png,.jpg,.jpeg,.txt,.md,.json,.csv,.docx,.hwp,.hwpx" onChange={e=>{
     const file=e.target.files?.[0];e.target.value='';if(file)void read(file,false)
    }}/></label>
   <p className="text-sm">파일당 최대 128MB입니다. 적용 범위를 확인해 해당 단원만 선택하세요. 파일명과 해시가 목록에 기록됩니다. 내보내기 전에 화면을 닫으면 새 연결은 저장되지 않습니다.</p>
   <p role="status">{busy?'파일 확인 중…':msg}</p>
   {links.length>0&&<details><summary>추가 목록 확인</summary><div className="max-h-52 overflow-auto">
    {links.map(l=><p key={[l.kind,l.unit,l.type,l.sha256].join('-')}>{l.kind}번 {l.unit}단원 · {l.type==='rights'?'권리':'원문'} · {l.file}
     <button type="button" className={control} onClick={()=>setLinks(links.filter(x=>x!==l))}>제외</button></p>)}
   </div></details>}
   <button type="button" className={control} disabled={!links.length} onClick={()=>download({schema:'origin-links/1',links,publication:false})}>새 증빙 연결 {links.length}건 받기</button>
   <p className="text-sm">받은 origin-links.json과 증빙 파일을 같은 폴더에 보관하세요. full-origin.py 실행 시 각 목록에 --evidence 옵션을 한 번씩 사용하면 기존 기록에 합쳐 검증합니다.</p>
  </fieldset>
 </details>
}
