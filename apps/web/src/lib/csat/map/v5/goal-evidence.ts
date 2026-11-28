// apps/web/src/lib/csat/map/v5/goal-evidence.ts
// Presentation of existing v5 judgments. No new mastery, score, allocation or diagnosis.
import { recordsForBasis, statusOf, type LearnerRecord } from './cells'
import type { GoalReachView } from './compose'
import { exactCells, parseCell, taskOf, type CellId } from './definition'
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

export function goalEvidenceOf(view:GoalReachView,goal:GoalView|null,bank:BankView|null,sheets:EvidenceSheet[],selected?:CellId|null){
  const priority=view.stage==='ready'?view.gap?.order[0]??null:null
  const focus=view.stage==='ready'?view.gap?.order.find(g=>g.cell===selected)??priority:null
  const required=goal?.targetGrade?exactCells(goal.targetGrade,view.basis):[]
  const stable=required.filter(id=>statusOf(view.map,id).state==='stable')
  const missing=required.filter(id=>statusOf(view.map,id).state!=='stable').map(id=>({id,name:taskOf(parseCell(id)!.task).name,status:statusOf(view.map,id)}))
  const check=focus?view.checkpoints.filter(c=>c.cell===focus.cell).sort((a,b)=>b.dueOn.localeCompare(a.dueOn))[0]??null:null
  const route=check?.result.outcome==='filled'?'next':check?.result.outcome==='not_filled'?'adjust':'collect'
  const next=focus?view.gap?.order.find(g=>g.cell!==focus.cell)??null:null
  const target=route==='next'?next:focus
  const targetCell=target?.cell??null
  const offers=targetCell?bank?.offers[targetCell]??[]:[]
  const saved=view.lines.find(l=>l.cell===targetCell)?.product
  const book=offers.find(o=>o.id===saved?.id)??offers.find(o=>!o.finished)??null
  const lesson=book?(bank?.lessons[book.id]??[]).find(l=>!l.done&&!l.closed)??null:null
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
  return {priority,focus,name,required,stable,missing,check,route,next,targetCell,targetName,book,lesson,offers,focusSheets,matches,method,waiting,reason,expectation,fresh:{correct:fresh.reduce((n,s)=>n+s.correct,0),n:fresh.reduce((n,s)=>n+s.n,0)},
    action:route==='adjust'&&proposed&&method?method.how:readingAction(lesson?.itemType??book?.itemTypes[0],target?taskOf(target.status.task).canDo:'부족한 판단을 확인해요'),
    nextLabel:route==='next'?'점검 통과 · 다음 약점 근거 확인':route==='adjust'?'방법 보정 · 근거부터 짚기':'근거 수집 · 다음 응답지 확인'}
}
export type GoalEvidenceModel=ReturnType<typeof goalEvidenceOf>
