// scripts/design/fixtures/goal-evidence.ts
// Fixed synthetic learner responses through the real v5 engine; registered book metadata only.
import { kiceScenes, rec, items } from '../../../apps/web/src/lib/csat/map/v5/__tests__/bases.fixtures'
import { composeGoalReach } from '../../../apps/web/src/lib/csat/map/v5/compose'
import { evidenceSheetsOf, goalEvidenceOf } from '../../../apps/web/src/lib/csat/map/v5/goal-evidence'
import { offerOf, offersForCell, lessonRowsOf } from '../../../apps/web/src/lib/csat/map/v5/bank'
import type { BankView } from '../../../apps/web/src/lib/csat/map/v5/bank-server'
import type { GoalView } from '../../../apps/web/src/lib/csat/map/v5/load'
import type { CellId } from '../../../apps/web/src/lib/csat/map/v5/definition'
import snapshot from './goal-evidence-books.json'

export const EVIDENCE_SCENARIOS=['baseline','none','miss','pass','no-data'] as const
export type EvidenceScenario=typeof EVIDENCE_SCENARIOS[number]
export function evidenceFixture(scenario:EvidenceScenario='baseline'){
  const input=kiceScenes().twoSheetsScore
  const base=composeGoalReach(input)
  const plan=composeGoalReach({...input,planAsOf:input.asOf})
  const fresh=scenario==='miss'||scenario==='pass'?[rec(`new-${scenario}`,'2026-11-02','kice3',[items('R3-D2',scenario==='pass'?2:0,scenario==='pass'?0:2,`new-${scenario}`)])]:[]
  const records=scenario==='no-data'?[]:[...input.records,...fresh]
  const view=scenario==='baseline'?base:composeGoalReach({...input,records,asOf:'2026-11-16T03:00:00Z',planAsOf:scenario==='no-data'?null:input.asOf,frozen:scenario==='no-data'?null:{savedAt:input.asOf,goalVersionId:input.goal!.versionId!,lines:plan.lines,alloc:plan.alloc!}})
  const bank:BankView={offers:{},lessons:{},week:null}
  const products=snapshot.rows.map(row=>offerOf(row.product)).filter((p):p is NonNullable<typeof p>=>p!==null)
  for(const cell of view.gap?.order.map(g=>g.cell)??['R3-D2' as CellId])bank.offers[cell]=offersForCell(products,view.basis,cell)
  for(const row of snapshot.rows)bank.lessons[row.product.id]=lessonRowsOf(row.outline,[])
  const goal:GoalView={...input.goal!,versionId:input.goal!.versionId!,targetScore:null}
  const sheets=evidenceSheetsOf(records,view)
  return{view,goal,bank,sheets,model:goalEvidenceOf(view,goal,bank,sheets),provenance:snapshot.provenance}
}
