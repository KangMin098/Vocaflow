import { describe, expect, it } from 'vitest'

import { examples } from './studio-examples'
import { checkSources, originalRights, studyExample, studyPlan } from './studio-learning'

const now='2026-12-17T00:00:00Z'
const before='2026-12-10T00:00:00Z'
const d=studyExample.demand
const h=studyExample.history
const delayed={...d,task:'e.evidence_location',kind:6,role:'delayed_check',quantity:1}
describe('studio source lineage and local map rehearsal',()=>{
  it('preserves raw coordinates and excludes text from metadata',()=>{
    const info=checkSources(examples,originalRights)
    expect(info.sources.length).toBe(examples.flatMap(l=>l.items).length)
    expect(JSON.stringify(info)).not.toContain(examples[0]!.items[0]!.passage)
    expect(info.externalTransfer).toBe(false)
    expect(info.uniquePassages).toBeLessThan(info.sources.length)
    const first=structuredClone(examples[0]!)
    first.items[0]!.passage='인사 😀\r\n\r\nWe meet.'
    expect(checkSources([first],originalRights).sources[0]!.paragraphs[1]!.start).toBe('인사 😀\r\n\r\n'.length)
  })
  it('holds unknown, expired and defective sources',()=>{
    for(const rights of [null,{...originalRights,reference:''},{...originalRights,adaptation:false},{...originalRights,expiresAt:'2020-12-01T00:00:00Z'}]){
      expect(()=>checkSources(examples,rights)).toThrow()
    }
    const bad=structuredClone(examples[0]!)
    bad.items[0]!.passage='Let be a graph with n vertices.'
    expect(()=>checkSources([bad],originalRights)).toThrow('source_extraction_hold')
  })
  it('reads selected map line and excludes repeated passages, protects answers',()=>{
    const line={task:'e.option_correspondence',role:'independent_check',quantity:{n:3,unit:'문항'}}
    const demand={kind:3,role:line.role,asOf:before,lines:[line],key:'demo',definitionVersion:'1'}
    const p=studyPlan(examples,h,demand,now)
    expect(p.items).toHaveLength(1)
    expect(p.items[0]).not.toHaveProperty('answer')
    expect(p.items[0]).not.toHaveProperty('explanation')
    expect(p.reorder?.quantity.n).toBe(2)
    expect(p.mastery).toBe(false)
    expect(()=>studyPlan(examples,h,{...demand,lines:[line,line]},now)).toThrow('map_line_not_unique')
    expect(studyPlan(examples,{...h,seen:['condition']},demand,now).available).toBe(0)
  })
  it('keeps unknown history distinct from zero and rejects mismatched tasks',()=>{
    for(const history of [null,{...h,read:'error'},{...h,seen:['unavailable']}]){
      expect(()=>studyPlan(examples,history,d,now)).toThrow()
    }
    expect(()=>studyPlan(examples,h,{...d,task:'r.central_meaning'},now)).toThrow()
  })
  it('retains the first result, never grades a free essay as an answer',()=>{
    const attempt={id:'owner',response:'1',at:before}
    const p=studyPlan(examples,{seen:[],attempts:[attempt,{...attempt,at:now,response:'2'}]},d,now)
    expect(p.metrics[0]).toMatchObject({observed:1,correct:0})
    expect(p.finished).toBe(1)
    expect(()=>studyPlan(examples,{seen:[],attempts:[{...attempt,response:'9'}]},d,now)).toThrow()
    const manual=studyPlan(examples,{seen:[],attempts:[{...attempt,id:'draft',response:'sample'}]},
      {...d,kind:11,task:'private.11'},now)
    expect(manual.feedback[0]!.correct).toBeNull()
    expect(manual.metrics[0]!.observed).toBe(0)
  })
  it('keeps missed evidence distinct from a correct blank without double counting',()=>{
    const r=studyPlan(examples,{seen:[],attempts:[{id:'effect',response:'2',at:before},
      {id:'proof',response:'1',at:now}]},{...d,kind:4,task:'e.evidence_location',quantity:2},now)
    expect(r.pair).toMatchObject({answer:true,evidence:false,both:false})
    expect(r.next).toContain('직접 근거')
    expect(r.metrics[0]!.observed).toBe(1)
  })
  it('holds delayed work for seven days then checks a different source and excludes near copies',()=>{
    const history={seen:[],attempts:[{id:'now',response:'1',role:'transfer',at:before}]}
    const early=studyPlan(examples,history,delayed,before)
    expect(early.waiting).toBe(true)
    expect(early.shortage).toBeNull()
    const ready=studyPlan(examples,history,delayed,now)
    expect(ready.items.map(x=>x.id)).toEqual(['later'])
    expect(ready.metrics[2]!.observed).toBe(1)
    const copy=structuredClone(examples[5]!)
    copy.items[1]!.passage=copy.items[0]!.passage+' The result was clear.'
    expect(studyPlan([copy],history,delayed,now).shortage).toBe(1)
    const submitted={...history,attempts:[...history.attempts,{id:'later',response:'3',role:'delayed_check',at:now}]}
    expect(studyPlan(examples,submitted,delayed,now).metrics[3]).toMatchObject({observed:1,correct:1})
  })
})
