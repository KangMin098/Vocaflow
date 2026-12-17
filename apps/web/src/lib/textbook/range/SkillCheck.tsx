'use client'

import { useState } from 'react'
import type {Unit} from './types'

const grids:Partial<Record<number,readonly string[]>>={
 15:['인과 요약','내용 이해'],
 13:['정보 정리','교과 어휘'],
 16:['내용과 근거','문맥 어휘','문법 적용'],
 22:['제목 선택','근거 인용'],
}
const practice:Record<string,string>={
 '인과 요약':'인물의 문제와 선택, 그 결과를 화살표로 이은 뒤 한 문장으로 말하세요.',
 '내용 이해':'답과 관련된 행동이나 대사를 글에서 찾아 자기 말로 바꿔 보세요.',
 '정보 정리':'비어 있거나 잘못 채운 칸의 근거만 찾아 표를 다시 그리세요.',
 '교과 어휘':'글에 나온 대상을 그림으로 그리고 알맞은 영어 낱말을 붙이세요.',
 '내용과 근거':'답을 지지하는 문장을 골라 원인과 결과에 밑줄을 그으세요.',
 '문맥 어휘':'문장 속 낱말을 뜻이 같은 쉬운 표현으로 바꾸고 앞뒤 뜻을 확인하세요.',
 '문법 적용':'예문에서 바뀐 부분을 찾고 다른 주어나 시제로 새 문장을 만드세요.',
 '제목 선택':'각 보기에서 본문보다 넓거나 좁은 단어를 표시하세요.',
 '근거 인용':'제목의 핵심을 직접 뒷받침하는 문장 전체를 인용하세요.',
}
type Form='A'|'B'
type Marks=Record<string,boolean|undefined>
const key=(form:Form,i:number,name:string)=>form+'-'+i+'-'+name

export function SkillCheck({units,index}:{units:Unit[];index:number}){
 const [marks,setMarks]=useState<Marks>({})
 const unit=units[index]
 const names=unit&&grids[unit.id]
 if(!names)return null
 return <details className="my-3 rounded-lg border p-3">
  <summary className="cursor-pointer font-semibold">평가 A·B 영역별 채점</summary>
  <p className="my-2 text-sm">{index+1}단원 · {unit.title} · 답안과 해설을 확인하고 영역마다 1점 또는 0점을 선택하세요. 미채점은 집계에서 제외합니다. 판본을 닫으면 기록이 사라집니다.</p>
  <div className="grid gap-3 md:grid-cols-2">
   {(['A','B'] as const).map(form=>{
    const missing=names.filter(n=>marks[key(form,index,n)]===false)
    const complete=names.every(n=>marks[key(form,index,n)]!==undefined)
    return <fieldset key={form} className="rounded border p-3">
     <legend>평가 {form}</legend>
     {names.map(n=>{
      const k=key(form,index,n)
      const all=units.map((_,i)=>marks[key(form,i,n)]).filter(v=>v!==undefined)
      return <label key={k} className="mb-2 flex flex-wrap items-center justify-between gap-2">
       <span>{n}</span>
       <select aria-label={form+'형 '+n} className="min-h-11 rounded border bg-transparent px-2" value={marks[k]===undefined?'':marks[k]?'1':'0'} onChange={e=>{
        const v=e.target.value
        setMarks(old=>({...old,[k]:v===''?undefined:v==='1'}))
       }}>
        <option value="">미채점</option><option value="1">1점 · 충족</option><option value="0">0점 · 보완</option>
       </select>
       <small>누적 {all.length?all.filter(Boolean).length+' / '+all.length:'없음'}</small>
      </label>
     })}
     <div aria-live="polite">
      <p>{complete?'이 단원 '+(names.length-missing.length)+' / '+names.length+'점':'이 단원 채점 중'}</p>
      {missing.map(n=><p key={n} className="mt-2 text-sm"><b>{n}</b> · {practice[n]}</p>)}
      {complete&&!missing.length&&<p>모두 충족했습니다. 새 글에서도 혼자 해결하는지 확인하세요.</p>}
     </div>
    </fieldset>
   })}
  </div>
  <p className="mt-2 text-sm">누적 값은 이 판본에서 해당 영역을 충족한 단원 수와 채점한 단원 수입니다. A형과 B형은 따로 집계합니다. 이 기록은 학습 성과 비교에 사용되지 않습니다.</p>
 </details>
}
