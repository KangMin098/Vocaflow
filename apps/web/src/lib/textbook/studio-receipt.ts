import { createHash, createHmac, timingSafeEqual } from 'node:crypto'
import type { Lesson } from './studio-lessons'
export const fingerprint=(text:string)=>createHash('sha256').update(text).digest('hex')
export const uuid=(x:unknown):x is string=>typeof x==='string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(x)
type Issue={id:string;severity:'hold'|'fail'|'note';reason:string}
type Vote={role:string;session:string;models:string[];promptHash:string;answers:Record<string,string>;issues:Issue[];rubrics?:Record<string,{verdict:'pass'|'hold'|'fail';reason:string}>}
export function verifyReceipt(raw:string, receipt:{payload:string;signature:string},secret:Buffer, lessons:Lesson[]){
  const bad=()=>{throw Error('studio_receipt')}
  if(secret.length!==32||typeof receipt.payload!=='string'||!/^[a-f0-9]{64}$/.test(receipt.signature)) bad()
  const sig=createHmac('sha256',secret).update(receipt.payload).digest()
  if(!timingSafeEqual(sig,Buffer.from(receipt.signature,'hex'))) bad()
  const {request,votes}=JSON.parse(receipt.payload) as {request:string;votes:Vote[]}
  const items=lessons.flatMap(v=>v.items.map(a=>({...a,kind:v.kind})))
  if(request!==fingerprint(raw)||!Array.isArray(votes)||votes.length!==3||!items.length) bad()
  const sessions=new Set<string>()
  const findings:Issue[]=[]
  for(const role of ['solve','challenge','key']){
    const vote=votes.find(v=>v.role===role)
    if(!vote) return bad()
    if(!uuid(vote.session)||!Array.isArray(vote.models)||!vote.models.length||!vote.models.every(m=>/^claude[-.]/i.test(m))
      ||!/^[a-f0-9]{64}$/.test(vote.promptHash)||!Array.isArray(vote.issues)||Object.keys(vote.answers).length!==items.length) bad()
    if(role==='key' && Object.keys(vote.rubrics??{}).length!==items.filter(a=>a.rubric).length) bad()
    sessions.add(vote.session.toLowerCase())
    for(const [i,a] of items.entries()){
      const id=String(i+1), answer=vote.answers[id]
      if(typeof answer!=='string'||!answer.trim()) return bad()
      if(role==='key' && a.rubric){
        const check=vote.rubrics?.[id]
        if(!check||!['pass','hold','fail'].includes(check.verdict)||typeof check.reason!=='string'||!check.reason.trim()) return bad()
        if(check.verdict!=='pass') findings.push({id,severity:check.verdict,reason:check.reason})
      }
      if(!a.rubric && a.answer.trim()!==answer.trim()) findings.push({id,severity:'hold',reason:role+' 정답 불일치'})
    }
    for(const f of vote.issues){
      if(typeof f.id!=='string'||!(/^[1-9][0-9]*$/).test(f.id)||Number(f.id)>items.length||
        !['note','hold','fail'].includes(f.severity)||typeof f.reason!=='string'||!f.reason.trim()) bad()
      findings.push({...f,reason:role+' · '+f.reason})
    }
  }
  if(sessions.size!==3) bad()
  const status=findings.some(f=>f.severity==='fail')?'fail':findings.some(f=>f.severity==='hold')?'hold':'pass'
  return {status,review:'local_cli_screening',providerAttested:false, sessions:sessions.size, proof:fingerprint(receipt.payload),
    findings:findings.map(f=>({...f,kind:items[+f.id-1]!.kind,item:items[+f.id-1]!.id})),
    activities:items.length, rubricCount:items.filter(i=>i.rubric).length}
}
