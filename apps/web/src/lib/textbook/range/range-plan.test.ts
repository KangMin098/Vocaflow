import { describe, expect, it } from 'vitest'
import { early } from './early'
import { middle } from './middle'
import { upper } from './upper'
import { orderDraft, rangePlan, type Input } from './range-plan'

const data:Input={start:'2028-02-23',outcome:'correct',hint:false,reason:true,exposure:{A:'clear',B:'clear'}}
const book=early[0]!
describe('local review schedule',()=>{
  it('keeps all 44 manuscript pairs separate, including a leap day',()=>{
    const all=[...early,...middle,...upper]
    expect(all).toHaveLength(44)
    for(const unit of all){
      const plan=rangePlan(unit,data)
      expect(plan.reviews.map(r=>r.date)).toEqual(['2028-03-01','2028-03-24'])
      // Unit 4 repeats the two letter strings from its scaffold even though the art changes.
      expect(plan.reviews.map(r=>r.form)).toEqual(unit.id===4?['신규 필요','신규 필요']:['A','B'])
    }
  })
  it('excludes seen and unknown forms and blocks normalized script repeats',()=>{
    expect(rangePlan(book,{...data,exposure:{A:'seen',B:'unknown'}}).shortage).toBe(2)
    const changed={...book,b:{...book.b,audio:book.a.audio!.toUpperCase()+'!'}}
    expect(rangePlan(changed,data).shortage).toBe(1)
    expect(rangePlan(changed,{...data,exposure:{A:'clear',B:'seen'}}).shortage).toBe(2)
  })
  it('recommends different help without awarding mastery',()=>{
    const variants=[data,{...data,hint:true},{...data,reason:false},{...data,outcome:'wrong' as const}]
    expect(new Set(variants.map(d=>rangePlan(book,d).next)).size).toBe(4)
    expect(()=>rangePlan(book,{...data,start:'2028-02-31'})).toThrow()
  })
  it('exports only shortages and hashes, not student observations or raw content',async()=>{
    const draft=await orderDraft(book,'f'.repeat(64),{...data,exposure:{A:'unknown',B:'clear'}})
    expect(draft.quantity).toBe(1)
    expect(draft.offsets).toEqual([30])
    expect(draft.exclude[0]!.audio).toMatch(/^[a-f0-9]{64}$/)
    expect(JSON.stringify(draft)).not.toContain(book.a.text)
    expect(JSON.stringify(draft)).not.toContain(data.start)
    expect(draft.submitted).toBe(false)
    await expect(orderDraft(book,'f'.repeat(64),data)).rejects.toThrow('no_shortage')
  })
})
