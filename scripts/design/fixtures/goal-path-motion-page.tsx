// scripts/design/fixtures/goal-path-motion-page.tsx
// Local-only QA: the real GoalEvidencePathV2 with fixed synthetic responses (v5 twoSheetsScore) · no save, no grading.
import { createRoot } from 'react-dom/client'
import { GoalEvidencePathV2 } from '../../../apps/web/src/components/csat/goal/v2/GoalEvidencePathV2'
import { guideSceneDataOf } from '../../../apps/web/src/components/csat/goal/scene/scene-data'
import { evidenceFixture } from './goal-evidence'

const f=evidenceFixture('baseline')
;(globalThis as {__booked?:string[]}).__booked=[]
// 영상(Remotion inputProps)과 같은 자료를 꺼내 쓰도록 노출
;(globalThis as {__sceneData?:unknown}).__sceneData=guideSceneDataOf(f.view,f.goal,f.bank,f.sheets)
createRoot(document.getElementById('root')!).render(<main style={{maxWidth:1100,margin:'0 auto',padding:'0 16px'}}><GoalEvidencePathV2 view={f.view} goal={f.goal} bank={f.bank} sheets={f.sheets} onBook={c=>(globalThis as unknown as {__booked:string[]}).__booked.push(c)}/></main>)
