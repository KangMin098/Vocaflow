// scripts/design/goal-evidence-film.tsx
// Cinematic Film: one board, one focal subject. Synthetic outcomes only; no learner identity or original passages.
import React from 'react'
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion'
import { GoalEvidenceGraph } from '../../apps/web/src/components/csat/goal/v2/GoalEvidenceGraph'
import { evidenceFixture, type EvidenceScenario } from './fixtures/goal-evidence'

const scenes:EvidenceScenario[]=['baseline','none','miss','pass','no-data']
export function GoalEvidenceFilm(){
  const frame=useCurrentFrame(),index=Math.min(scenes.length-1,Math.floor(frame/90)),local=frame%90
  const f=evidenceFixture(scenes[index]),m=f.model
  const progress=interpolate(local,[0,35],[0,1],{extrapolateLeft:'clamp',extrapolateRight:'clamp'})
  const focus=local<25?0:local<55?1:2
  const note=index===0?`${m.focusSheets.map(s=>`${s.correct}/${s.n}`).join(' + ')} → ${m.focus?.status.correct}/${m.focus?.status.n}. ${m.focus?.step}등급 준비 · 유형 평균 ${m.focus?.pointsPerExam}점의 순서예요. 예상 성적 상승이 아니에요.`:index===4?'응답지가 없으면 능력과 교재의 관계를 확정하지 않고 선을 멈춰요.':m.check?.result.message
  return <AbsoluteFill style={{background:'#f6f5f2',color:'#252420',fontFamily:'Arial, "Malgun Gothic", sans-serif',padding:'40px 54px',boxSizing:'border-box',...({'--bg':'#fff','--bd':'#d7d3ce','--t1':'#252420','--p-light':'#eeebf7'} as React.CSSProperties)}}>
    <p style={{fontSize:16,color:'#6c6862',margin:0}}>VOCAFLOW · 고정 합성 응답지 / 실제 v5 계산 · 등록 교재 메타데이터</p>
    <h1 style={{fontSize:36,margin:'14px 0 4px'}}>{f.view.current.score}점 · {f.view.current.grade}등급 → 목표 {f.goal.targetGrade}등급</h1>
    <p style={{fontSize:20,margin:'0 0 12px'}}>필수 능력 안정 {m.stable.length}/{m.required.length} · {m.name??'분석 대기'}</p>
    <div style={{background:'#fff',border:'1px solid #d7d3ce',borderRadius:24,padding:'10px 25px'}}><GoalEvidenceGraph model={m} focus={focus} progress={progress}/></div>
    <div style={{display:'grid',gridTemplateColumns:'1fr 1.3fr',gap:35,marginTop:20}}><div><strong style={{fontSize:27}}>{m.nextLabel}</strong><p style={{fontSize:19,lineHeight:1.6,marginTop:8}}>{note}</p></div><div><strong style={{fontSize:23}}>{m.route==='next'?`다음 근거 · ${m.targetName}`:m.book?.title??'목표·응답지부터 준비'}</strong><p style={{fontSize:20,lineHeight:1.6,marginTop:8}}>{m.waiting?'관찰 자료가 없어 오답 원인을 만들지 않아요.':m.action}</p></div></div>
    <p style={{position:'absolute',bottom:22,left:54,fontSize:16,margin:0}}>가중 점검과 전체 시험 도달은 별도 · 시험 등급 {f.view.reached.scoreMet?'충족':'미충족'} / 필수 능력 {f.view.reached.cellsMet?'충족':'미충족'} · 실학습 효과 검증 아님</p>
  </AbsoluteFill>
}
