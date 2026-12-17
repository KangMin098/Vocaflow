import { createHash } from 'node:crypto'

import { assertMaterialCount } from '../csat/map/v62/factory-bridge/material-unit'
import { inspectLocalSource } from './source-local-preflight'

type Activity = {
  id:string; passage:string; stem:string; choices:string[]; answer:string; explanation:string
  family?:string; day?:number; rubric?:string
}
type Lessons = {kind:number; title:string; items:Activity[]}[]
const tasks = ['', 'v.contextual_sense', 'r.central_meaning', 'e.option_correspondence',
  'e.evidence_location', 's.form_scope', 'e.evidence_location']
const roles = ['guided_practice','independent_check','transfer','delayed_check'] as const
type Role = typeof roles[number]
const isRole = (x:unknown):x is Role => roles.some(r => r === x)
const obj = (x:unknown): x is Record<string,unknown> => !!x && typeof x==='object' && !Array.isArray(x)
const text = (x:unknown): x is string => typeof x==='string' && !!x.trim() && x.length<=2000
const hash = (v:string) => createHash('sha256').update(v).digest('hex')
const ms = (x:unknown) => {
  if (!text(x) || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?(?:Z|[+-]\d\d:\d\d)$/.test(x) || !Number.isFinite(Date.parse(x))) throw Error('invalid_study_time')
  return Date.parse(x)
}
const week = 7*24*60*60*1000
export const originalRights = {origin:'original',reference:'everyEN 자체 제작 비공개 시범',localProcessing:true,adaptation:true,expiresAt:null}
export const studyExample = {
  demand:{kind:1,task:'v.contextual_sense',role:'guided_practice',quantity:3,asOf:'2026-01-01T00:00:00Z'},
  history:{seen:[],attempts:[]},
}

// Client assertions establish only a private local processing declaration.
// Never issue a rights grant, model-transfer authorization or publication decision.
export function checkSources(lessons:Lessons,rights:unknown) {
  if (!obj(rights) || (rights.origin!=='original' && rights.origin!=='licensed') ||
      !text(rights.reference) || rights.localProcessing!==true || rights.adaptation!==true ||
      (rights.expiresAt!==null && ms(rights.expiresAt)<=Date.now())) throw Error('source_rights_hold')
  const ids=new Set<string>()
  const sources=lessons.flatMap(l=>l.items.map(a=>{
    const key=l.kind+'/'+a.id
    if(!text(a.id) || ids.has(key) || !a.passage?.trim() || a.passage.length>30000) throw Error('source_identity_invalid')
    ids.add(key)
    const p=inspectLocalSource(a.passage)
    if(p.defects.length || p.duplicate_groups.length || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/u.test(p.text)) throw Error('source_extraction_hold')
    return {key,family:family(a),raw_sha256:p.raw_sha256,normalized_sha256:p.normalized_sha256,
      version:p.version,coordinateUnit:p.coordinate_unit,paragraphs:p.paragraphs.map(q=>({
        start:q.raw_start,end:q.raw_end,sha256:q.sha256,
      }))}
  }))
  if(!sources.length) throw Error('missing_source')
  return {scope:'private_declaration_only',publication:false,externalTransfer:false,transferScope:'source_inspection_only',
    origin:rights.origin,referenceDigest:hash(rights.reference),expiresAt:rights.expiresAt,
    uniquePassages:new Set(sources.map(x=>x.normalized_sha256)).size,sources}
}

const tokens = (s:string) => s.normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}]+/gu)??[]
const family = (a:Activity) => hash(a.family?.trim() || tokens(a.passage).join(' '))
// Exact family links cover adaptations, including paraphrases with little token overlap.
// Lexical overlap is an extra conservative screen, not semantic identity detection.
function related(a:Activity,b:Activity) {
  if (a===b || family(a)===family(b)) return true
  const x=new Set(tokens(a.passage)), y=new Set(tokens(b.passage))
  const common=[...x].filter(t=>y.has(t)).length
  return common===Math.max(x.size,y.size) || (common>=4 && common>=0.8*Math.min(x.size,y.size))
}

function readDemand(value:unknown,now:number) {
  if(!obj(value) || !Number.isInteger(value.kind) || Number(value.kind)<1 || Number(value.kind)>12 ||
     !isRole(value.role) || ms(value.asOf)>now) throw Error('invalid_study_demand')
  const kind=Number(value.kind),role=value.role
  const task=tasks[kind]??'private.'+kind
  if (kind>6 && role!=='guided_practice') throw Error('private_guided_only')
  // Accept a selected v6.2 WorkspaceDemand line, preserving the original unit
  // and version references without returning workspace or learner identifiers.
  const fromMap=value.lines!==undefined
  let quantity=value.quantity
  if (fromMap) {
    if (!Array.isArray(value.lines) || kind>6 || !text(value.key) || !text(value.definitionVersion)) throw Error('invalid_map_demand')
    const matches=value.lines.filter(x=>obj(x)&&x.task===task&&x.role===role)
    if(matches.length!==1 || !obj(matches[0].quantity) || matches[0].quantity.unit!=='문항') throw Error('map_line_not_unique')
    quantity=matches[0].quantity.n
  } else if(value.task!==task) throw Error('study_task_mismatch')
  if(typeof quantity!=='number'||quantity<1||quantity>120) throw Error('invalid_study_quantity')
  return {kind,task,role,requested:assertMaterialCount(quantity,'studio'),asOf:value.asOf,
    mapRevision:fromMap?hash(JSON.stringify([value.key,value.definitionVersion,value.goalVersion,value.planVersion])):null}
}

export function studyPlan(lessons:Lessons,history:unknown,demand:unknown,now:string) {
  const at=ms(now)
  const d=readDemand(demand,at)
  if(!obj(history) || !Array.isArray(history.seen) || !Array.isArray(history.attempts) ||
    history.seen.length>1000 || history.attempts.length>1000 ||
    (history.read!==undefined && history.read!=='ok')) throw Error('exposure_unknown')
  const books=lessons.filter(l=>l.kind===d.kind)
  if(books.length!==1) throw Error('study_lesson_missing')
  const book=books[0]!
  const all=lessons.flatMap(l=>l.items.map(a=>({kind:l.kind,item:a})))
  const lookup=(id:unknown) => {
    if (!text(id)) throw Error('invalid_study_id')
    const matches=all.filter(x=>x.kind+'/'+x.item.id===id || x.item.id===id)
    if(matches.length!==1) throw Error('exposure_identity_unknown')
    return matches[0]!
  }
  const exposed=history.seen.map(id=>lookup(id).item)
  const attempts=history.attempts.map(a=>{
    if(!obj(a) || !text(a.response)) throw Error('invalid_study_response')
    const {kind,item}=lookup(a.id)
    const role=a.role??'guided_practice'
    const t=ms(a.at)
    if(kind!==d.kind || !isRole(role) || (kind>6 && role!=='guided_practice') || t>at) throw Error('invalid_study_attempt')
    const response=a.response.trim()
    if (item.choices.length && !item.choices.some((_,i)=>String(i+1)===response)) throw Error('invalid_study_choice')
    return {item,t,role,response}
  }).sort((a,b)=>a.t-b.t)
  const feedback:{id:string;role:Role;correct:boolean|null;explanation:string;eligibleFirst:boolean}[]=[]
  let start:number|null=null
  const done=new Set<string>()
  const metrics=roles.map(role=>({role,observed:0,correct:0}))
  for (const {item,t,role,response} of attempts) {
    if (item.day===7 && (role!=='delayed_check' || start===null || t<start+week)) throw Error('delayed_not_due')
    if(role==='delayed_check' && (start===null || t<start+week || item.day===0)) throw Error('delayed_not_due')
    const eligibleFirst=!exposed.some(x=>related(x,item)) && !item.rubric
    const correct=item.rubric ? null : response===item.answer
    if (start===null && role!=='delayed_check' && correct!==null) start=t
    feedback.push({id:item.id,role,correct,eligibleFirst,explanation:item.rubric??item.explanation})
    if(eligibleFirst) {
      const metric=metrics.find(m=>m.role===role)!
      metric.observed++
      if(correct) metric.correct++
    }
    exposed.push(item)
    if(role===d.role) done.add(item.id)
  }
  // Two responses about one passage are a single paired observation, never
  // two independent checks. Keep the first answer even when a retry is right.
  const first=book.items.map(item=>feedback.find(f=>f.id===item.id && f.role===d.role))
  const pair=d.kind===4 && first[0] && first[1] ? {
    answer:first[0].correct,evidence:first[1].correct,both:first[0].correct===true && first[1].correct===true,
    independentEvidence:false,
  } : null
  const next=pair && !pair.both ? (pair.answer?'답은 맞았습니다. 직접 근거와 배경 정보를 대조하세요.':
    pair.evidence?'직접 근거를 찾았습니다. 그 문장의 의미와 빈칸 양쪽을 연결하세요.':'관찰을 먼저 찾고 결론과 연결하세요.') :
    first.some(f=>f?.correct===false) ? (d.kind===1?'빌리는 쪽과 빌려주는 쪽을 바꿔 보고 주어를 다시 확인하세요.':
      d.kind===2?'제목에 빠진 문단이나 지문에 없는 주장을 찾아보세요.':
      d.kind===3?'바뀐 수량이나 시간 조건을 원문과 나란히 놓고 비교하세요.':
      d.kind===5?'only 바로 뒤에 오는 표현과 한정되는 범위를 연결하세요.':'오답 근거를 대조하고 다른 지문으로 다시 연습하세요.') : null
  const due=d.role==='delayed_check' && start!==null ? new Date(start+week).toISOString() : null
  const waiting=d.role==='delayed_check' && (!due||ms(due)>at)
  const available:Activity[]=[]
  for(const a of book.items){
    if(done.has(a.id) || (a.day===7 && d.role!=='delayed_check') ||
       (a.day===0 && d.role==='delayed_check')) continue
    if(d.role!=='guided_practice' && (a.rubric || [...exposed,...available].some(x=>related(a,x)))) continue
    available.push(a)
  }
  const finished=d.role==='guided_practice'?done.size:metrics.find(m=>m.role===d.role)!.observed
  const remaining=Math.max(0,d.requested-finished)
  const shortage=waiting?null:Math.max(0,remaining-available.length)
  const items=waiting?[]:available.slice(0,remaining).map(a=>({
    id:a.id, passage:d.kind===7?'듣기 활동은 그림과 음성이 있는 교재 화면에서 진행하세요.':a.passage,
    stem:a.stem,choices:a.choices,manual:!!a.rubric,
  }))
  return {...d,scope:'private_simulation',mastery:false,publication:false,liveSupply:false,
    title:book.title,finished,remaining,available:waiting?null:available.length,shortage,due,waiting,items,feedback,metrics,pair,next,
    reorder:shortage?{task:d.task,role:d.role,quantity:{unit:'문항',n:shortage},mapRevision:d.mapRevision,
      excludedFamilies:[...new Set([...exposed,...available].map(family))],status:'draft_only'}:null}
}
