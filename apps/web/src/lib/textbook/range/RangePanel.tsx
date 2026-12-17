'use client'
import { useState } from 'react'
import { FullPanel } from './FullPanel'
import { RangePlan } from './RangePlan'
import { StudioStudy } from '../StudioStudy'
import { catalog } from './catalog'
import type { Verdict } from './range'
import type { Unit } from './types'

const kinds=['student','teacher','a','b'] as const
type Book=Record<typeof kinds[number],string>&{unit:Unit;profile:typeof catalog[number];hash:string;results:Verdict;volume:{minimum:number;gaps:string[];requirements:string[]}}
const btn='rounded-md border border-[var(--bd)] px-3 py-2 min-h-11 disabled:opacity-50'
export function RangePanel(){
 const [id,setId]=useState(''),[busy,setBusy]=useState(false),[msg,setMsg]=useState('')
 const [books,setBooks]=useState<Book[]>([]),[index,setIndex]=useState(0),[mode,setMode]=useState<typeof kinds[number]>('student')
 const [choice,setChoice]=useState(0)
 const book=books[index]
 async function post(action:string,bank?:unknown){
  const res=await fetch('/api/admin/csat/local-production',{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({action:'studio.range.'+action,id,bank,ids:choice?[choice]:undefined,kind:book?.unit.id})})
  const data=await res.json()
  if(!res.ok)throw Error(data.error==='studio_self'?'다른 관리자가 반영해야 합니다.':'판본 ID·검수 기록·통과 상태를 확인하세요. '+data.error)
  return data
 }
 async function run(action:string,bank?:unknown){
  setBusy(true);setBooks([]);setIndex(0);setMode('student');setMsg('처리 중…')
  try{
   const data=await post(action,bank)
   if(action==='create'){setId(data.id);setMsg('제작 완료 · 아래 검수 명령을 실행하세요.')}
   if(action==='accept')setMsg(data.status==='pass'?'검수 통과 · 열기 가능':data.results.filter((v:Verdict)=>v.checks.some(x=>x!=='pass')).map((v:Verdict&{id:number})=>v.id+' '+v.reason).join('\n'))
   if(action==='preview'){setBooks(data.books);setMsg('검수 통과 · '+data.books.length+'종 · 발행 및 시장 우위 미확정')}
  }catch(e){setMsg(String(e))}finally{setBusy(false)}
 }
 return <section aria-label="44종 제작실" className="grid min-w-0 gap-3 rounded-xl border border-[var(--bd)] p-4">
  <FullPanel />
  <h3 className="font-bold text-lg">44종 제작실 · 학습과 평가 분리</h3>
  <p>유아부터 대입까지 자체 모의 단원을 제작합니다. 같은 원고를 다시 만들면 같은 문항이 나옵니다. 별도 관리자가 Claude Code 검수를 반영한 뒤 학습지·지도안·A/B형과 비교 결과를 열 수 있습니다.</p>
  <div className="flex flex-wrap gap-2">
   <select className={btn+' max-w-full'} aria-label="제작 유형" value={choice} onChange={e=>setChoice(Number(e.target.value))}>
   <option value={0}>전체 44종</option>{catalog.map(p=><option key={p.id} value={p.id}>{p.id} · {p.age} {p.name}</option>)}</select>
   <button type="button" className={btn} disabled={busy} onClick={()=>run('create')}>{choice?'선택 유형 제작':'44종 제작'}</button>
  </div>
  <div className="flex flex-wrap gap-2">
   <input className={btn+' min-w-0 grow'} aria-label="44종 판본 ID" placeholder="44종 판본 ID" value={id} disabled={busy} onChange={e=>{setId(e.target.value.trim());setBooks([]);setMsg('')}}/>
   <button type="button" className={btn} disabled={busy||!id} onClick={()=>run('accept')}>44종 검수 반영</button>
   <button type="button" className={btn} disabled={busy||!id} onClick={()=>run('preview')}>44종 열기</button>
  </div>
  <details><summary className={btn}>Codex 원고 추가 제작</summary>
   <p>직접 작성한 원고만 사용하세요. 원문과 답안은 CLI에서 Claude Code로 전송됩니다. 원천별 관리번호를 기록하고 학습과 A/B 모두 새 문항으로 교체하세요. 한 파일에 유형별 한 단원씩 담습니다.</p>
   {book&&<button type="button" className={btn} onClick={()=>{
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([JSON.stringify({original:false,transfer:'',entries:[{reference:'',unit:book.unit}]},null,2)],{type:'application/json'}))
    a.download='original-'+book.unit.id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
   }}>현재 원고 양식 받기</button>}
   <p>본인 저작·검수 전송을 확인했다면 original을 true로, transfer를 claude-review-only로 설정하세요. 기존 정답·문항이 섞이지 않도록 확인하세요.</p>
   <input type="file" aria-label="자체 원고 가져오기" disabled={busy} accept=".json" onChange={async e=>{
    const file=e.target.files?.[0];e.target.value=''
    if(!file)return
    try{if(file.size>550000)throw Error();await run('create',JSON.parse(await file.text()))}catch{setMsg('원고 JSON 형식 또는 용량을 확인하세요.')}
   }}/>
  </details>
  {/^[a-f0-9-]{36}$/.test(id)&&<code className="break-all">python scripts/textbook/range-review.py {id} --authorized-originals</code>}
  <p role="status" className="whitespace-pre-wrap">{msg}</p>
  {book&&<>
   <select aria-label="검수한 단원" className={btn+' max-w-full'} value={index} onChange={e=>{setIndex(Number(e.target.value));setMode('student')}}>
    {books.map((v,i)=><option key={v.unit.id} value={i}>{v.unit.id} {v.unit.title}</option>)}
   </select>
   <p>{book.profile.name} · 기존 {book.profile.before} → {{direct:'핵심 과제 대응',partial:'부분 대응',absent:'표본 없음'}[book.results.match]}</p>
   <p>{book.results.reason} {book.results.gap}</p>
   <div>{book.profile.refs.map(([n,t,,url])=><a className="mr-3 underline" key={url} href={url} target="_blank" rel="noreferrer">{n} ({t})</a>)}</div>
   <div className="flex flex-wrap gap-2">{kinds.map((v,i)=><button type="button" className={btn} aria-pressed={mode===v} key={v} onClick={()=>setMode(v)}>{['학생용','교사용','독립 A','독립 B'][i]}</button>)}
   <button type="button" className={btn} onClick={()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([book[mode]],{type:'text/html;charset=utf-8'}));a.download=book.unit.id+'-'+mode+'.html';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)}}>현재 자료 저장</button></div>
   <iframe title="단원 판본" sandbox="" className="w-full h-[520px]" srcDoc={book[mode]}/>
   <details><summary className={btn}>정규권 출고 보류 · 편집 목표 {book.volume.minimum}단원</summary>
    <p>{book.volume.requirements.join(' · ')}</p><p>{book.volume.gaps.join(' · ')}</p></details>
   <RangePlan unit={book.unit} digest={book.hash}/>
   <StudioStudy key={book.hash} digest={book.hash} verify={()=>post('study')}/>
  </>}
 </section>
}
