'use client'

import { useState } from 'react'
import { orderDraft, rangePlan, type Input, type Exposure, type Outcome } from './range-plan'
import type { Unit } from './types'

type Props={unit:Unit;digest:string}
export function RangePlan(props:Props){
  return <Planner key={props.digest} {...props}/>
}
export default RangePlan

function Planner({unit,digest}:Props){
  const [input,set]=useState<Input>({start:'',outcome:'pending',reason:false,hint:false,exposure:{A:'unknown',B:'unknown'}})
  const [warning,show]=useState('')
  const plan=/^\d{4}-\d{2}-\d{2}$/.test(input.start)?rangePlan(unit,input):null
  const update=(part:Partial<Input>)=>{show('');set(prev=>({...prev,...part}))}
  async function save(){
    try{
      const data=await orderDraft(unit,digest,input)
      const link=document.createElement('a')
      link.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
      link.download='everyen-review-'+unit.id+'-'+digest.slice(0,10)+'.json'
      link.click()
      setTimeout(()=>URL.revokeObjectURL(link.href),1000)
      show('초안 다운로드를 요청했습니다. 주문은 제출되지 않았습니다.')
    }catch{show('판본 해시와 브라우저의 암호화 기능을 확인해 주세요.')}
  }
  const field='min-h-11 rounded border bg-transparent px-2'
  return <details className="my-3 rounded-lg border p-3">
    <summary className="cursor-pointer font-semibold">다음 연습과 7일·30일 복습 계획</summary>
    <div className="mt-3 grid gap-3 text-sm">
      <p>이 화면에서만 계산합니다. 학습 기록이나 숙달 상태를 저장하지 않습니다. 판본 {digest.slice(0,12)}</p>
      <label>지도 연습 시작일 <input className={field} type="date" min="1900-01-01" max="9999-11-30" value={input.start} onChange={e=>update({start:e.target.value})}/></label>
      <label>첫 응답 <select className={field} value={input.outcome} onChange={e=>update({outcome:e.target.value as Outcome})}>
        <option value="pending">아직 확인하지 않음</option><option value="correct">정답 또는 수행 기준 충족</option><option value="wrong">오답 또는 보완 필요</option></select></label>
      <label><input type="checkbox" checked={input.reason} onChange={e=>update({reason:e.target.checked})}/> 근거나 수행을 직접 확인함</label>
      <label><input type="checkbox" checked={input.hint} onChange={e=>update({hint:e.target.checked})}/> 힌트 또는 시범을 사용함</label>
      <p>이전 판본과 번안도 포함해 확인하세요. 지문·그림을 보거나 음원을 들었다면 노출입니다. 미확인 자료도 복습 배정에서 제외합니다.</p>
      {(['A','B'] as const).map(slot=><label key={slot}>{slot}형 <select className={field} value={input.exposure[slot]} onChange={e=>update({exposure:{...input.exposure,[slot]:e.target.value as Exposure}})}>
        <option value="unknown">노출 이력 미확인</option><option value="seen">이미 접함</option><option value="clear">미노출 확인</option></select></label>)}
      {plan?<div aria-live="polite"><p>{plan.next}</p>{plan.reviews.map(r=><p key={r.days}>{r.days}일 뒤 · {r.date} · {r.form}</p>)}
      {plan.shortage>0&&<button type="button" className={field} onClick={save}>새 문항 {plan.shortage}개 제작 주문 초안 받기 (JSON)</button>}</div>:<p>시작일을 선택하면 복습 일정을 계산합니다.</p>}
      <p role="status">{warning}</p>
    </div>
  </details>
}
