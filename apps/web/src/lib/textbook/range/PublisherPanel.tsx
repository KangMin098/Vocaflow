'use client'
import {useState} from 'react'
import type {MarketRecord} from './publisher-check'

const label={matched:'수량 대조',context:'구성 참고',stale:'판본 재확인',missing:'자료 필요'}
const field='min-h-11 rounded-md border bg-transparent px-3 py-2'
function Evidence({row}:{row:MarketRecord}){
 const {ref,state,delta,measured}=row
 return <article className="min-w-0 space-y-2 rounded-lg border p-3 text-sm">
  <h5 className="font-semibold">{row.kind} · {row.name} · {row.age} {row.level}</h5>
  <p>자사 {row.units}단원 · {row.kind===37?'회차별 마지막 두 문항 포함 총 '+row.units*45+'문항':'연습 '+row.practice+'개'}{row.headwords?' · 표제어 '+row.headwords+'개':''}</p>
  <p><b>{label[state]}</b>{ref&&' · '+ref.metric}</p>
  {ref&&<>
   <p className="break-words"><a href={ref.url} target="_blank" rel="noopener noreferrer" className="underline">{ref.publisher} · {ref.edition}</a> · {ref.age} · {ref.checked} 확인</p>
   <p>{measured!==null&&<>자사 <b>{measured}</b> · </>}시판 <b>{ref.value}</b>{delta!==null&&<> · 차이 {delta>0?'+':''}{delta} (자사 기준)</>}</p>
   {row.scopeNote&&<div className="rounded border p-2">
    <b>{row.scopeNote.count===null?'동일 단위 집계 보류':'기본판 참고 수치 · 자사 '+row.scopeNote.count}</b>
    <p>{row.scopeNote.limits}</p>
   </div>}
   <p>{ref.basis}</p>
   <p>비교 한계 · {ref.limits}</p>
  </>}
  <p className="rounded bg-black/5 p-2">{state==='stale'?'현재 원고와 비교 기준의 연결을 다시 확인하세요.':state==='missing'?'같은 연령과 과제에 맞는 시판 판본을 지정하세요.':state==='context'?'공통 단위로 환산할 수 있는 자료를 확보하세요.':delta!==null&&delta<0?'분량이 적은 이유와 빠진 학습 목표를 확인하세요.':'학습 목표와 난도를 맞춘 뒤 실제 수행 결과를 확인하세요.'}</p>
  <p>학습 결과 비교 기준 · {row.outcome}</p>
 </article>
}
export function PublisherPanel({records,download}:{records:MarketRecord[];download?:(data:MarketRecord[])=>void}){
 const [filter,setFilter]=useState('all')
 const [age,setAge]=useState('')
 const [term,setTerm]=useState('')
 const list=records.filter(r=>(!age||age===r.age)&&(filter==='all'||(filter==='less'?r.delta!==null&&r.delta<0:r.state===filter))&&
  [r.kind,r.name,r.ref?.publisher,r.ref?.edition].join(' ').toLowerCase().includes(term.toLowerCase().trim()))
 const matched=records.filter(r=>r.state==='matched')
 return <details className="rounded-lg border p-3">
  <summary className="cursor-pointer font-semibold">{download?'시판 교재 비교표':'이 판본의 시판 교재 비교'}</summary>
  <p className="my-2 text-sm">출판사 공개 사양과 원고의 수량만 대조합니다. 단원 수나 단어 수의 차이로 난도·수업 시간·학습효과의 우위를 판정하지 않습니다. 구성 참고 항목에는 차이를 표시하지 않습니다.</p>
  {download&&<>
   <p>전체 {records.length}종 · 수량 대조 {matched.length}종 · 자사 수량이 적은 항목 {matched.filter(r=>r.delta!==null&&r.delta<0).length}종</p>
   <div className="my-3 flex flex-wrap gap-2">
    <select aria-label="비교 학령" className={field} value={age} onChange={e=>setAge(e.target.value)}>
     <option value="">학령 전체</option>{[...new Set(records.map(r=>r.age))].map(a=><option key={a}>{a}</option>)}
    </select>
    <select className={field} aria-label="비교 구분" value={filter} onChange={e=>setFilter(e.target.value)}>
     <option value="all">전체 구분</option><option value="less">자사 수량이 적은 항목</option>
     {Object.entries(label).map(([k,n])=><option key={k} value={k}>{n}</option>)}
    </select>
    <input aria-label="비교표 검색" placeholder="교재명, 번호, 출판사" className={field+' min-w-0'} value={term} onChange={e=>setTerm(e.target.value)}/>
    <button type="button" className={field} disabled={!list.length} onClick={()=>download(list)}>선택 범위 JSON 받기</button>
   </div>
   <p aria-live="polite">표시 {list.length}종</p>
  </>}
  <div className={download?'mt-2 grid max-h-[36rem] gap-3 overflow-auto lg:grid-cols-2':''}>
   {list.map(row=><Evidence key={row.kind} row={row}/>)}
  </div>
 </details>
}
