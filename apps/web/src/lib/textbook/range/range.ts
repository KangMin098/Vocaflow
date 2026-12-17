import { importBank, independent } from './bank'
import { volumeGate } from './volume'
import { createHmac, randomUUID } from 'node:crypto'
import { mkdir,readFile,writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { uuid,fingerprint } from '../studio-receipt'
import { catalog } from './catalog'
import { early } from './early'
import { middle } from './middle'
import { upper } from './upper'
import { pages } from './pages'
import type { Unit,Task } from './types'

export const units=[...early,...middle,...upper]
const hash=(v:unknown)=>fingerprint(JSON.stringify(v))
const okText=(x:unknown):x is string=>typeof x==='string'&&!!x.trim()
function check(ok:unknown,reason='studio_receipt'):asserts ok {if(!ok) throw Error(reason)}
const scope={publication:false,claimAuthorized:false,mastery:false,app_supply:false,official:false,levelCalibrated:false}
const norm=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')
export function stimulus(t:Task){return norm([t.text,t.art,t.audio].filter(Boolean).join(' '))}
export function validate(list:Unit[]){
 const seen=new Set<string>()
 for(const u of list){
  check(catalog[u.id-1]?.id===u.id&&u.steps.length>=2&&[u.title,u.goal,u.teach,u.follow].every(okText),'studio_volume')
  for(const t of [...u.steps,u.a,u.b])check([t.text,t.prompt,t.answer,t.why].every(okText)&&stimulus(t),'studio_fields')
  check(Boolean(u.a.audio)===Boolean(u.b.audio)&&Boolean(u.a.art)===Boolean(u.b.art),'studio_pair')
  for(const t of u.steps)for(const s of [stimulus(t),norm(t.text),norm(t.audio||'')])if(s)seen.add(s)
 }
 for(const u of list)for(const t of [u.a,u.b]){
  const k=stimulus(t)
  check(!seen.has(k)&&(!t.audio||!seen.has(norm(t.audio))),'studio_leak')
  seen.add(k)
  if(t.audio)seen.add(norm(t.audio))
 }
}
function build(ids:number[],bank?:unknown){
 check(Array.isArray(ids)&&ids.length>0&&ids.length<=44&&new Set(ids).size===ids.length&&ids.every(i=>Number.isInteger(i)&&units[i-1]?.id===i),'studio_kinds')
 const order=bank===undefined?undefined:importBank(bank,units)
 const list=order?order.map(o=>o.unit):ids.map(i=>units[i-1]!)
 check(list.length===ids.length&&list.every((u,i)=>u.id===ids[i]),'studio_kinds')
 if(order)validate([...units,...list])
 validate(units)
 independent(units)
 return list.map(unit=>{
  const profile=catalog[unit.id-1]!
  const render=order?'licensed-unit-v1/'+fingerprint(order.find(o=>o.unit.id===unit.id)!.reference):'private-unit-v1'
  return {unit,profile,render,hash:hash([profile,unit,render])}
 })
}
async function signed(file:string,secret:Buffer){
 const {payload,signature}=JSON.parse(await readFile(file,'utf8'))
 check(secret.length===32&&typeof payload==='string'&&createHmac('sha256',secret).update(payload).digest('hex')===signature)
 return JSON.parse(payload)
}
type Vote={models:string[];session:string;promptHash:string;result:unknown}
export type Verdict={checks:string[];reason:string;match:'direct'|'partial'|'absent';gap:string}
export function assess(votes:Vote[],u:Unit){
 const n=u.steps.length+2
 check(Array.isArray(votes)&&votes.length===3&&new Set(votes.map(v=>v.session.toLowerCase())).size===3)
 votes.forEach((v,i)=>{
  check(uuid(v.session)&&v.models.length&&v.models.every(m=>/^claude[-.]/i.test(m))&&/^[a-f0-9]{64}$/.test(v.promptHash))
  if(i!==2)check(Array.isArray(v.result)&&v.result.length===n&&v.result.every(okText))
 })
 const key=votes[2]!.result as Verdict
 check(Array.isArray(key.checks)&&key.checks.length===n&&key.checks.every(c=>['pass','hold','fail'].includes(c))&&
  okText(key.reason)&&okText(key.gap)&&['direct','partial','absent'].includes(key.match))
 return {...key,id:u.id}
}
export async function range(root:string,uid:string,input:Record<string,unknown>){
 const actor=fingerprint(uid)
 const base=join(root,'range')
 if(input.action==='studio.range.create'){
  const imported=input.bank===undefined?undefined:importBank(input.bank,units)
  const ids=imported?.map(o=>o.unit.id)??input.ids??catalog.map(p=>p.id)
  const id=randomUUID(), entries=build(ids as number[],input.bank)
  const folder=join(root,id)
  await mkdir(folder,{recursive:true})
  const raw=JSON.stringify({id,producer:actor,schema:'range/1',entries,bank:imported?{entries:imported,original:true,transfer:'claude-review-only'}:undefined})
  await writeFile(join(folder,'range.json'),raw,{flag:'wx',mode:0o600})
  return {id,digest:fingerprint(raw),status:'review_required',scope}
 }
 check(uuid(input.id),'studio_id')
 const id=input.id,folder=join(root,id)
 const raw=await readFile(join(folder,'range.json'),'utf8')
 const request=JSON.parse(raw)
 const entries=build(request.entries.map((e:{unit:Unit})=>e.unit.id),request.bank)
 check(request.id===id&&request.schema==='range/1'&&hash(entries)===hash(request.entries),'studio_stale')
 const secret=await readFile(join(root,'.review-key'))
 const digest=fingerprint(raw)
 check((await signed(join(folder,'range-proof.json'),secret)).request===digest)
 const results=await Promise.all(entries.map(async e=>{
  const record=await signed(base+'-'+e.hash+'.json',secret)
  check(record.hash===e.hash)
  return assess(record.votes,e.unit)
 }))
 const status=results.every(r=>r.checks.every(c=>c==='pass'))?'pass':'hold'
 const proof=hash([digest,results])
 const file=join(folder,'range-operator.json')
 if(input.action==='studio.range.accept'){
  check(actor!==request.producer,'studio_self')
  if(status==='pass')try{await writeFile(file,JSON.stringify({actor,proof}),{flag:'wx',mode:0o600})}
  catch(e){if((e as NodeJS.ErrnoException).code!=='EEXIST')throw e}
  return {id,status,results,digest,proof,scope}
 }
 check(status==='pass','studio_not_passed')
 const operator=JSON.parse(await readFile(file,'utf8'))
 check(operator.proof===proof&&operator.actor!==request.producer)
 if(input.action==='studio.range.study'){
  const entry=entries.find(e=>e.unit.id===input.kind)
  check(entry,'studio_kinds')
  return {digest:entry.hash,status,proof,scope}
 }
 check(input.action==='studio.range.preview','studio_action')
 const books=entries.map((e,i)=>({...e,results:results[i]!,volume:volumeGate(e.unit.id,[e.unit]),...pages(e.unit,e.hash,root)}))
 return {id,digest,status,proof,scope,books}
}
