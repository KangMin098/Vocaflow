'use client'

import {useState} from 'react'
import type {Unit} from './types'

const forms=['A','B'] as const
type Form=typeof forms[number]
type Marks=Record<string,boolean|undefined>
const key=(i:number,form:Form,j:number)=>i+'-'+form+'-'+j
function score(values:(boolean|undefined)[]){
 const count=values.filter(v=>v!==undefined).length
 return count?values.filter(Boolean).length+' / '+count+'점':'미채점'
}

export function SightPractice({units}:{units:Unit[]}){
 if(!units.length||units.some(u=>u.id!==7||u.headwords?.length!==2))return null
 // A new edition must not inherit another edition's scores.
 const edition=JSON.stringify(units.map(u=>[u.headwords,u.a.answer,u.b.answer]))
 return <Sheet key={edition} units={units}/>
}

function Sheet({units}:{units:Unit[]}){
 const [index,setIndex]=useState(0)
 const [marks,setMarks]=useState<Marks>({})
 const [reviewed,setReviewed]=useState<Record<string,boolean>>({})
 const unit=units[index]
 if(!unit)return null
 const queue=new Map<string,{word:string;origins:string[]}>()
 const totals:{A:(boolean|undefined)[];B:(boolean|undefined)[]}={A:[],B:[]}
 // Visit the first word of every unit before revisiting the same pair.
 for(const j of [0,1]){
  units.forEach((u,i)=>{
   const word=u.headwords?.[j]
   if(!word)return
   const id=word.toLowerCase()
   for(const form of forms){
    const mark=marks[key(i,form,j)]
    totals[form].push(mark)
    if(mark!==false)continue
    const entry=queue.get(id)??{word,origins:[] as string[]}
    entry.origins.push((i+1)+'단원 '+form+'형')
    queue.set(id,entry)
   }
  })
 }
 const pending=Array.from(queue).filter(([id])=>!reviewed[id])
 const next=pending[0]?.[1]
 return <details className="my-3 rounded-lg border p-3">
  <summary className="cursor-pointer font-semibold">교사용 · 받아쓰기 A·B 채점표 열기 (목표 낱말과 정답 노출)</summary>
  <p className="my-2 text-sm">학생이 두 평가를 마친 뒤 교사 화면에서만 열어 주세요. 처음 제출한 답에서 목표 낱말의 철자가 맞으면 1점, 틀리거나 빠지면 0점입니다. 미채점은 집계에서 제외합니다.</p>
  <p className="mb-3 text-sm">입력 실수만 고치고 재시험 결과로 바꾸지 마세요. 기록은 현재 화면에만 남으며 새로고침하거나 판본을 닫으면 사라집니다.</p>
  <label className="mb-3 flex flex-wrap items-center gap-2">채점 단원
   <select aria-label="채점 단원" className="min-h-11 max-w-full rounded border bg-transparent px-2" value={index+1} onChange={e=>setIndex(Number(e.target.value)-1)}>
    {units.map((u,i)=><option key={i} value={i+1}>{i+1}단원 · {u.title}</option>)}
   </select>
  </label>
  <div className="grid gap-3 md:grid-cols-2">
   {forms.map(form=>{
    const words=unit.headwords??[]
    return <fieldset key={form} className="min-w-0 rounded border p-3">
     <legend>평가 {form}</legend>
     <p className="mb-3 text-sm">정답 · <span lang="en">{form==='A'?unit.a.answer:unit.b.answer}</span></p>
     {words.map((word,j)=>{
      const k=key(index,form,j)
      const mark=marks[k]
      return <label key={k} className="mb-2 flex flex-wrap items-center justify-between gap-2">
       <span>낱말 {j+1} · <b lang="en">{word}</b></span>
       <select aria-label={form+'형 낱말 '+(j+1)} className="min-h-11 rounded border bg-transparent px-2" value={mark===undefined?'':mark?'1':'0'} onChange={e=>{
        const v=e.target.value
        setMarks(old=>({...old,[k]:v===''?undefined:v==='1'}))
        if(v==='0')setReviewed(old=>({...old,[word.toLowerCase()]:false}))
       }}>
        <option value="">미채점</option><option value="1">1점 · 정답</option><option value="0">0점 · 오답</option>
       </select>
      </label>
     })}
     <div aria-live="polite">
      <p>이 단원 {score(words.map((_,j)=>marks[key(index,form,j)]))}</p>
      <p>{form}형 누적 {score(totals[form])}</p>
     </div>
    </fieldset>
   })}
  </div>
  <section aria-label="오답 교차 복습" className="mt-3 rounded border p-3">
   <h3 className="font-semibold">오답 교차 복습</h3>
   <p className="my-2 text-sm">한 번이라도 틀린 낱말만 모아 단원을 섞습니다. 같은 낱말은 한 번만 표시합니다. 연습 완료 표시는 최초 점수와 별개입니다.</p>
   <div aria-live="polite">
    <p>복습 대기 {pending.length}개 · 전체 오답 낱말 {queue.size}개</p>
    {next?<p>다음 연습 · <b lang="en">{next.word}</b>를 넣어 새 문장을 읽어 주세요. 학생은 화면을 보지 않고 낱말을 쓴 뒤 원래 철자와 비교합니다. 이틀 뒤 다른 문장으로 다시 확인하세요.</p>
     :<p>{queue.size?'오늘 연습을 마쳤습니다. 이틀 뒤 새 문장으로 확인하세요.':'채점한 낱말 중 복습할 오답이 없습니다.'}</p>}
   </div>
   <ul>
    {Array.from(queue).map(([id,{word,origins}])=><li key={id}>
     <label className="flex min-h-11 flex-wrap items-center gap-2">
      <input type="checkbox" aria-label={word+' 연습 완료'} checked={!!reviewed[id]} onChange={e=>{
       const checked=e.target.checked
       setReviewed(old=>({...old,[id]:checked}))
      }}/>
      <b lang="en">{word}</b><span>{origins.join(', ')}</span><span>{reviewed[id]?'연습 완료':'대기'}</span>
     </label>
    </li>)}
   </ul>
  </section>
 </details>
}
