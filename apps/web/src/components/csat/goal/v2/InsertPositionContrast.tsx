// apps/web/src/components/csat/goal/v2/InsertPositionContrast.tsx
'use client'
import { useState } from 'react'
import { proposedContext } from '@/components/practice/DcpItems'
import s from './insert-training.module.css'

/** A scaffolded comparison after grading, never an independent attempt or a cause diagnosis. */
export function InsertPositionContrast({remaining,insert,mine,verified,allowed,evidence}:{remaining:string[];insert:string;mine:number;verified:number;allowed:number[];evidence:string|null}) {
  const [edges,setEdges]=useState<string[]>([]),[picked,setPicked]=useState<number|null>(null)
  const other=mine!==verified?mine:allowed.find(p=>p!==verified)
  if(!evidence||other===undefined)return <p data-testid="insert-contrast-unavailable">위치 정오만으로 막힌 연결을 판정하지 않아요. 검증된 해설 또는 대조할 후보가 없어 원인은 잠정이에요. 다음 응답지의 근거로 다시 확인해요.</p>
  const positions=[other,verified].sort((a,b)=>a-b)
  const ready=positions.every(p=>['before','after'].every(edge=>edges.includes(`${p}:${edge}`)))
  return <section className={s.context} data-testid="insert-position-task" aria-label="실제 꼭지의 두 위치 대조 과제">
    <h4>짧은 대조 · 두 위치에서 끊기는 연결 찾기</h4>
    <p>각 위치의 앞·뒤 문장을 짚어 이어 읽은 뒤, 확인된 해설에 맞는 위치를 골라요. 정답을 본 뒤 하는 교재 연습이에요.</p>
    <div className={s.candidates}>{positions.map(p=>{
      const context=proposedContext(remaining,p)
      return <article key={p} className={s.context} data-testid={`insert-candidate-${p}`}><h5>{p+1}번째 위치</h5>
        {(['before','after'] as const).map(edge=><div key={edge}>
          {edge==='after'&&<p className={s.inserted}>{insert}</p>}
          <button className={s.evidence} type="button" aria-pressed={edges.includes(`${p}:${edge}`)} onClick={()=>setEdges(xs=>xs.includes(`${p}:${edge}`)?xs:[...xs,`${p}:${edge}`])}>
            <small>{edge==='before'?'앞 연결':'뒤 연결'} 짚기</small><span>{context[edge]??(edge==='before'?'글의 첫 자리 · 앞 문장 없음':'글의 마지막 자리 · 뒤 문장 없음')}</span>
          </button>
        </div>)}
        <button type="button" className={s.control} disabled={!ready} aria-pressed={picked===p} onClick={()=>setPicked(p)}>{p+1}번째 위치로 두 연결 확인</button>
      </article>
    })}</div>
    {!ready&&<p className={s.note}>두 후보의 앞·뒤 연결을 모두 짚으면 위치를 고를 수 있어요.</p>}
    {picked!==null&&<div role="status" data-testid="insert-position-task-result"><p>{picked===verified?'이번 대조에서는 확인된 위치를 골랐어요.':'고른 위치와 확인된 위치가 달라요. 두 후보의 뒤 문장이 삽입 문장을 어떻게 받는지 다시 이어 읽어요.'}</p><p>제출 뒤 받은 근거: {evidence}</p><p>앞·뒤 중 어디가 오답 원인이었는지는 아직 잠정이에요. 짚은 연결은 자기 관찰이며 별도 정답이나 실력으로 채점하지 않아요.</p></div>}
  </section>
}
