import {useState} from 'react'
import type {Unit} from './types'
import {mockScore} from './mock-score'

export function MockScores({units}:{units:Unit[]}){
 const [form,setForm]=useState(0)
 const [records,setRecords]=useState<string[][]>([])
 const unit=units[form]!
 const values=records[form]??[]
 const score=mockScore(unit,values)
 const tasks=[...unit.steps,unit.a,unit.b]
 return <details className="rounded-lg border p-3">
  <summary className="cursor-pointer font-semibold">모의고사 회차별 채점표</summary>
  <p className="my-2">듣기는 지도안으로 판정하고 독해는 선택 번호를 입력하세요. 미응답은 0점입니다. 미채점이나 음질 문제가 있으면 총점을 보류합니다. 입력은 현재 화면에서만 유지됩니다.</p>
  <label>채점 회차 <select value={form} onChange={e=>setForm(Number(e.target.value))}>
   {units.map((_,i)=><option key={i} value={i}>{i+1}회</option>)}
  </select></label>
  <p aria-live="polite" className="my-3 font-semibold">{score.total===null?'총점 보류':'총점 '+score.total+' / 100점'} · 미채점 {score.listening.missing+score.reading.missing}개 · 음질 문제 {score.listening.invalid}개</p>
  {([score.listening,score.reading]).map((s,g)=><fieldset key={g} className="my-2 rounded-lg border p-3">
   <legend>{g?'독해':'듣기'} · 채점분 {s.earned} / {s.possible}점 · 복습 {s.retry.length?s.retry.join(', ')+'번':'없음'}</legend>
   <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
   {tasks.slice(g?17:0,g?45:17).map((_,j)=>{
    const i=g?j+17:j
    return <label key={i}>{i+1}번 <select aria-label={(i+1)+'번 채점'} value={values[i]??''} onChange={e=>{
     const next=e.target.value
     setRecords(old=>{
      const copy=old.slice()
      copy[form]=(old[form]??[]).slice()
      copy[form]![i]=next
      return copy
     })
    }}>
     <option value="">미채점</option>
     {g?[1,2,3,4,5].map(n=><option key={n} value={n}>{n}번</option>):<><option value="yes">정답</option><option value="no">오답</option><option value="audio">음질 문제</option></>}
     <option value="blank">미응답</option>
    </select></label>
   })}
   </div>
  </fieldset>)}
 </details>
}
