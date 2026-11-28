// scripts/design/fixtures/goal-flow-page.tsx
// Local-only QA: GoalFlow 를 v5 합성 응답지(twoSheetsScore)로 — ?solo=1 은 정답과 같은 크기 비교용(화면 전체).
import { createRoot } from 'react-dom/client'
import { GoalEvidencePathV2 } from '../../../apps/web/src/components/csat/goal/v2/GoalEvidencePathV2'
import { GoalFlow } from '../../../apps/web/src/components/csat/goal/flow/GoalFlow'
import { goalFlowDataOf } from '../../../apps/web/src/components/csat/goal/flow/flow-data'
import { evidenceFixture } from './goal-evidence'

const f=evidenceFixture('baseline')
const data=goalFlowDataOf(f.view,f.goal,f.bank,f.sheets)
;(globalThis as {__flowData?:unknown}).__flowData=data
;(globalThis as {__booked?:string[]}).__booked=[]
const solo=new URLSearchParams(location.search).has('solo')
createRoot(document.getElementById('root')!).render(solo&&data
  ?<GoalFlow data={data} style={{position:'fixed',inset:0,height:'auto'}}/>
  :<main style={{maxWidth:1100,margin:'0 auto',padding:'0 16px'}}><GoalEvidencePathV2 view={f.view} goal={f.goal} bank={f.bank} sheets={f.sheets} onBook={c=>(globalThis as unknown as {__booked:string[]}).__booked.push(c)}/></main>)
