// apps/web/src/lib/csat/map/v5/goal-evidence.ts
// Presentation of existing v5 judgments. No new mastery, score, allocation or diagnosis.
import { recordsForBasis, statusOf, type LearnerRecord } from './cells'
import type { GoalReachView } from './compose'
import { exactCells, marginCells, parseCell, taskOf, type CellId } from './definition'
import type { GoalView } from './load'
import type { BankView } from './bank-server'
import { methodsForCell } from './plan'

export interface EvidenceSheet { date:string; at:string; cells:Partial<Record<CellId,boolean[]>>; /** 응답지 문항 순서대로 그 문항의 능력 칸(정오는 cells 의 같은 칸 순서) */ seq?:CellId[] }
/** Send only per-cell outcomes, not item text, account data or answer choices. */
export function evidenceSheetsOf(records: LearnerRecord[], view:GoalReachView):EvidenceSheet[] {
  const from=view.map.window.from
  if(!from)return []
  return recordsForBasis(records,view.basis).filter(r=>r.kind==='exam'&&Date.parse(r.takenAt)>=Date.parse(from)&&Date.parse(r.takenAt)<=Date.parse(view.asOf))
    .sort((a,b)=>a.takenAt.localeCompare(b.takenAt)).map(r=>{
      const cells:EvidenceSheet['cells']={},seq:CellId[]=[]
      for(const i of r.items)if(i.task&&i.level&&!i.seenBefore){const id=`${i.task}-D${i.level}` as CellId;(cells[id]??=[]).push(i.correct&&i.mark==='none');seq.push(id)}
      return {date:r.takenAt.slice(0,10),at:r.takenAt,cells,seq}
    })
}

export function readingAction(type:string|undefined,fallback:string):string {
  if(['topic','main_point','title','summary'].includes(type??''))return '화제와 관점을 함께 묶고, 글 전체를 설명하는 선지를 골라 일부 사례와 근거를 대조해요.'
  if(type==='claim')return '필자가 요구하는 행동과 뒷받침하는 근거를 갈라, 주장에 해당하는 답을 골라요.'
  if(type==='insert'||type==='order'||type==='order_choice')return '후보 위치에 문장을 놓고 앞 연결과 뒤 연결이 모두 이어지는지 대조해요.'
  if(type==='long_reference'||type==='refer')return '가리키는 표현을 두 대상 후보에 각각 연결하고, 앞뒤 행동과 맞는 대상을 골라요.'
  if(type==='vocab_choice'||type==='vocab')return '낱말의 사전 뜻과 문맥에서 필요한 의미를 대조하고 근거를 짚어요.'
  return `${fallback}. 답을 고른 뒤 실제 근거와 대조해요.`
}

/** 학습자에게 보이는 길 하나 = 엔진이 실제로 시키는 채울 목록(여유 판 ∪ 필수 · 08 보정).
 * 남은 자리 수 · 「먼저」 · 길 위 순서는 모든 화면이 이것만 쓴다. 필수 자리(exact)는 도달 관문 — 길 위 표식과 목적지의 진행(gate)으로만.
 * 판정값은 그대로 읽기만 한다. 1등급처럼 필수에만 있는 자리가 있어 합집합이다. */
export function roadOf(view:GoalReachView,goal:GoalView|null){
  const target=goal?.targetGrade??view.gap?.targetGrade??null
  const required=target?exactCells(target,view.basis):[]
  const cells=target?[...new Set([...marginCells(target,view.basis),...required])]:[]
  const order=view.gap?.order.map(g=>g.cell)??[]
  const rank=(id:CellId)=>{const i=order.indexOf(id);return i<0?order.length:i}
  const isStable=(id:CellId)=>statusOf(view.map,id).state==='stable'
  const stable=cells.filter(isStable)
  const missing=cells.filter(id=>!isStable(id)).sort((a,b)=>rank(a)-rank(b)||a.localeCompare(b))
    .map(id=>{const p=parseCell(id)!;return {id,name:`${taskOf(p.task).name} · 난도 ${p.level}`,status:statusOf(view.map,id),gate:required.includes(id)}})
  // 「먼저」 — 엔진 순서의 첫 자리 중 자료가 있고 오답이 드러난 자리
  const firstCell=view.stage==='ready'?missing.find(c=>c.status.n>0&&c.status.correct<c.status.n)?.id??null:null
  return {cells,required,stable,missing,firstCell,gate:{stable:required.filter(isStable).length,total:required.length}}
}
export type GoalRoad=ReturnType<typeof roadOf>

/** 한 자리의 교재 상태 — 모든 화면이 이 한 판정을 쓴다(묶음 0 A3). 계획에 넣은 교재 → 마치지 않은 정확 단 교재 → 이웃 단 → 없음 */
export function cellBookOf(view:GoalReachView,bank:BankView|null,cell:CellId){
  const offers=bank?.offers[cell]??[]
  const saved=view.lines.find(l=>l.cell===cell&&!l.closed)?.product
  const book=offers.find(o=>o.id===saved?.id)??offers.find(o=>!o.finished&&o.tier==='exact')??offers.find(o=>!o.finished)??null
  const lessons=book?bank?.lessons[book.id]??[]:[]
  const lesson=lessons.find(l=>!l.done&&!l.closed)??null
  const kind:'book'|'neighbor'|'done'|'none'=!book?'none':book.finished||(lessons.length>0&&!lesson)?'done':book.tier==='neighbor'?'neighbor':'book'
  return {kind,book,lesson,lessons,offers,saved:saved??null}
}

export function goalEvidenceOf(view:GoalReachView,goal:GoalView|null,bank:BankView|null,sheets:EvidenceSheet[],selected?:CellId|null){
  const road=roadOf(view,goal)
  const priority=road.firstCell?view.gap?.order.find(g=>g.cell===road.firstCell)??null:null
  const focus=view.stage==='ready'?view.gap?.order.find(g=>g.cell===selected)??priority:null
  const {required,stable,missing}=road
  const check=focus?view.checkpoints.filter(c=>c.cell===focus.cell).sort((a,b)=>b.dueOn.localeCompare(a.dueOn))[0]??null:null
  const route=check?.result.outcome==='filled'?'next':check?.result.outcome==='not_filled'?'adjust':'collect'
  // 다음 약점도 길 위에서 — 길에 없는 자리로 넘어가지 않는다(A2)
  const next=focus?view.gap?.order.find(g=>g.cell!==focus.cell&&missing.some(c=>c.id===g.cell))??null:null
  const target=route==='next'?next:focus
  const targetCell=target?.cell??null
  const cb=targetCell?cellBookOf(view,bank,targetCell):null
  const offers=cb?.offers??[]
  const book=cb?.book??null
  const lesson=cb?.lesson??null
  const focusSheets=focus?sheets.flatMap(s=>{const rows=s.cells[focus.cell];return rows?.length?[{date:s.date,at:s.at,rows,correct:rows.filter(Boolean).length,n:rows.length}]:[]}):[]
  const fresh=check?focusSheets.filter(s=>Date.parse(s.at)>=Date.parse(check.since)):[]
  const matches=!!focus&&focusSheets.reduce((n,s)=>n+s.n,0)===focus.status.n&&focusSheets.reduce((n,s)=>n+s.correct,0)===focus.status.correct
  const proposed=check?.result.proposals.find(p=>p.kind==='other_method'&&p.method==='evidence_first')
  const method=target?methodsForCell(target.cell).find(m=>m.id===(route==='adjust'&&proposed?'evidence_first':view.lines.find(l=>l.cell===target.cell)?.method??'basic')):null
  const name=focus?taskOf(focus.status.task).name:null
  const targetName=target?taskOf(target.status.task).name:null
  const waiting=view.stage!=='ready'||!focus||focus.kind==='confirm'
  const reason=focus?`${focus.step}등급 준비 단계에서 ${focus.kind==='weak'?'응답지에 드러난 부족 능력':'추가 확인이 필요한 능력'}이에요. 같은 단계에서는 유형의 회당 평균 배점과 현재 정답 비율 순으로 정했어요. ${focus.pointsPerExam}점은 순서의 근거이며 예상 성적 상승이 아니에요.`:'목표와 기준에 맞는 응답지가 있어야 우선할 능력을 정할 수 있어요.'
  const expectation=target?.status.task==='R3'?'처음 보는 적격 문제에서 글 전체를 담은 답과 근거를 혼자 고르는지 확인해요.':'처음 보는 적격 문제에서 답과 근거를 도움 없이 함께 고르는지 확인해요.'
  return {road,bookKind:cb?.kind??'none',priority,focus,name,required,stable,missing,check,route,next,targetCell,targetName,book,lesson,offers,focusSheets,matches,method,waiting,reason,expectation,fresh:{correct:fresh.reduce((n,s)=>n+s.correct,0),n:fresh.reduce((n,s)=>n+s.n,0)},
    action:route==='adjust'&&proposed&&method?method.how:readingAction(lesson?.itemType??book?.itemTypes[0],target?taskOf(target.status.task).canDo:'부족한 판단을 확인해요'),
    nextLabel:route==='next'?'점검 통과 · 다음 약점 근거 확인':route==='adjust'?'방법 보정 · 근거부터 짚기':'근거 수집 · 다음 응답지 확인'}
}
export type GoalEvidenceModel=ReturnType<typeof goalEvidenceOf>
