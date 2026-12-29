// apps/web/tests/e2e/fixtures/play-island3-entry.tsx
// Real map, canonical curriculum IDs, isolated state: no Auth, DB or server actions.
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { PaperMap } from '../../../src/components/kids/papercut/PaperMap'
import { PapercutRoot } from '../../../src/components/kids/papercut/PapercutRoot'
import { CURRICULUM_ISLANDS, CURRICULUM_UNITS } from '../../../src/lib/play-content/curriculum-plan'
import type { PlayIsland } from '../../../src/app/kids/_data/bundles'

declare global { interface Window { __island3: { progress: (n:number)=>void; ids:string[]; navigations:string[]; closed:number } } }
const islands:PlayIsland[]=CURRICULUM_ISLANDS.map((island,i)=>({id:island.id,title:island.title,vLevel:0,levels:i<3?island.levels.map(level=>({id:`level-${level.order}`,title:level.title,order:level.order,vLevel:0,unitIds:[...level.unitIds]})):[]}))
const ids=islands[2].levels.flatMap(level=>level.unitIds)
const units=CURRICULUM_UNITS.map(unit=>({id:unit.id,title:unit.title,courseIds:[],wordIds:[],quizId:`quiz-${unit.id}`}))
window.__island3={progress:()=>{},ids,navigations:[],closed:0}
window.addEventListener('kids-fixture-navigate',event=>window.__island3.navigations.push((event as CustomEvent<string>).detail))
function App(){
  const [progress,setProgress]=useState(0)
  window.__island3.progress=setProgress
  const current=ids[progress]??null
  return <div className="kids-root" data-fixture-only="no-db"><PapercutRoot screen="map"><PaperMap islands={islands} units={units} currentUnitId={current} completedUnitIds={ids.slice(0,progress)} openSeaBooks={0} play={()=>{}} startHref={current?`/kids/course?unit=${current}`:null} onClose={()=>{window.__island3.closed++}} /></PapercutRoot></div>
}
createRoot(document.getElementById('root')!).render(<App />)
