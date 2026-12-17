import type { Unit, Task } from './types'
import { fingerprint } from '../studio-receipt'

const norm=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')
function assert(x:unknown):asserts x{if(!x)throw Error('studio_originals')}
function record(x:unknown):asserts x is Record<string,unknown>{
 assert(x!==null&&typeof x==='object'&&!Array.isArray(x))
}
function text(x:unknown){
 assert(typeof x==='string'&&x.trim()&&x.length<=3500&&!/[\u0000-\u0008\u000B-\u001F\u202A-\u202E]/u.test(x.replaceAll('\r','')))
 return x.trim()
}
function task(x:unknown):Task{
 record(x)
 return {text:text(x.text),prompt:text(x.prompt),answer:text(x.answer),why:text(x.why),
  ...(x.audio===undefined?{}:{audio:text(x.audio)}),...(x.art===undefined?{}:{art:text(x.art)})}
}
// Compare content, not the caller's local label. Longer near-copies need manual separation.
function features(t:Task){
 const source=(t.audio??'')+' '+t.text
 const words=source.toLowerCase().normalize('NFKC').match(/[a-z0-9]+/g)??[]
 const grams=new Set(words.slice(2).map((_,i)=>words.slice(i,i+3).join(' ')))
 return {exact:fingerprint(norm(source)+(t.art??'').trim()),grams}
}
export function independent(list:Unit[]){
 const used=list.flatMap(u=>u.steps.map(features))
 for(const u of list)for(const t of [u.a,u.b]){
  const next=features(t)
  for(const f of used){
   assert(f.exact!==next.exact)
   const min=Math.min(next.grams.size,f.grams.size)
   if(min>=8){
    let count=0
    for(const g of next.grams)if(f.grams.has(g))count++
    assert(count/min<0.85)
   }
  }
  used.push(next)
 }
}
export function importBank(payload:unknown,builtIn:Unit[]){
 record(payload)
 assert(payload.original===true&&payload.transfer==='claude-review-only'&&Array.isArray(payload.entries)&&payload.entries.length&&payload.entries.length<=44)
 const bank=payload.entries.map(item=>{
  record(item)
  const ref=text(item.reference)
  assert(ref.length>=6&&ref.length<=200)
  const u=item.unit
  record(u)
  const id=u.id
  assert(typeof id==='number'&&builtIn[id-1]?.id===id&&Array.isArray(u.steps)&&u.steps.length>=2&&u.steps.length<=12)
  const unit={id,title:text(u.title),goal:text(u.goal),teach:text(u.teach),steps:u.steps.map(task),a:task(u.a),b:task(u.b),follow:text(u.follow)}
  const base=builtIn[id-1]!
  const tasks=(x:Unit)=>[...x.steps,x.a,x.b]
  if(tasks(base).some(t=>t.audio))assert(tasks(unit).some(t=>t.audio))
  if(tasks(base).some(t=>t.art))assert(tasks(unit).some(t=>t.art))
  return {unit,reference:ref}
 })
 assert(new Set(bank.map(b=>b.unit.id)).size===bank.length)
 const extra=bank.map(b=>b.unit)
 independent([...builtIn,...extra])
 return bank
}
