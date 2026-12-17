import { describe, expect, it } from 'vitest'

import { examDefaults, examPack } from './studio-exam'
import { examples } from './studio-examples'

const opts=examDefaults(examples)
describe('private school examination',()=>{
  it('pairs two approved passages and prints the matching answer keys only on the teacher sheet',()=>{
    const p=examPack(examples,{...opts,school:'School <script>'})
    expect(p.studentA).toContain('&lt;script&gt;')
    expect(p.studentB).not.toEqual(p.studentA)
    for(const row of opts.blueprint){
      const l=examples.find(x=>x.kind===row.kind)!
      for(const form of ['a','b'] as const){
        const item=l.items.find(x=>x.id===row[form])!
        expect(p.teacher).toContain(item.id+' · '+item.answer+'번')
        expect(p.studentA+p.studentB).not.toContain(item.explanation)
        expect(form==='a'?p.studentA:p.studentB).toContain(item.passage.replaceAll('&','&amp;'))
      }
    }
  })
  it('blocks external works, unlicensed exams, missing audio, stale editions and short clocks',()=>{
    for(const patch of [{mode:'csat'},{rights:'publisher'},{edition:'other'},{listening:true},{minutes:1},{blueprint:[]},{school:''}])
      expect(()=>examPack(examples,{...opts,...patch})).toThrow()
  })
  it('rejects missing, duplicate, audio-dependent or impossible pairs',()=>{
    const first=opts.blueprint[0]!
    for(const patch of [{b:first.a},{b:'missing'},{kind:7},{seconds:-1},{points:0}])
      expect(()=>examPack(examples,{...opts,blueprint:[{...first,...patch}]})).toThrow()
    expect(()=>examPack(examples,{...opts,blueprint:[first,first]})).toThrow()
  })
})
