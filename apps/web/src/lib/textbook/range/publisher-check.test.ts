import {describe,it,expect} from 'vitest'
import {fullUnits,inspectVolume} from './full'
import {references} from './publisher-data'
import {publisherCheck} from './publisher-check'

const inspect=(kind:number)=>inspectVolume(kind,fullUnits(kind),'everyEN · 자체 개발 원고').market
describe('publisher comparisons',()=>{
 it('requires an identifiable edition, timestamp, public URL and scope for every kind',()=>{
  expect(references.map(r=>r.kind)).toEqual(Array.from({length:44},(_,i)=>i+1))
  for(const ref of references){
   const link=new URL(ref.url)
   expect(link.protocol).toBe('https:')
   expect(link.username+link.password).toBe('')
   expect(ref.checked).toMatch(/^\d{4}-\d\d-\d\d$/)
   expect([ref.edition,ref.metric,ref.basis,ref.publisher,ref.age,ref.limits].every(x=>x.trim())).toBe(true)
   expect(Number.isInteger(ref.value)&&ref.value>0).toBe(true)
   const actual=inspect(ref.kind)
   expect(actual.digest).toBe(ref.digest)
   expect(actual.marketWin).toBeNull()
   expect(actual.publication).toBe(false)
   if(ref.measure==='reference'){
    expect(actual.state).toBe('context')
    expect(actual.delta).toBeNull()
    expect(actual.measured).toBeNull()
   }else{
    expect(actual.state).toBe('matched')
    expect(actual.measured).toBeGreaterThan(0)
    expect(actual.delta).toBe(actual.measured!-ref.value)
   }
  }
 })
 it('does not merge chapters, separate assessments or reviews into practice counts',()=>{
  for(const [id,n] of [[6,8],[13,24],[15,557],[16,24],[21,36],[22,40],[23,20],[5,12],[28,22],[33,16],[37,10]] as const){
   expect(inspect(id).measured).toBe(n)
  }
  expect(inspect(37).delta).toBe(-20)
  expect(inspect(34).delta).toBeNull()
 })
 it('withdraws deltas on a source or content change or a failed structure check',()=>{
  const u=fullUnits(37)
  const source='everyEN · 자체 개발 원고'
  expect(publisherCheck(37,u,inspect(37).digest,0,false).state).toBe('stale')
  expect(inspectVolume(37,u,source+' 수정').market.state).toBe('stale')
  u[0]!.title+=' 추가'
  const revised=inspectVolume(37,u,source).market
  expect(revised.state).toBe('stale')
  expect(revised.measured).toBeNull()
  expect(revised.delta).toBeNull()
 })
})
