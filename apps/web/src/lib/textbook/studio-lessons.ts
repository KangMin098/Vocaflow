import { examples, chart } from './studio-examples'
import { page } from './studio-render'

export interface LessonItem {
  id:string; passage:string; stem:string; choices:string[]; answer:string; explanation:string; rubric?:string
  family?:string; day?:number; voice?:'A'|'B'; scene?:number; adult?:string; revision?:string; values?:number[]; seconds?:number
}
export interface Lesson { kind:number; title:string; goal:string; items:LessonItem[] }

function ensure(ok:unknown,code:string): asserts ok { if(!ok) throw new Error('studio_'+code) }
function text(s:unknown):s is string { return typeof s==='string' && !!s.trim() && s.length<=4000 }
function validObject(x:unknown,fields:string):boolean {
  return !!x && typeof x==='object' && !Array.isArray(x) && Object.keys(x).every(k=>fields.split(' ').includes(k))
}
const extras:Record<number,string>={6:'family day',7:'voice scene',8:'adult scene',10:'revision values',12:'seconds'}
export function makeLesson(kind:number, override?:unknown):Lesson {
  ensure(Number.isInteger(kind)&&kind>=1&&kind<=12,'kind')
  const v=structuredClone(override===undefined?examples[kind-1]:override) as Lesson
  ensure(validObject(v,'kind title goal items')&&v.kind===kind&&text(v.title)&&text(v.goal)&&Array.isArray(v.items),'header')
  ensure(v.items.length===examples[kind-1]!.items.length,'item_count')
  const ids=new Set<string>()
  for(const [j,a] of v.items.entries()){
    ensure(validObject(a,'id passage stem choices answer explanation rubric '+(extras[kind]??''))&&text(a.id)&&/^[a-z][a-z0-9-]{0,39}$/.test(a.id)&&!ids.has(a.id),'id_or_fields')
    ids.add(a.id)
    ensure([a.passage,a.stem,a.answer,a.explanation].every(text)&&Array.isArray(a.choices)&&a.choices.every(text),'item_text')
    const count=a.choices.length
    ensure(count===examples[kind-1]!.items[j]!.choices.length&&new Set(a.choices.map(s=>s.trim().normalize('NFC'))).size===count,'choices')
    if(count) ensure(/^[1-5]$/.test(a.answer)&&Number(a.answer)<=count,'key')
    ensure([8,9,11].includes(kind)?text(a.rubric):a.rubric===undefined,'rubric')
    if(kind===1) ensure(a.passage.includes('___')&&(count>0||(/^[a-z]+$/.test(a.answer)&&!a.passage.toLowerCase().split(/[^a-z]+/).includes(a.answer))),'recall')
    if(kind===2) ensure(!j||a.passage!==v.items[0]!.passage,'repeat_text')
    if(kind===3) ensure(a.passage===v.items[0]!.passage,'condition_source')
    if(kind===4) ensure(!j||(a.passage===v.items[0]!.passage&&a.choices.every(c=>a.passage.includes(c))),'quote')
    if(kind===5) ensure(j===2?a.passage!==v.items[0]!.passage:a.passage===v.items[0]!.passage&&a.passage.includes('\n'),'contrast')
    if(kind===6) ensure(text(a.family)&&a.day===j*7&&(!j||a.family!==v.items[0]!.family&&a.passage!==v.items[0]!.passage),'source_family')
    if(kind===7) ensure(a.voice===(j%2?'B':'A')&&a.scene===(j<2?1:2)&&a.choices.every(c=>['cat','sun','ball'].includes(c))&&a.passage==='Touch the '+a.choices[Number(a.answer)-1]+'.','picture_audio')
    if(kind===8) ensure(text(a.adult)&&a.scene===j+1&&/^[samtipnc .!?]+$/i.test(a.passage),'decoding')
    if(kind===9) ensure(a.passage.split('\n').length>=3 && a.passage.split('\n').slice(0,2).join('\n')===v.items[0]!.passage.split('\n').slice(0,2).join('\n'),'shared_evidence')
    if(kind===10){
      ensure(text(a.revision)&&Array.isArray(a.values)&&a.values.length===2&&a.values.every(n=>Number.isSafeInteger(n)&&n>=0&&n<=100000),'table_data')
      const expected=chart(a.id,a.revision,a.values[0]!,a.values[1]!)
      ensure(a.passage===expected.passage&&a.answer===expected.answer&&a.explanation===expected.explanation&&a.stem===expected.stem&&JSON.stringify(a.choices)===JSON.stringify(expected.choices),'stale_chart')
      if(j)ensure(a.revision!==v.items[0]!.revision&&a.values.filter((n,k)=>n!==v.items[0]!.values![k]).length===1,'table_revision')
    }
    if(kind===11)ensure(j?a.passage.startsWith(v.items[0]!.passage+'\nC · '):a.passage.startsWith('A · ')&&a.passage.includes('\nB · '),'argument')
    if(kind===12)ensure(j?a.seconds===0&&a.passage!==v.items[0]!.passage:Number.isInteger(a.seconds)&&a.seconds!>0&&a.seconds!<=3600,'clock')
  }
  return v
}
export function renderLesson(v:Lesson,role:'student'|'teacher'):string {
  ensure(role==='student'||role==='teacher','role')
  return page(makeLesson(v.kind,v),role)
}
export { chart }
