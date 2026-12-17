import type { Unit, Task } from './types'

export type Exposure = 'unknown' | 'clear' | 'seen'
export type Outcome = 'pending' | 'correct' | 'wrong'
export type Input = {
  start:string
  outcome:Outcome
  reason:boolean
  hint:boolean
  exposure:{ A:Exposure; B:Exposure }
}
const norm=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[\s\p{P}\u200b]/gu,'')
function parts(task: Task) {
  return { text:norm(task.text), audio:norm(task.audio ?? ''), art:norm(task.art ?? '') }
}
function after(start:string,days:number) {
  const d=new Date(start+'T00:00:00Z')
  if(!/^\d{4}-\d{2}-\d{2}$/.test(start)||!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==start) throw Error('invalid_start')
  d.setUTCDate(d.getUTCDate()+days)
  return d.toISOString().slice(0,10)
}
export function rangePlan(unit:Unit,input:Input){
  const pool=unit.steps.map(parts)
  const a=parts(unit.a), b=parts(unit.b)
  const same=a.text===b.text||Boolean(a.audio&&a.audio===b.audio)
  const slots=['A','B'] as const
  const eligible=slots.filter(slot=>{
    const p=parts(slot==='A'?unit.a:unit.b)
    const duplicate=pool.some(other=>other.text===p.text || (!!p.audio&&other.audio===p.audio))
    pool.push(p)
    return !!p.text&&!duplicate&&input.exposure[slot]==='clear'&&(!same||input.exposure.B==='clear')
  })
  const next=input.outcome==='pending'?'지도 연습의 첫 응답을 먼저 확인하세요.':
    input.outcome==='wrong'?unit.follow:
    !input.reason?'답을 고른 이유를 짚거나 같은 동작을 도움 없이 다시 보여 주세요.':
    input.hint?'예시를 덮고 다른 장면에서 도움 없이 시도하세요.':'새 자료로 같은 기능을 다시 확인하세요.'
  const reviews=[7,30].map((days,i)=>({days,date:after(input.start,days),form:i<eligible.length?eligible[i]!:'신규 필요' as const}))
  return {next,reviews,shortage:2-eligible.length}
}
async function sha(value:string) {
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))
  return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('')
}
export async function orderDraft(unit:Unit,digest:string,input:Input) {
  if(!/^[a-f0-9]{64}$/i.test(digest)) throw Error('invalid_edition')
  const plan=rangePlan(unit,input)
  if(!plan.shortage)throw Error('no_shortage')
  const exclude=await Promise.all([...unit.steps,unit.a,unit.b].map(async t=>{
    const p=parts(t)
    return { text:await sha(p.text),audio:p.audio?await sha(p.audio):null,art:p.art?await sha(p.art):null }
  }))
  return {schema:'everyen.private-repractice/1',edition:digest,kind:unit.id,quantity:plan.shortage,
    offsets:plan.reviews.filter(r=>r.form==='신규 필요').map(r=>r.days),
    exclude,normalization:'NFKC lowercase, remove whitespace, punctuation and U+200B; SHA-256 UTF-8',
    constraints:['새 지문과 새 음원 대본 사용','번안·유사 소재와 개인 노출 이력 재확인','Claude Code 독립 검수 후 별도 공급 승인'],
    submitted:false,mastery:false}
}
