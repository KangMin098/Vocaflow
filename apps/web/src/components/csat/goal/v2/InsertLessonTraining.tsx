// apps/web/src/components/csat/goal/v2/InsertLessonTraining.tsx
'use client'
import { useEffect, useRef, useState } from 'react'
import { insertView, proposedContext } from '@/components/practice/DcpItems'
import { pickExplanationText, type DcpGradeResult, type DcpItem } from '@/lib/learner/dcp'
import s from './insert-training.module.css'
import { InsertPositionContrast } from './InsertPositionContrast'

type GradeOk = Extract<DcpGradeResult,{ok:true}>
export function InsertLessonTraining({items,grade,onGraded,onExplanation}:{items:DcpItem[];grade:(id:string,answer:Record<string,unknown>)=>Promise<DcpGradeResult>;onGraded:(item:DcpItem,result:GradeOk)=>void;onExplanation:()=>void}) {
  const [index,setIndex]=useState(0),[pos,setPos]=useState<number|null>(null),[result,setResult]=useState<GradeOk|null>(null)
  const [pending,setPending]=useState(false),[error,setError]=useState<string|null>(null),[done,setDone]=useState(false),[hint,setHint]=useState(false),[unknown,setUnknown]=useState(false)
  const [edge,setEdge]=useState<'before'|'after'|null>(null),[compare,setCompare]=useState<number|null>(null)
  const lock=useRef(false),generation=useRef(0)
  const submitRef=useRef<HTMLButtonElement>(null),feedbackRef=useRef<HTMLHeadingElement>(null)
  useEffect(()=>()=>{generation.current++},[])
  useEffect(()=>{if(result&&(document.activeElement===document.body||document.activeElement===submitRef.current))feedbackRef.current?.focus()},[result])
  const item=items[index],view=insertView(item?.payload as Parameters<typeof insertView>[0])
  const allowed=Array.isArray((item?.payload as {slots?:number[]})?.slots)?(item.payload as {slots:number[]}).slots.filter(n=>Number.isInteger(n)&&n>=0&&n<=view.remaining.length):Array.from({length:view.remaining.length+1},(_,i)=>i)
  const stage=index===0?'시범과 대조':index===1?'뒤 연결은 내가':'도움 없이 연습'
  const key=result?.correct?pos:typeof result?.answerKey?.position==='number'?result.answerKey.position:null
  const verified=key!==null&&allowed.includes(key)?key:null
  const explanation=pickExplanationText(result?.answerKey)
  async function submit(){
    if(pos===null||lock.current||result||unknown)return
    lock.current=true;setPending(true);setError(null);const token=++generation.current
    try{const r=await grade(item.id,{position:pos});if(token!==generation.current)return
      if(!r.ok){setError(r.error);setUnknown(r.outcomeUnknown===true);return}setResult(r)
      if(index===0){onExplanation()}
      onGraded(item,r)
    }catch{setUnknown(true);setError('연결이 끊겨 채점 결과를 모르는 상태예요. 중복 제출하지 않고 학습지도로 돌아가 이 꼭지를 다시 열어 주세요.')}
    finally{if(token===generation.current){lock.current=false;setPending(false)}}
  }
  if(done)return <section className={s.panel} data-testid="insert-lesson-done"><h2>교재 꼭지의 연습을 마쳤어요</h2><p>본 예시와 도움을 받은 풀이도 연습 기록이에요. 아래에서 새 기출 첫 답·근거 확인으로 이어 가요.</p></section>
  const at=compare??(result&&verified!==null?verified:pos)
  const showContext=at!==null&&(index===0||hint||result!==null)
  const context=at===null?null:proposedContext(view.remaining,at)
  return <section className={s.panel} data-testid="dcp-item-start" data-support={index===0?'model':index===1?'faded':'none'}>
    <header className={s.head}><h2>{stage} · 교재 {index+1}/{items.length}</h2><p>{index===0?'먼저 내 위치를 고르고, 제출 뒤 확인된 정답 위치를 시범과 나란히 봐요.':index===1?'앞 연결을 찾은 뒤 뒤 문장도 이어지는지 직접 살펴요. 필요할 때만 도움을 열어요.':'풀이 순서 도움을 접었어요. 실제 글을 읽고 먼저 위치를 골라요.'}</p></header>
    <div className={s.inserted}><small>넣을 문장</small><p>{view.insert}</p></div>
    <div aria-label="실제 교재의 문장과 후보 자리" className={s.passage}>
      {Array.from({length:view.remaining.length+1},(_,i)=><div key={i}>
        {allowed.includes(i)&&<button className={s.slot} type="button" aria-label={`${i+1}번째 위치에 삽입`} aria-pressed={pos===i} disabled={pending||!!result||unknown} onClick={()=>{setPos(i);setCompare(null);setEdge(null)}}>{i+1}번째 자리{pos===i?' · 내가 고름':''}</button>}
        {i<view.remaining.length&&<p data-testid="insert-source-sentence" data-active={showContext&&((edge==='before'&&i===at!-1)||(edge==='after'&&i===at))}>{view.remaining[i]}</p>}
      </div>)}
    </div>
    {!result&&index>0&&<button type="button" className={s.control} aria-expanded={hint} onClick={()=>{if(!hint)onExplanation();setHint(!hint)}}>필요할 때 앞뒤 문장 도움 {hint?'접기':'보기'}</button>}
    {showContext&&context&&<figure className={s.context} data-testid="insert-training-context" data-position={at}>
      <figcaption>{result&&verified!==null&&at===verified?'제출 뒤 확인된 정답 위치':'선택한 위치에 놓아 읽기 · 아직 판정 전'}</figcaption>
      <button className={s.evidence} type="button" aria-pressed={edge==='before'} onClick={()=>setEdge('before')}><small>앞 연결의 근거로 짚기</small><span>{context.before??'글의 첫 자리 · 앞 문장 없음'}</span></button>
      <svg viewBox="0 0 200 30" className={s.seam} aria-hidden="true"><path d="M100 0 V30" data-selected={edge==='before'} /></svg>
      <p className={s.inserted}>{view.insert}</p>
      <svg viewBox="0 0 200 30" className={s.seam} aria-hidden="true"><path d="M100 0 V30" data-selected={edge==='after'} /></svg>
      <button className={s.evidence} type="button" aria-pressed={edge==='after'} onClick={()=>setEdge('after')}><small>뒤 연결의 근거로 짚기</small><span>{context.after??'글의 마지막 자리 · 뒤 문장 없음'}</span></button>
      <p className={s.note}>선은 내가 짚은 위치예요. 각 근거의 맞음으로 채점하지 않아요.{hint?' 문장 도움을 열어 본 교재 연습이에요.':''}</p>
    </figure>}
    {error&&<p role="alert" className={s.error}>{error}</p>}
    {!result?<button ref={submitRef} className={s.primary} type="button" disabled={pos===null||pending||unknown} onClick={()=>void submit()}>{unknown?'결과 모름 · 지도에서 다시 열기':pending?'결과 확인 중…':'제출'}</button>:<div className={s.feedback}>
      <h3 ref={feedbackRef} tabIndex={-1} data-testid="dcp-feedback-title">{result.correct?'이 문항의 위치를 맞혔어요':'고른 위치와 확인된 정답 위치를 대조해요'}</h3>
      {verified!==null?<><p>내 위치 {pos!+1}번째 · 확인된 위치 {verified+1}번째</p><div className={s.choices}>{[...new Set([pos,verified])].filter((p):p is number=>p!==null).map(p=><button className={s.control} type="button" key={p} aria-pressed={at===p} onClick={()=>{setCompare(p);setEdge(null)}}>{p===verified?'확인된 위치':'내가 고른 위치'}에 놓기</button>)}</div></>:<p>위치의 정오는 받았지만 대조할 정답 위치는 받지 못했어요. 근거를 임의로 만들지 않아요.</p>}
      {explanation?<p data-testid="insert-verified-explanation">{explanation}</p>:<p>이 응답에는 검증된 근거 해설이 없어요. 위치를 맞힌 것과 앞뒤 근거를 설명하는 것은 구분해요.</p>}
      {verified!==null&&pos!==null&&<InsertPositionContrast key={item.id} remaining={view.remaining} insert={view.insert} mine={pos} verified={verified} allowed={allowed} evidence={explanation} />}
      <p className={s.note}>시범·도움·교재 풀이 결과예요. 새 기출에서 혼자 한 판단이나 목표 도달로 세지 않아요.</p>
      <button className={s.primary} type="button" onClick={()=>{if(index===items.length-1){setDone(true);return}generation.current++;setIndex(index+1);setPos(null);setResult(null);setCompare(null);setEdge(null);setHint(false);setError(null)}}>{index===items.length-1?'마치기':'다음 교재 문항 · 도움 줄이기'}</button>
    </div>}
  </section>
}
