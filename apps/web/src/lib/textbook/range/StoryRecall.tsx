'use client'

import { useState } from 'react'
import type {Unit} from './types'

const field='min-h-11 rounded border bg-transparent px-2'
const goals=['인물과 사건','행동의 이유','결과']
const advice=['주인공이 처음 부딪힌 문제를 찾아보세요.','선택을 바꾼 계기와 행동을 연결하세요.','마지막 장면에서 처음과 달라진 점을 찾으세요.']

export function StoryRecall({units}:{units:Unit[]}){
 const [choice,choose]=useState('')
 const [finished,finish]=useState('')
 const [response,write]=useState('')
 const [locked,lock]=useState(false)
 const [marks,grade]=useState<string[]>([])
 const [i=0,j=0]=choice.split('-').map(Number)
 const unit=choice?units[i]:undefined
 const long=!!unit&&i>=12
 const due=Date.parse(finished)+48*3600000
 const eligible=Number.isFinite(due)&&due<=Date.now()
 const all=goals.every((_,k)=>!!marks[k])
 const clear=()=>{lock(false);write('');grade([])}
 return <section className="my-3 space-y-3 rounded-lg border p-4" aria-label="완독과 회상">
  <h4 className="font-bold">책을 덮고 이틀 뒤 떠올리기</h4>
  <p>같은 이야기를 도움 없이 다시 말하는 연습입니다. 읽은 시각은 직접 입력하며 이 기록은 평가 A·B 점수에 합산하지 않습니다. 다른 글을 고르거나 창을 닫으면 기록이 사라집니다.</p>
  <label className="block">완독한 이야기 <select className={field} value={choice} onChange={e=>{choose(e.target.value);finish('');clear()}}>
   <option value="">선택하세요</option>
   {units.flatMap((u,n)=>u.steps.slice(0,n>=12?1:2).map((_,m)=><option key={n+'-'+m} value={n+'-'+m}>{n+1}단원 · {n>=12?'두 장 모두':'연습 '+(m+1)}</option>))}
  </select></label>
  {unit&&<>
   <label className="block">완독 시각 <input className={field} type="datetime-local" value={finished} onChange={e=>{finish(e.target.value);clear()}}/></label>
   {Number.isFinite(due)&&<p aria-live="polite">48시간 뒤 · {new Date(due).toLocaleString('ko-KR')} · {eligible?'회상 연습 가능':'아직 회상 시각 전입니다. 해당 시각 이후 다시 열어 주세요.'}</p>}
   {eligible&&<>
    <label className="block">누구에게 어떤 일이 생겼나요? 왜 그렇게 행동했고 결과는 어땠나요?
     <textarea className="mt-2 block min-h-32 w-full rounded border p-2" maxLength={1600} readOnly={locked} placeholder="이야기만 적으세요. 개인 정보는 적지 마세요." value={response} onChange={e=>write(e.target.value)}/>
    </label>
    {!locked?<button className={field} type="button" disabled={!response.trim()} onClick={()=>lock(true)}>응답 확정 후 원문 대조</button>:<>
     {unit.steps.filter((_,m)=>long||j===m).map((t,m)=><div key={m} className="space-y-2"><p className="whitespace-pre-line" lang="en">{t.text}</p><p>요약 예시 · {t.answer.split('②')[0]}</p></div>)}
     <p>원문과 의미가 맞으면 표현이 달라도 인정하세요. {long?'두 장을 이어 결말까지 확인하세요.':''}</p>
     {goals.map((g,k)=><label key={g} className="block">{g} <select className={field} value={marks[k]??''} onChange={e=>{const next=[...marks];next[k]=e.target.value;grade(next)}}>
      <option value="">미확인</option><option value="yes">스스로 떠올림</option><option value="no">보완 필요</option>
     </select></label>)}
     <div aria-live="polite">{all&&<p>스스로 회상한 항목 {marks.filter(v=>v==='yes').length} / 3 · {marks.every(v=>v==='yes')?'다음 이야기에서 같은 방법을 써 보세요.':'빠진 부분을 확인하고 다른 이야기로 연습하세요.'}</p>}
      {advice.map((a,k)=>marks[k]==='no'?<p key={a}>{a}</p>:null)}
     </div>
    </>}
   </>}
  </>}
 </section>
}
