import { describe, expect, it } from 'vitest'
import { compareBallots, roles, type Ballot } from './content-board'
const digest='a'.repeat(64)
const inputs=[{id:'1',answer:'2'},{id:'2',answer:'borrow'}]
const votes=():Ballot[]=>roles.map(role=>({role,session:role,models:['claude-test'],digest,answers:{1:'2',2:'borrow'},issues:[]}))
describe('three independent item reviews',()=>{
  it('requires complete matching answers and retains dissent',()=>{
    const v=votes()
    expect(compareBallots(inputs,digest,v)).toEqual([])
    v[0]!.answers['1']='3'
    v[1]!.issues.push({id:'2',severity:'hold',reason:'second possible answer'})
    expect(compareBallots(inputs,digest,v).map(i=>i.severity)).toEqual(['hold','hold'])
  })
  it('refuses a missing opinion, reused session or stale edition',()=>{
    const v=votes()
    expect(()=>compareBallots(inputs,digest,v.slice(0,2))).toThrow()
    v[1]!.session=' SOLVE '
    expect(()=>compareBallots(inputs,digest,v)).toThrow()
    expect(()=>compareBallots(inputs,'b'.repeat(64),votes())).toThrow()
  })
  it('refuses a missing question, bad issue or wrong reviewer',()=>{
    const v=votes()
    v[0]!.answers={'1':'2'}
    expect(()=>compareBallots(inputs,digest,v)).toThrow()
    const w=votes()
    w[1]!.issues=[{id:'99',severity:'fail',reason:'unknown'}]
    expect(()=>compareBallots(inputs,digest,w)).toThrow()
    const z=votes()
    z[0]!.models=['other']
    expect(()=>compareBallots(inputs,digest,z)).toThrow()
  })
})
