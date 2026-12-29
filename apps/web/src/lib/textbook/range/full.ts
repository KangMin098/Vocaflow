import {miniEdition,miniSource} from './mini34'
import {pictureDraft} from './picture-draft'
import {apexAudit} from './apex33'
import {patternAudit} from './pattern-audit'
import {spellingAudit} from './spelling-audit'
import { publisherCheck } from './publisher-check'
import { readingAudit } from './reading-course'
import { listeningAudit } from './listening-audit'
import { createHmac, randomUUID } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fingerprint, uuid } from '../studio-receipt'
import { catalog } from './catalog'
import { fullEarly } from './full-early'
import { fullMiddle } from './full-middle'
import { mockAudit } from './mock-audit'
import { fullUpper } from './full-upper'
import { volumeGate } from './volume'
import { fullPages, mediaInventory } from './full-print'
import type { Unit, Task } from './types'

function required(v:unknown,message='studio_receipt'): asserts v {if(!v)throw Error(message)}
const hash=(value:unknown)=>fingerprint(JSON.stringify(value))
const text=(s:unknown):s is string=>typeof s==='string'&&!!s.trim()&&s.length<12000
const norm=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')
const scope={claimAuthorized:false,publication:false,productionRights:false,liveSupply:false,mastery:false}
const fields=(obj:object,keys:string)=>Object.keys(obj).every(k=>keys.split(' ').includes(k))
const all=(u:Unit)=>[...u.steps,u.a,u.b]
export function fullUnits(id:number):Unit[]{
 required(Number.isInteger(id)&&id>=1&&id<=44,'studio_kinds')
 return id<=18?fullEarly(id):id<=32?fullMiddle(id):fullUpper(id)
}
function validateTask(t:Task){
 required(t&&fields(t,'text prompt answer why audio art')&&[t.text,t.prompt,t.answer,t.why].every(text)&&
  (t.audio===undefined||text(t.audio))&&(t.art===undefined||text(t.art)),'studio_fields')
}
// Count the English stimulus, not separate instructions or the solution.
const passageMinimum={13:12,15:16,16:12,27:16,28:22,29:14}
export function passageAudit(id:keyof typeof passageMinimum,units:Unit[]){
 const from={13:0,15:0,16:0,27:8,28:10,29:0}[id]
 const minimum=passageMinimum[id]
 const phrases=new Map<string,string>()
 const blockers=new Set<string>()
 const lengths:number[]=[]
 if(units.length<minimum)blockers.add('실전 독해 단원 부족')
 for(const [i,u] of units.entries()){
  if(i>=from&&u.steps.length!==2)blockers.add((i+1)+'단원 실전 연습 2편 확인')
  const floor=id===13?80:id===16?70:id!==29?55:i<3?105:i<6?120:i<10?125:145
  for(const [j,t] of all(u).entries()){
   const label=(i+1)+'단원 '+(['연습 1','연습 2','평가 A','평가 B'][j]??String(j+1))
   const words=t.text.toLowerCase().match(/[a-z]+(?:['’-][a-z]+)*/g)??[]
   if(id===13||id===15||id===16){
    const [min,max]=id!==15?[floor,id===13?105:90] as const:
     i<4?[75,95] as const:i<8?[100,120] as const:i<12?[125,150] as const:
     j<2?[255,300] as const:[150,185] as const
    if(id===15){
     if(words.length<min)blockers.add(label+' 본문 '+min+'단어 미만')
     if(t.text.trim().split(/\r?\n\s*\r?\n/).length<2)blockers.add(label+' 장면 구분 확인')
    }
    const badges=id===16?'①②③':'①②'
    if(words.length>max)blockers.add(label+' 본문 '+max+'단어 초과')
    for(const [field,value] of [['발문',t.prompt],['정답',t.answer],['해설',t.why]] as const){
     const parts=value.split(/[①②③]/u)
     if(value.match(/[①②③④⑤⑥⑦⑧⑨⑩]/gu)?.join('')!==badges||parts.slice(1).some(v=>!v.trim()))blockers.add(label+' '+field+(id===16?' 세 영역 확인':' 두 영역 확인'))
    }
   }
   if(i>=from){
    lengths.push(words.length)
    if(id!==15&&words.length<floor)blockers.add(label+' 본문 '+floor+'단어 미만')
   }
   for(let k=0;k+12<=words.length;k++){
    const key=words.slice(k,k+12).join(' ')
    const prior=phrases.get(key)
    if(prior&&prior!==label)blockers.add(label+'에서 '+prior+'의 연속 12단어 재사용')
    phrases.set(key,label)
   }
  }
 }
 return {minimum,start:from+1,passages:lengths.length,lengths,blockers:[...blockers]}
}
export function inspectVolume(id:number,units:Unit[],source:string){
 const profile=catalog[id-1]
 required(profile&&profile.id===id&&text(source)&&Array.isArray(units)&&units.length&&units.length<=80,'studio_volume')
 const blockers:string[]=[]
 const priorWords=new Set<string>()
 const family=new Set<string>(), seen=new Set<string>(), audio=new Set<string>()
 const targets=new Set<string>()
 const enriched=units.map((u,i)=>{
  required(u&&u.id===id&&fields(u,'id title goal teach steps a b follow headwords')&&
    [u.title,u.goal,u.teach,u.follow].every(text)&&Array.isArray(u.steps)&&u.steps.length>=2&&u.steps.length<=60&&
    (u.headwords===undefined||(Array.isArray(u.headwords)&&u.headwords.every(text))),'studio_fields')
  const items=all(u)
  items.forEach(validateTask)
  const origin=hash(u.steps.map(t=>[norm(t.text),norm(t.audio||''),t.art||'']))
  if(family.has(origin))blockers.push((i+1)+'단원 원문군 중복')
  family.add(origin)
  for(const t of items){
   const key=norm(t.text)
   if(!key||seen.has(key))blockers.push((i+1)+'단원 본문 중복 또는 누락')
   if(key.length>=15&&norm(u.teach).includes(key))blockers.push((i+1)+'단원 시범에 연습·평가 본문 노출')
   seen.add(key)
   if(t.audio){
    const line=norm(t.audio)
    if(audio.has(line))blockers.push((i+1)+'단원 대본 중복')
    audio.add(line)
   }
  }
  if(id===3||id===6){
   const words=(v:string)=>v.toLowerCase().match(/[a-z]+/g)??[]
   const taught=new Set(u.steps.flatMap(t=>words(id===3?t.audio||'':t.text)))
   if(id===6){
    for(const w of [...taught,...words(u.teach)])priorWords.add(w)
   }
   for(const t of [u.a,u.b]){
    const tested=id===3?[...words(t.audio||'').slice(0,1),...words(t.answer)]:words(t.text)
    if(tested.some(w=>(id===6?priorWords:taught).has(w)))blockers.push((i+1)+'단원 새 낱말 평가에 연습 낱말 재사용')
    if(id===6)for(const w of tested)priorWords.add(w)
   }
  }
  if([1,3,7,8,10,23].includes(id)&&(!u.steps.some(t=>t.audio)||!u.a.audio||!u.b.audio))blockers.push((i+1)+'단원 듣기 누락')
  if([2,4,11].includes(id)&&(!u.steps.some(t=>t.art)||!u.a.art||!u.b.art))blockers.push((i+1)+'단원 그림 누락')
  if(id===37&&(items.length!==45||items.filter(t=>t.audio).length!==17))blockers.push((i+1)+'회 듣기 17·독해 28 구성 불일치')
  if([7,11,19,20,31].includes(id)){
   const words=new Set(items.flatMap(t=>(t.text+' '+(t.audio||'')).toLowerCase().match(/[a-z]+/g)||[]))
   const fresh=new Set((u.headwords||[]).map(w=>w.toLowerCase()).filter(w=>words.has(w)&&!targets.has(w)))
   if(fresh.size<2)blockers.push((i+1)+'단원 새 표제어 근거 부족')
   for(const w of fresh)targets.add(w)
  }
  return {...u,editorialEvidence:{family:origin,sourceRef:source,headwords:u.headwords}}
 })
 const extended=id===13||id===15||id===16||id===27||id===28||id===29?passageAudit(id,units):undefined
 if(extended)blockers.push(...extended.blockers)
 const reading=id===22?readingAudit(units):undefined
 if(reading)blockers.push(...reading.blockers)
 const listening=id===23?listeningAudit(units):undefined
 if(listening)blockers.push(...listening.blockers)
 const comparison=id===37?mockAudit(units):undefined
 if(comparison)blockers.push(...comparison.blockers)
 if(id===33)blockers.push(...apexAudit(units))
 if(id===5)blockers.push(...patternAudit(units).blockers)
 const spelling=id===7?spellingAudit(units):undefined
 if(spelling)blockers.push(...spelling.blockers)
 const gate=volumeGate(id,enriched)
 const minimum=Math.max(gate.minimum,extended?.minimum??0,id===7?55:id===5?12:id===33?16:0)
 const requirements=minimum===gate.minimum?gate.requirements:[...gate.requirements,(id===5?'그림 말하기 편집 목표 · 최소 ':id===33?'유형별 독해 편집 목표 · 최소 ':id===7?'사이트워드 편집 목표 · 최소 ':'실전 지문 편집 목표 · 최소 ')+minimum+'단원']
 if(units.length<minimum)blockers.push('최소 단원 수 미달')
 const market=publisherCheck(id,units,makeDigest({profile,source,units}),targets.size,!blockers.length)
 return {id,name:profile.name,market,spelling,comparison,extended,reading,listening,minimum,count:units.length,activities:units.reduce((n,u)=>n+all(u).length,0),
  headwords:targets.size,sourceFamilies:family.size,source,blockers:[...new Set(blockers)],requirements,
  gaps:gate.gaps.filter(g=>!(id===37&&g==='듣기 대본 누락'&&!blockers.length)),scope}
}

type Vote={session:string;models:string[];promptHash:string;result:Record<string,unknown>}
type Block={ids:string[];votes:Vote[]}
// Local signed retry history showed omitted IDs followed by a contradictory pass.
// Revoke the affected key prompts only. Keep the original votes and proof hash intact.
const supersededChecks=new Map<string,string[]>([
 ['4dd4f1dde3607105b58df13e3f08a3d58249d47a92bc64b14a873df688dcab63',['1-2','2-2','3-2','4-2','5-2','6-2','7-2','7-B','8-2']],
 ['1d233f5b3832016e8f4bb601a806d68bbb4b5afbafb27310c4a81a4a17277220',['6-B','7-B','8-A']],
 ['6d49eda4ff2f5f3ace93d74b40b47f43397a64eef3c076e51c2d41386dcf292c',['8-2']],
])
export function verdict(units:Unit[],blocks:Block[]){
 const expected=units.flatMap((u,i)=>[...u.steps.map((_,j)=>String(j+1)),'A','B'].map(k=>(i+1)+'-'+k))
 required(Array.isArray(blocks)&&hash(blocks.flatMap(b=>b.ids))===hash(expected))
 const sessions=new Set<string>()
 const checks=blocks.map(b=>{
  required(b.ids.length&&b.votes.length===3)
  for(const [i,v] of b.votes.entries()){
   required(uuid(v.session)&&!sessions.has(v.session.toLowerCase())&&Array.isArray(v.models)&&v.models.length&&v.models.every(m=>/^claude[-.]/i.test(m))&&/^[a-f0-9]{64}$/.test(v.promptHash))
   sessions.add(v.session.toLowerCase())
   if(i<2)required(Object.keys(v.result).length===b.ids.length&&b.ids.every(k=>text(v.result[k])))
  }
  const key=b.votes[2]!.result
  const status=key.checks as Record<string,string>
  required(status&&Object.keys(status).length===b.ids.length&&b.ids.every(k=>status[k]==='pass'||(text(status[k])&&/^hold:\s*\S/u.test(status[k]!)))&&
   ['partial','direct','absent'].includes(String(key.match))&&text(key.reason)&&text(key.gap))
  const effective={...status}
  for(const id of supersededChecks.get(b.votes[2]!.promptHash)??[]){
   required(b.ids.includes(id))
   if(effective[id]==='pass')effective[id]='hold: 이전 불완전 검수에서 제기된 이견이 해소되지 않았습니다. 수정본을 새 판본으로 검수하세요.'
  }
  return {checks:effective,reason:key.reason,gap:key.gap,match:key.match}
 })
 const holds=checks.flatMap(c=>Object.entries(c.checks).filter(([,v])=>v!=='pass'))
 return {status:holds.length?'hold':'pass',holds,checks,activities:expected.length,sessions:sessions.size,proof:hash(blocks)}
}

type Request={schema:string;producer:string;id:string;units:Unit[];source:string;profile:typeof catalog[number];digest:string;transfer:string}
const makeDigest=(r:Pick<Request,'units'|'source'|'profile'>)=>hash(['full/1',r.profile,r.source,r.units])
const save=(path:string,obj:unknown)=>writeFile(path,JSON.stringify(obj),{flag:'wx',mode:0o600})
export async function full(root:string,uid:string,input:Record<string,unknown>){
 const action=input.action,actor=fingerprint(uid)
 if(action==='studio.full.picture')return pictureDraft(root,input)
 if(action==='studio.full.inventory'){
  return {scope,rows:catalog.map(p=>{
   const units=fullUnits(p.id)
   return {...inspectVolume(p.id,units,'everyEN · 자체 개발 원고'),originUnits:units.map(u=>({title:u.title,digest:hash(u)}))}
  })}
 }
 if(action==='studio.full.create'){
  const kind=input.kind
  required(typeof kind==='number'&&Number.isInteger(kind)&&catalog[kind-1]?.id===kind,'studio_kinds')
  const profile=catalog[kind-1]!
  const custom=input.units!==undefined
  const mini=input.edition==='reading-mini'
  required(input.edition===undefined||(mini&&kind===34&&!custom),'studio_fields')
  if(custom)required(input.original===true&&input.transfer==='claude-review-only'&&text(input.source)&&input.source.length>=6&&input.source.length<=180,'studio_originals')
  const source=mini?miniSource:custom?String(input.source):'everyEN · 자체 개발 원고'
  const units=mini?miniEdition(fullUnits(37)):custom?input.units as Unit[]:fullUnits(kind)
  const report=inspectVolume(kind,units,source)
  if(report.blockers.length)return {status:'blocked',report,scope}
  const digest=makeDigest({profile,source,units})
  const id=randomUUID()
  await mkdir(join(root,id),{recursive:true})
  await save(join(root,id,'volume.json'),{schema:'everyen.full/1',producer:actor,id,digest,units,source,profile,transfer:'claude-review-only'})
  return {status:'review_required',id,digest,report,scope}
 }
 required(uuid(input.id),'studio_id')
 const id=input.id,folder=join(root,id)
 const raw=await readFile(join(folder,'volume.json'),'utf8')
 const req=JSON.parse(raw) as Request
 required(req.schema==='everyen.full/1'&&req.transfer==='claude-review-only'&&req.id===id&&makeDigest(req)===req.digest,'studio_stale')
 const {profile,source,units,digest}=req
 const report=inspectVolume(profile.id,units,source)
 required(!report.blockers.length,'studio_volume')
 if(action==='studio.full.draft'){
  required(actor===req.producer,'studio_self')
  return {id,digest,scope,report,units,source,original:false,transfer:'',kind:profile.id,status:'draft'}
 }
 const secret=await readFile(join(root,'.review-key'))
 const envelope=JSON.parse(await readFile(join(folder,'volume-proof.json'),'utf8'))
 required(secret.length===32&&typeof envelope.payload==='string'&&envelope.signature===createHmac('sha256',secret).update(envelope.payload).digest('hex'))
 const payload=JSON.parse(envelope.payload)
 required(payload.request===fingerprint(raw))
 const result=verdict(units,payload.blocks)
 const file=join(folder,'volume-operator.json')
 if(action==='studio.full.accept'){
  required(req.producer!==actor,'studio_self')
  if(result.status==='pass'){
   try{await save(file,{actor,digest,proof:result.proof})}
   catch(e){if((e as NodeJS.ErrnoException).code!=='EEXIST')throw e}
  }
  return {id,digest,scope,report,...result}
 }
 required(result.status==='pass','studio_not_passed')
 const acceptance=JSON.parse(await readFile(file,'utf8'))
 required(acceptance.actor!==req.producer&&/^[a-f0-9]{64}$/.test(acceptance.actor)&&acceptance.digest===digest&&result.proof===acceptance.proof)
 const media=mediaInventory(units,root)
 required(action==='studio.full.study'||action==='studio.full.preview','studio_action')
 const files=fullPages(units,profile.id,digest,root)
 const fileHashes=Object.fromEntries(Object.entries(files).map(([key,html])=>[key,fingerprint(html)]))
 const edition=hash(['full/print-2',digest,media.hash,fileHashes])
 if(action==='studio.full.study')return {digest:edition,status:result.status,proof:result.proof,scope}
 return {id,digest,edition,report,scope,...result,profile,media,units,fileHashes,files}
}
