'use client'

import { useState } from 'react'
import type { Lesson } from '@/lib/textbook/studio-lessons'
import type { profiles, routeMatrix } from '@/lib/textbook/studio-catalog'
import { RangePanel } from '@/lib/textbook/range/RangePanel'
import { StudioStudy } from '@/lib/textbook/StudioStudy'
import { StudioLearning } from '@/lib/textbook/StudioLearning'

type Book={kind:number;title:string;student:string;teacher:string}
type Result={exam?:{blueprint:unknown[]};id:string;digest:string;status:string;lessons?:Lesson[];books?:Book[];sources?:unknown;sessions?:number;
  findings?:{kind:number;item:string;reason:string;severity:string}[]}
const button='rounded border border-[var(--bd)] px-3 py-2 min-h-[44px] disabled:opacity-50'
const messages:Record<string,string>={
  studio_self:'다른 관리자 계정에서 검수 결과를 확인하세요.', studio_pending:'검수 실행 기록이 없습니다. 로컬 검수 명령을 먼저 실행하세요.',
  studio_stale:'판본·렌더링이 변경됐습니다. 새로 제작하고 검수하세요.', studio_originals:'직접 제작한 원고와 근거가 필요합니다.',
  studio_receipt:'검수 기록이나 서명에 오류가 있습니다.',studio_unresolved:'보류된 원고가 포함됐습니다. 해당 유형을 수정하세요.',
  studio_not_passed:'별도 관리자가 검수 결과를 확인한 뒤 통과한 판본만 열립니다.',studio_parent:'본인이 만든 이전 판본과 다른 수정본이 필요합니다.',
}
function download(name:string,value:unknown){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([typeof value==='string'?value:JSON.stringify(value,null,2)],{type:name.endsWith('html')?'text/html;charset=utf-8':'application/json'}))
 a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
async function post(action:string,args:Record<string,unknown>={}){
 const r=await fetch('/api/admin/csat/local-production',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'studio.'+action,...args})})
 const data=await r.json()
 if(!r.ok) throw Error(messages[data.error]??('처리 보류 · '+data.error))
 return data
}
export function StudioPanel(){
 const [id,setId]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState('')
 const [catalog,setCatalog]=useState<{profiles:typeof profiles;routes:ReturnType<typeof routeMatrix>}>()
 const [result,setResult]=useState<Result>(),[index,setIndex]=useState(0),[teacher,setTeacher]=useState(false)
 const [reference,setReference]=useState(''),[original,setOriginal]=useState(false),[revision,setRevision]=useState(false)
 const [exam,setExam]=useState('')
 const [papers,setPapers]=useState<Record<string,string>>()
 const [query,setQuery]=useState('')
 async function run(action:string,extra:Record<string,unknown>={},file?:File){
  setBusy(true);setMessage('확인 중…')
  try{
    if(action==='catalog'){setCatalog(await post(action));setMessage('제작 경로를 확인하세요.');return}
    setResult(undefined)
    if(file){
      if(file.size>480000)throw Error('원고는 480KB 이하로 나누세요.')
      const lessons=JSON.parse((await file.text()).replace(/^\uFEFF/,''))
      if(!Array.isArray(lessons))throw Error('원고는 제작 결과와 같은 JSON 배열이어야 합니다.')
      extra={kinds:lessons.map(v=>v.kind),lessons,reference,original,parent:revision?id:null}
    }
    const data:Result=await post(action,action==='create'?extra:{id})
    setExam(JSON.stringify(data.exam??{},null,2));setPapers(undefined);setId(data.id);setResult(data);setIndex(0);setTeacher(false)
    setMessage(data.status==='pass'?'AI 원고 검사 통과 · 로컬 CLI 기록 확인 · 제공자 신원 인증과 실물 승인 별도':data.status==='review_required'||data.status==='draft'?'원고가 준비됐습니다. 검수 후 다른 관리자 계정에 판본 ID를 전달하세요.':'검수 보류 · 지적된 원고를 고쳐 다시 제작하세요.')
  }catch(e){setMessage(e instanceof Error?e.message:'처리 실패')}finally{setBusy(false)}
 }
 const book=result?.books?.[index]
 return <section aria-label="교재 스튜디오" className="grid min-w-0 gap-3 rounded-xl border border-[var(--bd)] p-4 text-sm">
   <h2 className="text-xl font-bold">교재 스튜디오</h2>
   <RangePanel />
   <h3 className="font-bold">기존 12가지 연습</h3>
   <p>비공개 개발용입니다. 자체 제작 원고로 수업 예시를 만듭니다. 로컬 검수 명령을 실행하면 문항과 해설을 외부 Claude Code 검수에 전송합니다. 검수는 대본·문항·해설 기준이며 음성·그림의 실제 전달 품질과 학습 효과는 별도 확인이 필요합니다. 발행·공급·숙달 기록은 생성하지 않습니다.</p>
   <div className="flex flex-wrap gap-2">
    <button className={button} disabled={busy} onClick={()=>run('catalog')}>제작 경로와 개별 유형</button>
    <button className={button+' bg-emerald-800 text-white'} disabled={busy} onClick={()=>run('create')}>12종 제작</button>
   </div>
   {catalog&&<div className="grid gap-2">
    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{catalog.profiles.map(p=><button className={button+' text-left'} disabled={busy} key={p.kind} onClick={()=>run('create',{kinds:[p.kind]})}>
      <b>{p.kind} · {p.name}</b><br/>{p.age} · {p.level} · {p.medium} · 제작</button>)}</div>
    <details><summary className={button}>기존 시리즈 {catalog.routes.length}단계 · 로컬 주문 {catalog.routes.filter(r=>r.local).length}단계</summary>
      <input className={button} aria-label="경로 검색" placeholder="시리즈·레벨·유형" value={query} onChange={e=>setQuery(e.target.value)}/>
      <div className="max-h-80 overflow-auto">{catalog.routes.map(r=>r.series+' '+r.title+' '+r.step+'단계 · V'+r.levels.join('/')+' · '+r.path+' · '+r.reason+' · 공통 '+r.types.join(', ')+' · 미지원 '+r.unavailable.join(', ')).filter(s=>s.toLowerCase().includes(query.toLowerCase())).map(s=><p className="border-b py-2" key={s}>{s}</p>)}</div>
    </details>
   </div>}
   <details><summary className={button}>Codex 수정 원고 가져오기</summary>
    <p>원고 JSON에서 활동·보기·해설과 자료를 함께 편집하세요. 이전 판본의 문제를 수정하는 경우 ID를 먼저 입력하세요.</p>
    <input className={button} value={reference} placeholder="자체 제작 근거와 판본" onChange={e=>setReference(e.target.value)}/>
    <label className="block"><input type="checkbox" checked={original} onChange={e=>setOriginal(e.target.checked)}/> 자체 제작했으며 로컬 편집과 Claude Code 외부 검수 전송을 허용합니다. 개인·타사 자료는 제외합니다.</label>
    <label className="block"><input type="checkbox" checked={revision} onChange={e=>setRevision(e.target.checked)}/> 입력한 판본의 수정판</label>
    <input type="file" accept=".json" disabled={busy||!original||!reference.trim()||(revision&&!id)} onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void run('create',{},f)}}/>
   </details>
   <div className="flex flex-wrap gap-2"><input className={button+' min-w-0 grow'} aria-label="판본 ID" placeholder="판본 ID" value={id} disabled={busy} onChange={e=>{setId(e.target.value.trim());setResult(undefined);setMessage('')}}/>
    {(['resume','accept','preview'] as const).map((a,i)=><button key={a} className={button} disabled={busy||!id} onClick={()=>run(a)}>{['제작 재개','검수 결과 확인','연습 열기'][i]}</button>)}</div>
   <p role="status">{message}</p>
   {result&&<div className="grid min-w-0 gap-2">
    <code className="break-all">SHA-256 · {result.digest}</code>
    {result.lessons&&<div><button className={button} onClick={()=>download('studio-originals.json',result.lessons)}>원고 JSON 받기</button> <button className={button} onClick={()=>download('studio-sources.json',result.sources)}>원문 계보 받기</button></div>}
    {result.lessons&&!book&&<p>저장소 루트에서 허용된 자체 원고만 실행하세요. <code className="break-all">python scripts/textbook/studio-review.py {result.id} --authorized-originals</code></p>}
    {result.findings?.map((f,i)=><p key={i}>{f.kind} · {f.item} · {f.severity} · {f.reason}</p>)}
    {book&&<>
      <div className="flex flex-wrap gap-2"><select className={button} aria-label="연습 선택" value={index} onChange={e=>setIndex(+e.target.value)}>{result.books!.map((b,i)=><option key={b.kind} value={i}>{b.kind} · {b.title}</option>)}</select>
        <button className={button} onClick={()=>setTeacher(!teacher)}>{teacher?'학생용 보기':'교사용 보기'}</button>
        <button className={button} onClick={()=>download('lesson-'+book.kind+(teacher?'-teacher':'-student')+'.html',teacher?book.teacher:book.student)}>현재 HTML 받기</button></div>
      <iframe title="교재 연습" sandbox="allow-scripts" className="h-[560px] w-full border" srcDoc={teacher?book.teacher:book.student}/>
      <StudioLearning key={result.id} run={(history,demand)=>post('plan',{id:result.id,history,demand})}/>
      {!!result.exam?.blueprint.length && <details><summary className={button}>복습 A/B · 학습 문항 재사용, 성취 평가 제외</summary>
        <p>청사진의 범위와 시간을 확인하세요. 두 시험의 실제 난도 동등성과 변경한 조합은 별도 검증 대상입니다.</p>
        <textarea className="w-full border" aria-label="소시험 청사진" rows={9} value={exam} onChange={e=>{setExam(e.target.value);setPapers(undefined)}}/>
        <button className={button} onClick={async()=>{try{const data=await post('exam',{id,options:JSON.parse(exam)});if(data.digest===result.digest)setPapers(data)}catch{setMessage('시험 범위·판본·시간·문항 구성을 다시 확인하세요.')}}}>시험지 구성</button>
        {papers?.digest===result.digest&&['studentA','studentB','teacher'].map((k,i)=><button className={button} key={k} onClick={()=>download(k+'.html',papers[k])}>{['학생 A형','학생 B형','교사용 정답표'][i]} 받기</button>)}
      </details>}
      <StudioStudy key={result.digest} digest={result.digest} verify={()=>post('study',{id:result.id})}/>
    </>}
   </div>}
 </section>
}
