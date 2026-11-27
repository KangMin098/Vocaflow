// scripts/design/fixtures/goal-evidence-page.tsx
// Local-only QA: fixed synthetic responses, metadata from an approved registered-bank snapshot.
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { GoalReachScreen } from '../../../apps/web/src/components/csat/goal/GoalReachScreen'
import { shortChecksView } from '../../../apps/web/src/lib/csat/map/v5/check-view'
import { EVIDENCE_SCENARIOS, evidenceFixture, type EvidenceScenario } from './goal-evidence'

function Fixture(){
  const [scenario,setScenario]=useState<EvidenceScenario>('baseline')
  const f=evidenceFixture(scenario)
  return <><aside aria-label="합성 검수 입력" style={{padding:10,borderBottom:'1px solid #ddd',fontFamily:'sans-serif',fontSize:12}}><label>고정 합성 입력 <select value={scenario} onChange={e=>setScenario(e.target.value as EvidenceScenario)}>{EVIDENCE_SCENARIOS.map(s=><option key={s}>{s}</option>)}</select></label> · 실제 v5 계산 / 등록 교재 메타데이터 검증본 / 저장·실채점 없음</aside><GoalReachScreen key={scenario} screenV2 initial={f.view} goal={f.goal} sessions={[]} scoreRecords={[]} exams={[]} hasPlan={f.view.planFrozen} checks={shortChecksView([],f.view.asOf,{vocab_check:[],speed_check:[]})} basicsImpact={null} basis={{current:'kice3',chosen:true,suggested:null,past:[]}} held={{sheets:0,failed:false}} bank={f.bank} evidenceSheets={f.sheets}/></>
}
createRoot(document.getElementById('root')!).render(<Fixture/> )
