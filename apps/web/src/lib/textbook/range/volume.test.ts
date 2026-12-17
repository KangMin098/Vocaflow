import { describe,expect,it } from 'vitest'

import type {Unit} from './types'
import {volumeGate} from './volume'

function unit(n:number):Unit {
  const q=(x:string)=>({text:'source '+n+x,prompt:'question',answer:'key',why:'explanation'})
  return {id:19,title:'test',goal:'goal',teach:'show',steps:[q('a'),q('b')],a:q('c'),b:q('d'),follow:'next'}
}
describe('internal volume targets',()=>{
  it('keeps every excerpt on hold and provides profile-specific targets',()=>{
    const all=Array.from({length:44},(_,i)=>volumeGate(i+1,[{...unit(1),id:i+1}]))
    expect(new Set(all.map(x=>x.requirements.join('|'))).size).toBe(44)
    for(const gate of all){
      expect(gate.minimum).toBeGreaterThan(1)
      expect(gate.gaps.length).toBeGreaterThan(0)
      expect(gate.publication).toBe(false)
    }
  })
  it('does not promote duplicates, missing headwords, invalid units or missing audio',()=>{
    const repeated=Array(12).fill(unit(1))
    for(const marker of ['반복','표제어']) expect(volumeGate(19,repeated).gaps.join(' ')).toContain(marker)
    expect(volumeGate(37,[{...unit(1),id:37}]).gaps).toContain('듣기 대본 누락')
    expect(volumeGate(19,[]).gaps).toContain('원고 없음')
    expect(()=>volumeGate(45,[])).toThrow()
    expect(volumeGate(19,[{...unit(1),steps:[]}]).gaps.join(' ')).toContain('해설')
  })
  it('never accepts a caller-supplied release and detects repeated family evidence',()=>{
    const rows=Array.from({length:10},(_,n)=>({...unit(n),editorialEvidence:{
      family:'source one',sourceRef:'local',rightsRef:'declared',publication:true,headwords:['source','unknown']}}))
    const r=volumeGate(19,rows)
    expect(r.gaps).toContain('원문군 식별자 누락 또는 중복')
    expect(r.publication).toBe(false)
  })
})
