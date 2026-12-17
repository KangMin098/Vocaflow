'use client'

import { useState } from 'react'

import type { studyPlan } from './studio-learning'

type Plan = ReturnType<typeof studyPlan>
const button='min-h-[44px] rounded border border-[var(--bd)] px-3 py-2 text-left focus-visible:outline focus-visible:outline-2 disabled:opacity-50'
const field='w-full rounded border border-[var(--bd)] bg-[var(--bg)] p-3 text-sm'
const roles={guided_practice:'안내 연습',independent_check:'독립 확인',transfer:'새 문맥 전이',delayed_check:'지연 확인'}
const stringify=(value:unknown)=>JSON.stringify(value,null,2)
const base={kind:1,task:'v.contextual_sense',role:'guided_practice',quantity:3,asOf:'2026-01-01T00:00:00Z'}
const empty={seen:[],attempts:[]}
const messages:Record<string,string>={
  invalid_study_demand:'교재 번호와 연습 단계, 기준 시각을 확인하세요.',
  exposure_unknown:'노출 이력을 확인할 수 없습니다. 조회 실패를 빈 목록으로 바꾸지 마세요.',
  exposure_identity_unknown:'기존 문항을 찾을 수 없습니다. 중복 ID는 교재 번호/문항 ID로 구분하세요.',
  study_lesson_missing:'선택한 자료에 이 번호의 교재가 없습니다.',
  study_task_mismatch:'교재 번호와 학습지도 기능이 일치하지 않습니다.',
  delayed_not_due:'첫 연습 이후 7일이 지나야 지연 확인을 시작할 수 있습니다.',
  map_line_not_unique:'선택한 기능과 단계에 맞는 문항 수요가 한 줄이어야 합니다.',
  invalid_study_attempt:'시도한 교재 번호와 시각을 확인하세요.',
}

export function StudioLearning({run}:{run:(history:unknown,demand:unknown)=>Promise<unknown>}) {
  const [history,setHistory]=useState(stringify(empty))
  const [demand,setDemand]=useState(stringify(base))
  const [plan,setPlan]=useState<Plan>()
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  const [answer,setAnswer]=useState('')
  const clear=()=>{setPlan(undefined);setError('');setAnswer('')}
  function example(kind:number) {
    clear()
    const delayed=kind===6
    const at=new Date(Date.now()-8*86400000).toISOString()
    setDemand(stringify(delayed?{kind,task:'e.evidence_location',role:'delayed_check',quantity:1,asOf:at}:
      kind===4?{kind,task:'e.evidence_location',role:'guided_practice',quantity:2,asOf:at}:
      kind===3?{kind,task:'e.option_correspondence',role:'independent_check',quantity:3,asOf:at}:base))
    setHistory(stringify(delayed?{seen:[],attempts:[{id:'now',response:'1',at,role:'transfer'}]}:empty))
  }
  async function calculate(response?:string) {
    setBusy(true);setError('')
    try {
      const h=JSON.parse(history)
      const d=JSON.parse(demand)
      if(response!==undefined && plan?.items[0]) {
        h.attempts.push({id:plan.kind+'/'+plan.items[0].id,role:plan.role,response,at:new Date().toISOString()})
      }
      const next=await run(h,d) as Plan
      if(next?.scope!=='private_simulation') throw Error('study_response_invalid')
      setHistory(stringify(h));setPlan(next);setAnswer('')
    } catch(e) {
      setPlan(undefined)
      const code=e instanceof Error?e.message:''
      setError(e instanceof SyntaxError?'JSON 형식을 확인하세요.':messages[code]??'수요와 이력, 검수 상태를 확인하세요. 계산 결과를 저장하지 않았습니다.')
    } finally {setBusy(false)}
  }
  const current=plan?.items[0]
  const last=plan?.feedback[plan.feedback.length-1]
  return <section aria-label="학습지도 수요 연습" className="grid min-w-0 gap-3 rounded border border-[var(--bd)] p-4">
    <h3 className="font-bold">학습지도 수요와 부족분 확인</h3>
    <p>검수한 교재로 관리자 화면에서만 연습합니다. 실제 주문, 공급, 숙달 기록은 바뀌지 않습니다.</p>
    <fieldset disabled={busy} className="grid min-w-0 gap-3">
      <legend className="pb-2 font-semibold">예시 선택 시 아래 수요와 이력이 초기화됩니다</legend>
      <div className="flex flex-wrap gap-2">{[[1,'어휘 연습'],[3,'같은 지문 제외'],[4,'답과 근거'],[6,'8일 뒤 재확인']].map(([n,label])=>
        <button type="button" key={n} className={button} onClick={()=>example(Number(n))}>{label}</button>)}</div>
      <details><summary className="cursor-pointer py-2">지도 수요와 노출 이력 입력</summary>
        <p>개인 식별 정보를 넣지 마세요. 지도 수요의 lines를 넣을 때는 kind와 role로 한 줄을 지정하세요. seen은 과제 전 노출 ID, attempts는 시간순 응답입니다. 이력 조회가 실패했다면 read에 error를 넣으세요.</p>
        <label className="block">수요 JSON<textarea className={field} rows={7} value={demand} onChange={e=>{clear();setDemand(e.target.value)}}/></label>
        <label className="block">이력 JSON<textarea className={field} rows={5} value={history} onChange={e=>{clear();setHistory(e.target.value)}}/></label>
      </details>
      <button className={button} type="button" onClick={()=>void calculate()}>{busy?'계산 중…':'재고와 다음 문항 확인'}</button>
      {error&&<p role="alert">{error}</p>}
      {plan&&<>
        <div aria-live="polite" className="grid gap-1">
          <strong>{plan.title} · {roles[plan.role]}</strong>
          <p>요청 {plan.requested} · 처리 {plan.finished} · 남은 후보 {plan.available??'미측정'} · 부족 {plan.shortage??'미측정'}</p>
          {plan.waiting&&<p>{plan.due?'다시 확인할 시각 '+new Date(plan.due).toLocaleString('ko-KR'):'먼저 첫 연습 기록을 확인하세요.'}</p>}
          {plan.pair&&<p>빈칸 {plan.pair.answer?'정답':'오답'} · 근거 {plan.pair.evidence?'정답':'오답'} · 두 조건 {plan.pair.both?'충족':'미충족'}</p>}
          {plan.next&&<p>{plan.next}</p>}
          {last&&<p><b>{last.correct===null?'직접 확인':last.correct?'정답':'다시 살펴보세요'}</b> · {last.explanation}</p>}
        </div>
        {current&&plan.kind!==7&&<div className="grid gap-2 rounded border border-[var(--bd)] p-3">
          <p className="whitespace-pre-wrap" lang="en">{current.passage}</p>
          <strong>{current.stem}</strong>
          {current.choices.length?current.choices.map((choice,i)=>
            <button className={button} type="button" key={i} onClick={()=>void calculate(String(i+1))}>{i+1}. {choice}</button>):
            current.manual?<p>교사용 기준표와 대조해 주세요. 자유 응답은 자동 채점하지 않습니다.</p>:
            <><label>영어 낱말<input className={field} value={answer} maxLength={100} onChange={e=>setAnswer(e.target.value)}/></label>
              <button className={button} disabled={!answer.trim()} type="button" onClick={()=>void calculate(answer)}>답 확인</button></>}
        </div>}
        {current&&plan.kind===7&&<p>{current.passage}</p>}
        <p>처음 접한 지문만 집계한 결과입니다. 같은 지문이나 유사 지문은 반복해도 추가되지 않습니다.</p>
        <ul>{plan.metrics.map(m=><li key={m.role}>{roles[m.role]} · {m.observed?m.observed+'건 중 '+m.correct+'건 정답':'미측정'}</li>)}</ul>
        {plan.reorder&&<details><summary className="cursor-pointer py-2">부족분 {plan.shortage}문항 재주문 초안 보기</summary><pre className="whitespace-pre-wrap break-all text-xs">{stringify(plan.reorder)}</pre></details>}
      </>}
    </fieldset>
  </section>
}
